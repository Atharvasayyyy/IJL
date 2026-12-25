/**
 * Saving the settings document (Settings page, Processes, Order Types).
 * Always the WHOLE settings object with the version it was loaded at
 * (POST /action/settings.save). A save on an older version is refused by the server.
 */
import { saveSettings, type Settings } from "@/api";
import { STAGES } from "@/mocks/dashboard";
import { applyOrderTypes, changed } from "@/mocks/masters";
import { SETTINGS, SETTINGS_VERSION, setSettings } from "@/mocks/settings";
import { settingsSchema } from "@/lib/settingsSchema";
import { LIVE } from "./mode";
import { refreshDesk } from "./refresh";

/** The server's message when someone saved first (backend settings.service.ts). */
const CONFLICT = /setup changed/i;

/** True when the save was refused because the settings changed since they were loaded. */
export const isSettingsConflict = (e: unknown) => e instanceof Error && CONFLICT.test(e.message);

/** Current settings and version, as a fresh copy to edit. */
export function loadSettingsDraft(): { draft: Settings; version: number } {
  return { draft: structuredClone(SETTINGS), version: SETTINGS_VERSION };
}

export async function saveSettingsDraft(draft: Settings, version: number) {
  const settings = settingsSchema.parse(draft) as Settings;
  if (LIVE) {
    try {
      await saveSettings({ settings, version });
    } finally {
      // Success: the new version. Conflict: someone else's version, to review.
      await refreshDesk().catch(() => {});
    }
    return;
  }
  // Mock mode: same version rule as the server.
  if (version !== SETTINGS_VERSION) throw Error("Setup changed. Refresh first.");
  setSettings(settings, version + 1);
  applyOrderTypes(settings);
  // Dashboard stage cards follow the stage list (sample counts kept by id).
  const old = new Map(STAGES.map((s) => [s.id, s]));
  STAGES.splice(
    0,
    STAGES.length,
    ...settings.processes.map((p) => ({ id: p.id, label: p.label, inProcess: old.get(p.id)?.inProcess ?? 0, delayed: old.get(p.id)?.delayed ?? 0 })),
  );
  changed();
}
