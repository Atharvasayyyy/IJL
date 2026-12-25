import { useEffect, useState } from "react";
import { useToast } from "@/components/ui";
import { FieldError, Required, fieldClass, labelClass } from "@/components/new-order/styles";
import { cn } from "@/lib/cn";
import {
  ARCHIVED_TYPES,
  DURATION_MAX,
  HOURS_PER_DAY,
  ORDER_TYPES,
  STAGES,
  changed,
  newId,
  useMastersVersion,
  type Duration,
  type DurationUnit,
  type OrderType,
  type Stage,
} from "@/mocks/masters";
import { LIVE } from "@/data/mode";
import { refreshDesk } from "@/data/refresh";
import { queueTypesSave, saveOrderTypesLive } from "@/data/writes";
import { CARD, ConfirmDelete, Dialog, DialogFooter, EmptyRow, RowActions, TD, TH, Toolbar } from "./ui";

/*
 * Processes tab: lead time per order type and stage. "—" = the type skips that stage.
 * Edits apply straight away to New Order's Process Timeline (in memory).
 * TODO: new backend — saveSettings (old backend stores each stage's time in working minutes).
 */

const parseValue = (text: string, unit: DurationUnit): number | null => {
  if (!/^\d{1,3}$/.test(text.trim())) return null;
  const n = Number(text);
  return n >= 1 && n <= DURATION_MAX[unit] ? n : null;
};
const rangeHint = (unit: DurationUnit) => `Whole number from 1 to ${DURATION_MAX[unit]} ${unit}`;

/** Number + days/hours toggle, edited in place in the matrix. */
function DurationCell({ type, stage }: { type: OrderType; stage: Stage }) {
  const toast = useToast();
  const onSaveError = (e: unknown) => toast.error(e);
  const value = type.durations[stage]!;
  const [text, setText] = useState(String(value.value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(String(value.value));
  }, [value.value, focused]);
  const invalid = parseValue(text, value.unit) === null;
  const name = `${type.label} ${stage}`;

  return (
    <div className={cn("inline-flex items-center overflow-hidden rounded-lg border bg-surface", invalid ? "border-error" : "border-outline-variant")}>
      <input
        type="text"
        inputMode="numeric"
        value={text}
        aria-label={`${name} duration in ${value.unit}`}
        aria-invalid={invalid}
        title={invalid ? rangeHint(value.unit) : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setText(String(type.durations[stage]!.value)); // drop an invalid entry
        }}
        onChange={(e) => {
          setText(e.target.value);
          const n = parseValue(e.target.value, value.unit);
          if (n !== null) {
            type.durations[stage] = { ...value, value: n };
            changed();
            if (LIVE) queueTypesSave(onSaveError);
          }
        }}
        className="h-9 w-12 border-0 px-2 text-body-md text-on-surface tabular-nums focus:ring-0 focus:outline-none"
      />
      <button
        type="button"
        onClick={() => {
          const unit: DurationUnit = value.unit === "days" ? "hours" : "days";
          type.durations[stage] = { unit, value: Math.min(value.value, DURATION_MAX[unit]) };
          changed();
          if (LIVE) queueTypesSave(onSaveError);
        }}
        aria-label={`${name}: switch to ${value.unit === "days" ? "hours" : "days"}`}
        title="Switch between days and hours"
        className="h-9 w-14 border-l border-outline-variant bg-surface-container-low px-2 text-label-sm text-on-surface hover:bg-surface-container"
      >
        {value.unit}
      </button>
    </div>
  );
}

export function ProcessesTab() {
  useMastersVersion();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<OrderType | "new" | null>(null);
  const [deleting, setDeleting] = useState<OrderType | null>(null);

  const q = search.trim().toLowerCase();
  const rows = ORDER_TYPES.filter((t) => !q || t.label.toLowerCase().includes(q));

  return (
    <div className="flex flex-col gap-gutter-md">
      <Toolbar search={search} onSearch={setSearch} placeholder="Search order types..." onAdd={() => setEditing("new")} />

      <div className={cn(CARD, "overflow-x-auto")}>
        <table className="w-full min-w-[820px] border-collapse text-left">
          <thead>
            <tr className="border-b border-outline-variant bg-surface-container-low">
              <th className={TH}>Order Type</th>
              {STAGES.map((s) => (
                <th key={s} className="px-gutter-md py-gutter-md text-label-sm tracking-wider text-on-surface-variant uppercase">
                  {s}
                </th>
              ))}
              <th className="px-gutter-md py-gutter-md text-right text-label-sm tracking-wider text-on-surface-variant uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {rows.map((t) => (
              <tr key={t.id} className="hover:bg-surface-container-low">
                <td className={cn(TD, "font-medium whitespace-nowrap text-on-surface")}>{t.label}</td>
                {STAGES.map((s) => (
                  <td key={s} className="px-gutter-md py-gutter-sm">
                    {t.durations[s] ? (
                      <DurationCell type={t} stage={s} />
                    ) : (
                      <span className="text-body-md text-on-surface-variant" title={`${t.label} skips ${s}`}>
                        —
                      </span>
                    )}
                  </td>
                ))}
                <td className="px-gutter-md py-gutter-sm">
                  <RowActions
                    name={t.label}
                    onEdit={() => setEditing(t)}
                    onDelete={() => setDeleting(t)}
                    deleteDisabled={ORDER_TYPES.length === 1 ? "Keep at least one order type" : undefined}
                  />
                </td>
              </tr>
            ))}
            {rows.length === 0 && <EmptyRow cols={7}>{q ? `No order types match “${search}”.` : "No order types yet. Use Add New."}</EmptyRow>}
          </tbody>
        </table>
      </div>
      <p className="text-label-sm text-on-surface-variant">
        Changes apply to new orders straight away. 1 working day = {HOURS_PER_DAY} shop hours; on the delivery plan, hours are rounded up to whole
        days. Use the pencil to add or remove stages.
      </p>

      <ProcessDialog
        editing={editing}
        onClose={() => setEditing(null)}
        onSaved={(t, isNew) => {
          toast.success(`${t.label} ${isNew ? "added" : "saved"}`);
          setEditing(null);
        }}
      />

      <ConfirmDelete
        open={!!deleting}
        title="Delete Order Type"
        message={
          deleting && (
            <p>
              Delete <strong className="text-on-surface">{deleting.label}</strong>? It will no longer be offered on New Order. Existing orders of this type
              keep it.
            </p>
          )
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          const target = deleting!;
          ORDER_TYPES.splice(ORDER_TYPES.indexOf(target), 1);
          ARCHIVED_TYPES.push(target); // existing orders and job cards still show it
          changed();
          if (LIVE) {
            // Backend: the type is archived in the settings (active: false).
            try {
              await saveOrderTypesLive(ORDER_TYPES, ARCHIVED_TYPES);
            } catch (e) {
              toast.error(e);
              await refreshDesk().catch(() => {});
              return;
            }
          }
          toast.success(`${target.label} deleted`);
          setDeleting(null);
        }}
      />
    </div>
  );
}

type Draft = { label: string; wholesale: boolean; silver: boolean; stages: Record<Stage, { on: boolean; text: string; unit: DurationUnit }> };

const draftOf = (t: OrderType | null): Draft => ({
  label: t?.label ?? "",
  wholesale: !!t?.wholesale,
  silver: !!t?.silver,
  stages: Object.fromEntries(
    STAGES.map((s) => {
      const x = t?.durations[s];
      return [s, { on: t ? !!x : true, text: x ? String(x.value) : "1", unit: x?.unit ?? "days" }];
    }),
  ) as Draft["stages"],
});

function ProcessDialog({ editing, onClose, onSaved }: { editing: OrderType | "new" | null; onClose: () => void; onSaved: (t: OrderType, isNew: boolean) => void }) {
  const current = editing && editing !== "new" ? editing : null;
  const [draft, setDraft] = useState<Draft>(() => draftOf(current));
  const [errors, setErrors] = useState<{ label?: string; stages?: string }>({});
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (editing) {
      setDraft(draftOf(current));
      setErrors({});
      setTried(false);
    }
  }, [editing, current]);

  const setStage = (s: Stage, patch: Partial<Draft["stages"][Stage]>) => setDraft((d) => ({ ...d, stages: { ...d.stages, [s]: { ...d.stages[s], ...patch } } }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    const label = draft.label.trim();
    const next: typeof errors = {};
    if (!label) next.label = "Enter the order type name";
    else if (label.length > 100) next.label = "Keep it under 100 characters";
    else if (ORDER_TYPES.some((t) => t !== current && t.label.toLowerCase() === label.toLowerCase())) next.label = "An order type with this name already exists";
    const on = STAGES.filter((s) => draft.stages[s].on);
    if (on.length === 0) next.stages = "Choose at least one stage";
    else if (on.some((s) => parseValue(draft.stages[s].text, draft.stages[s].unit) === null)) next.stages = "Each chosen stage needs a whole number (days 1–99, hours 1–999)";
    setErrors(next);
    if (next.label || next.stages) return;

    const durations: Partial<Record<Stage, Duration>> = {};
    for (const s of on) durations[s] = { value: parseValue(draft.stages[s].text, draft.stages[s].unit)!, unit: draft.stages[s].unit };
    const fields = { label, durations, wholesale: draft.wholesale || undefined, silver: draft.silver || undefined };
    let saved: OrderType;
    if (current) {
      Object.assign(current, fields);
      saved = current;
    } else {
      saved = { id: newId("t"), ...fields };
      ORDER_TYPES.push(saved);
    }
    changed();
    if (LIVE) {
      // Backend: order types live in the settings document (POST /action/settings.save).
      try {
        await saveOrderTypesLive(ORDER_TYPES, ARCHIVED_TYPES);
      } catch (err) {
        setErrors({ label: err instanceof Error ? err.message : "Could not save" });
        await refreshDesk().catch(() => {});
        return;
      }
    }
    onSaved(saved, !current);
  };

  return (
    <Dialog open={!!editing} onClose={onClose} title={`${current ? "Edit" : "Add"} Process Rule`} width="max-w-lg">
      <form onSubmit={submit} noValidate className="flex flex-col gap-gutter-md p-gutter-xl">
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="pt-label" className={labelClass}>
            Order Type
            <Required />
          </label>
          <input
            id="pt-label"
            value={draft.label}
            onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
            placeholder="e.g. Platinum Casting Jobwork"
            aria-invalid={!!errors.label}
            aria-describedby="pt-label-error"
            className={fieldClass}
          />
          <FieldError id="pt-label-error" message={errors.label} />
        </div>

        <fieldset className="flex flex-col gap-gutter-sm" aria-describedby="pt-stages-error">
          <legend className={cn(labelClass, "mb-gutter-xs")}>Stages and lead time</legend>
          {STAGES.map((s) => {
            const st = draft.stages[s];
            const bad = tried && st.on && parseValue(st.text, st.unit) === null;
            return (
              <div key={s} className="flex items-center gap-gutter-md">
                <label className="flex w-28 items-center gap-gutter-sm text-body-md text-on-surface">
                  <input type="checkbox" checked={st.on} onChange={(e) => setStage(s, { on: e.target.checked })} className="size-4 accent-primary" />
                  {s}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={st.text}
                  disabled={!st.on}
                  onChange={(e) => setStage(s, { text: e.target.value })}
                  aria-label={`${s} duration`}
                  aria-invalid={bad}
                  className={cn(fieldClass, "h-10 w-20 tabular-nums disabled:bg-surface-container-low disabled:text-on-surface-variant")}
                />
                <select
                  value={st.unit}
                  disabled={!st.on}
                  onChange={(e) => setStage(s, { unit: e.target.value as DurationUnit })}
                  aria-label={`${s} unit`}
                  className={cn(fieldClass, "h-10 w-28 disabled:bg-surface-container-low disabled:text-on-surface-variant")}
                >
                  <option value="days">days</option>
                  <option value="hours">hours</option>
                </select>
              </div>
            );
          })}
          <FieldError id="pt-stages-error" message={errors.stages} />
        </fieldset>

        <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          <label className="flex items-center gap-gutter-sm text-body-md text-on-surface">
            <input type="checkbox" checked={draft.wholesale} onChange={(e) => setDraft((d) => ({ ...d, wholesale: e.target.checked }))} className="size-4 accent-primary" />
            Ask for an Item on New Order (wholesale)
          </label>
          <label className="flex items-center gap-gutter-sm text-body-md text-on-surface">
            <input type="checkbox" checked={draft.silver} onChange={(e) => setDraft((d) => ({ ...d, silver: e.target.checked }))} className="size-4 accent-primary" />
            Silver work (metal colour is Silver)
          </label>
        </div>

        <DialogFooter onCancel={onClose} />
      </form>
    </Dialog>
  );
}
