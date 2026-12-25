import { useCallback, useEffect, useMemo, useState } from "react";
import { useBlocker } from "react-router";
import type { Settings } from "@/api";
import { Dialog } from "@/components/masters/ui";
import { useToast } from "@/components/ui";
import { isSettingsConflict, loadSettingsDraft, saveSettingsDraft } from "@/data/settings";
import { settingsErrors } from "@/lib/settingsSchema";
import { useMastersVersion } from "@/mocks/masters";
import { SETTINGS, SETTINGS_VERSION } from "@/mocks/settings";

/** A fresh draft + the JSON it started from (to tell whether anything changed). */
function fresh() {
  const { draft, version } = loadSettingsDraft();
  return { draft, version, base: JSON.stringify(SETTINGS) };
}

/**
 * A local DRAFT copy of the settings for the Settings, Processes and Order Types screens.
 * Nothing is sent until save(), which sends the whole document with the version it was
 * loaded at. Someone else's save makes ours fail: we say so and load their version.
 */
export function useSettingsDraft() {
  useMastersVersion(); // /desk reloads
  const toast = useToast();
  const [{ draft, version, base }, setState] = useState(fresh);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  /** Changed compared with the version it was loaded from. */
  const dirty = useMemo(() => JSON.stringify(draft) !== base, [draft, base]);

  // Someone else saved while we had no changes: show their version.
  useEffect(() => {
    if (!dirty && version !== SETTINGS_VERSION) setState(fresh());
  });

  const update = useCallback((change: (d: Settings) => void) => {
    setState((s) => {
      const d = structuredClone(s.draft);
      change(d);
      return { ...s, draft: d };
    });
  }, []);

  const reset = useCallback(() => {
    setState(fresh());
    setTried(false);
  }, []);

  const errors = useMemo(() => (tried ? settingsErrors(draft) : {}), [tried, draft]);

  const save = async () => {
    setTried(true);
    const problems = settingsErrors(draft);
    const first = Object.values(problems)[0];
    if (first) {
      toast.error(first);
      return false;
    }
    setBusy(true);
    try {
      await saveSettingsDraft(draft, version);
    } catch (e) {
      if (isSettingsConflict(e)) {
        toast.error("Someone else changed the settings. Their version is loaded now; make your changes again.");
        setState(fresh());
        setTried(false);
      } else toast.error(e);
      return false;
    } finally {
      setBusy(false);
    }
    setState(fresh());
    setTried(false);
    toast.success("Settings saved.");
    return true;
  };

  // Leaving with unsaved changes: in-app links (blocker) and closing the tab (beforeunload).
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const leaveDialog = (
    <Dialog open={blocker.state === "blocked"} onClose={() => blocker.reset?.()} title="Leave without saving?">
      <div className="flex flex-col gap-gutter-md px-gutter-xl py-gutter-lg">
        <p className="text-body-md text-on-surface-variant">You have unsaved changes. If you leave now they will be lost.</p>
        <footer className="flex justify-end gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          <button
            type="button"
            onClick={() => blocker.reset?.()}
            className="h-11 rounded-lg border border-outline-variant bg-surface px-gutter-lg text-label-lg text-on-surface hover:bg-surface-container-low"
          >
            Stay
          </button>
          <button type="button" onClick={() => blocker.proceed?.()} className="h-11 rounded-lg bg-error px-gutter-lg text-label-lg text-on-primary hover:opacity-95">
            Leave without saving
          </button>
        </footer>
      </div>
    </Dialog>
  );

  return { draft, version, dirty, busy, errors, update, reset, save, leaveDialog };
}

/** Sticky bar with Discard / Save changes. */
export function SaveBar({ dirty, busy, onSave, onDiscard }: { dirty: boolean; busy: boolean; onSave: () => void; onDiscard: () => void }) {
  return (
    <div className="sticky bottom-0 z-20 -mx-page-margin flex flex-wrap items-center justify-end gap-gutter-sm border-t border-outline-variant bg-surface/95 px-page-margin py-gutter-md backdrop-blur lg:-mx-gutter-xl lg:px-gutter-xl">
      <span className="mr-auto text-label-md text-on-surface-variant" role="status">
        {dirty ? "You have unsaved changes." : "All changes saved."}
      </span>
      <button
        type="button"
        onClick={onDiscard}
        disabled={!dirty || busy}
        className="h-11 rounded-lg border border-outline-variant bg-surface px-gutter-lg text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
      >
        Discard
      </button>
      <button
        type="button"
        onClick={onSave}
        disabled={!dirty || busy}
        aria-busy={busy}
        className="h-11 rounded-lg bg-accent px-gutter-xl text-label-lg text-on-accent shadow-sm hover:opacity-95 disabled:opacity-50"
      >
        {busy ? "Saving…" : "Save changes"}
      </button>
    </div>
  );
}

/** Small inline error under a field. */
export function Err({ msg }: { msg?: string }) {
  return msg ? (
    <p role="alert" className="text-label-sm text-error-text">
      {msg}
    </p>
  ) : null;
}
