import { useState } from "react";
import { Info, Plus, Trash2, TriangleAlert, X } from "lucide-react";
import type { Settings } from "@/api";
import { showIn, toMins, unitFor, workingDaysText, type Unit } from "@/features/settings/duration";
import { Err, SaveBar, useSettingsDraft } from "@/features/settings/useSettingsDraft";
import { cn } from "@/lib/cn";
import { MINS_MAX } from "@/lib/settingsSchema";
import { dayMinutes } from "@/mocks/settings";
import { CARD, ConfirmDelete, TD, TH } from "./ui";

/*
 * Processes tab: the stage master (settings.processes). Stages are never a fixed list:
 * add, rename, set the default time and delete. Order types pick from these stages by id.
 * Edits stay in a draft until "Save changes" (whole settings document + version).
 */

const FIELD =
  "h-10 rounded-lg border border-outline-variant bg-surface-container-low px-gutter-sm text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none aria-invalid:border-error";

/** A new process id that no stage uses yet. */
function newStageId(s: Settings) {
  let n = s.processes.length;
  while (s.processes.some((p) => p.id === "p" + n)) n++;
  return "p" + n;
}

/** Order types and report tabs that use a stage (by id). */
function usersOf(s: Settings, id: string) {
  return {
    types: s.types.filter((t) => t.route.some((r) => r.id === id)).map((t) => t.label + (t.active === false ? " (archived)" : "")),
    reports: s.reports.filter((r) => r.stage === id).map((r) => r.label),
  };
}

/** Duration box: value + Days/Hours toggle; stores whole working minutes. */
export function DurationInput({
  mins,
  dayMins,
  onChange,
  label,
  allowEmpty,
  placeholderMins,
  invalid,
}: {
  mins: number;
  dayMins: number;
  onChange: (mins: number) => void;
  label: string;
  /** Overrides: empty (0) = use the default */
  allowEmpty?: boolean;
  placeholderMins?: number;
  invalid?: boolean;
}) {
  const [unit, setUnit] = useState<Unit>(() => unitFor(mins || placeholderMins || dayMins, dayMins));
  const [text, setText] = useState(mins ? showIn(mins, unit, dayMins) : "");
  const [bad, setBad] = useState(false);
  // Follow outside changes (discard, reload) while not typing.
  const shown = mins ? showIn(mins, unit, dayMins) : "";
  const [focused, setFocused] = useState(false);
  const value = focused ? text : shown;

  const commit = (t: string, u: Unit) => {
    if (!t.trim() && allowEmpty) {
      setBad(false);
      return onChange(0);
    }
    const m = toMins(t, u, dayMins);
    const ok = m !== null && m >= 1 && m <= MINS_MAX;
    setBad(!ok);
    if (ok) onChange(m);
  };

  return (
    <div className={cn("inline-flex items-center overflow-hidden rounded-lg border bg-surface", bad || invalid ? "border-error" : "border-outline-variant")}>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        placeholder={placeholderMins ? showIn(placeholderMins, unit, dayMins) : ""}
        aria-label={`${label} in ${unit}`}
        aria-invalid={bad || invalid}
        title={bad ? `A number of ${unit} (up to 2 decimals), at most ${showIn(MINS_MAX, unit, dayMins)} ${unit}` : undefined}
        onFocus={() => (setText(shown), setFocused(true))}
        onBlur={() => (setFocused(false), setBad(false))}
        onChange={(e) => {
          setText(e.target.value);
          commit(e.target.value, unit);
        }}
        className="h-10 w-20 border-0 bg-transparent px-gutter-sm text-body-md text-on-surface tabular-nums placeholder:text-on-surface-variant/70 focus:ring-0 focus:outline-none"
      />
      <div role="group" aria-label={`${label} unit`} className="flex border-l border-outline-variant">
        {(["days", "hours"] as const).map((u) => (
          <button
            key={u}
            type="button"
            aria-pressed={unit === u}
            onClick={() => {
              setUnit(u);
              if (focused) setText(mins ? showIn(mins, u, dayMins) : "");
            }}
            className={cn("h-10 px-gutter-sm text-label-sm", unit === u ? "bg-primary text-on-primary" : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container")}
          >
            {u === "days" ? "Days" : "Hours"}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ProcessesTab() {
  const { draft, dirty, busy, errors, update, reset, save, leaveDialog } = useSettingsDraft();
  const [blocked, setBlocked] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const dayMins = dayMinutes(draft.calendar);

  const remove = (id: string) => {
    const p = draft.processes.find((x) => x.id === id)!;
    const used = usersOf(draft, id);
    if (used.types.length || used.reports.length) {
      const parts = [
        used.types.length && `order type${used.types.length > 1 ? "s" : ""} ${used.types.join(", ")}`,
        used.reports.length && `report${used.reports.length > 1 ? "s" : ""} ${used.reports.join(", ")}`,
      ].filter(Boolean);
      return setBlocked(`“${p.label || "This stage"}” can't be deleted: it is used by ${parts.join(" and ")}. Remove it there first.`);
    }
    if (draft.processes.length === 1) return setBlocked("Keep at least one stage.");
    setBlocked(null);
    setDeleting(id);
  };

  const deletingLabel = draft.processes.find((p) => p.id === deleting)?.label;

  return (
    <div className="flex flex-col gap-gutter-md">
      <p className="flex items-start gap-gutter-xs rounded-lg border border-info bg-info-container p-gutter-sm text-label-md text-on-info-container">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        Changes apply to new orders only. Existing orders keep their own stages.
      </p>

      {blocked && (
        <div role="alert" className="flex items-start gap-gutter-sm rounded-lg border border-error bg-error-container p-gutter-sm text-label-md text-on-error-container">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span className="flex-1">{blocked}</span>
          <button type="button" onClick={() => setBlocked(null)} aria-label="Dismiss" className="rounded p-0.5 hover:bg-error/10">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}

      <div className={cn(CARD, "overflow-x-auto")}>
        <table className="stack w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-outline-variant bg-surface-container-low">
              <th className={TH}>#</th>
              <th className={TH}>Stage name</th>
              <th className={TH}>Default time</th>
              <th className={TH}>Used by</th>
              <th className={cn(TH, "text-right")}>Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {draft.processes.map((p, i) => {
              const used = usersOf(draft, p.id);
              const nameError = errors[`processes.${i}.label`];
              return (
                <tr key={p.id} className="align-top">
                  <td className={cn(TD, "text-on-surface-variant tabular-nums")}>{i + 1}</td>
                  <td className={TD}>
                    <input
                      value={p.label}
                      maxLength={100}
                      aria-label={`Stage ${i + 1} name`}
                      aria-invalid={!!nameError}
                      placeholder="e.g. Polish"
                      onChange={(e) => update((d) => void (d.processes[i]!.label = e.target.value))}
                      className={cn(FIELD, "w-full max-w-xs")}
                    />
                    <Err msg={nameError} />
                  </td>
                  <td className={TD}>
                    <DurationInput
                      key={p.id + dayMins}
                      label={`${p.label || "Stage"} default time`}
                      mins={p.mins}
                      dayMins={dayMins}
                      invalid={!!errors[`processes.${i}.mins`]}
                      onChange={(m) => update((d) => void (d.processes[i]!.mins = m))}
                    />
                    <p className="mt-gutter-xs text-label-sm text-on-surface-variant">= {workingDaysText(p.mins, dayMins)}</p>
                  </td>
                  <td className={cn(TD, "text-label-md text-on-surface-variant")}>
                    {used.types.length || used.reports.length ? [...used.types, ...used.reports.map((r) => `Report: ${r}`)].join(", ") : "Not used yet"}
                  </td>
                  <td className={cn(TD, "text-right")}>
                    <button
                      type="button"
                      onClick={() => remove(p.id)}
                      aria-label={`Delete stage ${p.label}`}
                      className="inline-flex size-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-error-container hover:text-error-text"
                    >
                      <Trash2 className="size-[18px]" aria-hidden />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-variant p-gutter-md">
          <button
            type="button"
            disabled={draft.processes.length >= 25}
            title={draft.processes.length >= 25 ? "At most 25 stages" : undefined}
            onClick={() => update((d) => void d.processes.push({ id: newStageId(d), label: "", mins: dayMinutes(d.calendar) }))}
            className="inline-flex h-10 items-center gap-gutter-xs rounded-lg bg-accent px-gutter-md text-label-md text-on-accent shadow-sm hover:opacity-95 disabled:opacity-50"
          >
            <Plus className="size-4" aria-hidden /> Add stage
          </button>
          <span className="text-label-sm text-on-surface-variant">
            1 working day = {dayMins / 60} shop hours (Settings → working calendar). “Delivery” is always the last step and can't be a stage name.
          </span>
        </div>
      </div>

      <SaveBar dirty={dirty} busy={busy} onSave={save} onDiscard={() => (reset(), setBlocked(null))} />
      {leaveDialog}

      <ConfirmDelete
        open={!!deleting}
        title="Delete stage"
        message={
          <p>
            Delete <strong className="text-on-surface">{deletingLabel || "this stage"}</strong>? Existing orders keep it. The change is saved with “Save changes”.
          </p>
        }
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          update((d) => void (d.processes = d.processes.filter((x) => x.id !== deleting)));
          setDeleting(null);
        }}
      />
    </div>
  );
}
