/**
 * Route plan for an order type: when each stage should finish, and the delivery date.
 */
import { addWork } from "../../shared/time.ts";
import type { Settings } from "../settings/settings.schema.ts";

export function plan(s: Settings, typeId: string, at: string) {
  const t = s.types.find((t) => t.id === typeId);
  if (!t || t.active === false) throw Error("Choose an active order type");
  let end = at;
  const steps = t.route.map((r) => {
    const p = s.processes.find((p) => p.id === r.id)!;
    // A per-type duration (route mins) overrides the process default.
    const mins = r.mins || p.mins;
    end = addWork(end, mins, s.calendar);
    return { ...p, mins, planned: end };
  });
  return {
    steps,
    type: t.id,
    typeName: t.label,
    wholesale: t.wholesale ?? t.id === "wholesale",
    handoff: s.handoff ?? 60,
    due: t.target ? addWork(at, t.target, s.calendar) : end,
  };
}
