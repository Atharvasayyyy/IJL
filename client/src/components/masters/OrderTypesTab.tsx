import { useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Archive, ArchiveRestore, Copy, GripVertical, Info, Plus, TriangleAlert, X } from "lucide-react";
import type { Settings } from "@/api";
import { workingDaysText } from "@/features/settings/duration";
import { Err, SaveBar, useSettingsDraft } from "@/features/settings/useSettingsDraft";
import { cn } from "@/lib/cn";
import { dayMinutes } from "@/mocks/settings";
import { DurationInput } from "./ProcessesTab";
import { CARD } from "./ui";

/*
 * Order Types tab: each type's route through the stage master (by stage id), with optional
 * per-stage time overrides and an optional target total. Draft until "Save changes".
 */

type Type = Settings["types"][number];

const FIELD =
  "h-11 w-full rounded-lg border border-outline-variant bg-surface-container-low px-gutter-md text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none aria-invalid:border-error";

/** A type id the server accepts (letters, numbers, - _) that isn't used yet. */
function newTypeId(s: Settings, label: string) {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "type";
  let id = base;
  for (let n = 2; s.types.some((t) => t.id === id); n++) id = `${base}-${n}`;
  return id;
}

/** "Name (copy)", "Name (copy 2)" … not used yet. */
function copyName(s: Settings, label: string) {
  let name = `${label} (copy)`;
  for (let n = 2; s.types.some((t) => t.label.toLowerCase() === name.toLowerCase()); n++) name = `${label} (copy ${n})`;
  return name;
}

function Switch({ on, onChange, label, disabled, title }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; title?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50", on ? "bg-success" : "bg-outline")}
    >
      <span className={cn("absolute top-0.5 left-0 size-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-5" : "translate-x-0.5")} />
    </button>
  );
}

function RouteRow({
  id,
  label,
  mins,
  defaultMins,
  dayMins,
  onMins,
  onRemove,
  canRemove,
}: {
  id: string;
  label: string;
  mins: number;
  defaultMins: number;
  dayMins: number;
  onMins: (m: number) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex flex-wrap items-center gap-gutter-sm rounded-lg border border-outline-variant bg-surface p-gutter-sm", isDragging && "relative z-10 shadow-lg")}
      data-stage={label}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Drag to reorder ${label}`}
        className="flex size-9 cursor-grab touch-none items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low active:cursor-grabbing"
      >
        <GripVertical className="size-5" aria-hidden />
      </button>
      <span className="min-w-28 flex-1 text-body-md font-medium text-on-surface">{label}</span>
      <DurationInput
        key={id + dayMins}
        label={`${label} time for this type`}
        mins={mins}
        dayMins={dayMins}
        allowEmpty
        placeholderMins={defaultMins}
        onChange={onMins}
      />
      <span className="w-28 text-label-sm text-on-surface-variant">{mins && mins !== defaultMins ? "Override" : `Default (${workingDaysText(defaultMins, dayMins)})`}</span>
      <button
        type="button"
        onClick={onRemove}
        disabled={!canRemove}
        title={canRemove ? undefined : "An order type needs at least one stage"}
        aria-label={`Remove ${label} from this type`}
        className="flex size-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-error-container hover:text-error-text disabled:opacity-40"
      >
        <X className="size-[18px]" aria-hidden />
      </button>
    </li>
  );
}

export function OrderTypesTab() {
  const { draft, dirty, busy, errors, update, reset, save, leaveDialog } = useSettingsDraft();
  const [selectedId, setSelectedId] = useState<string>(() => draft.types.find((t) => t.active !== false)?.id ?? draft.types[0]?.id ?? "");
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const dayMins = dayMinutes(draft.calendar);

  const index = Math.max(0, draft.types.findIndex((t) => t.id === selectedId));
  const type: Type | undefined = draft.types[index];
  const activeCount = draft.types.filter((t) => t.active !== false).length;
  const edit = (change: (t: Type) => void) => update((d) => change(d.types[index]!));

  const setActive = (t: Type, on: boolean) => {
    if (!on && t.active !== false && activeCount === 1) return setNotice("Keep at least one order type active.");
    setNotice("");
    update((d) => {
      const x = d.types.find((y) => y.id === t.id)!;
      if (on) delete x.active;
      else x.active = false;
    });
  };

  const addType = () => {
    let label = "New order type";
    for (let n = 2; draft.types.some((t) => t.label.toLowerCase() === label.toLowerCase()); n++) label = `New order type ${n}`;
    const id = newTypeId(draft, label);
    update((d) => void d.types.push({ id, label, target: 0, route: d.processes.slice(0, 1).map((p) => ({ id: p.id, mins: 0 })) }));
    setSelectedId(id);
  };

  const duplicate = (t: Type) => {
    const label = copyName(draft, t.label);
    const id = newTypeId(draft, label);
    update((d) => {
      const at = d.types.findIndex((x) => x.id === t.id);
      const copy: Type = { ...structuredClone(d.types[at]!), id, label };
      delete copy.active;
      d.types.splice(at + 1, 0, copy);
    });
    setSelectedId(id);
  };

  const onDragEnd = (e: DragEndEvent) => {
    if (!type || !e.over || e.active.id === e.over.id) return;
    edit((t) => {
      const from = t.route.findIndex((r) => r.id === e.active.id);
      const to = t.route.findIndex((r) => r.id === e.over!.id);
      t.route = arrayMove(t.route, from, to);
    });
  };

  const total = type ? type.route.reduce((s, r) => s + (r.mins || draft.processes.find((p) => p.id === r.id)?.mins || 0), 0) : 0;
  const unused = type ? draft.processes.filter((p) => !type.route.some((r) => r.id === p.id)) : [];
  const typeErrors = Object.entries(errors)
    .filter(([k]) => k.startsWith(`types.${index}.`) || k === `types.${index}`)
    .map(([, v]) => v);

  const groups: [string, Type[]][] = [
    ["Active", draft.types.filter((t) => t.active !== false)],
    ["Archived", draft.types.filter((t) => t.active === false)],
  ];

  return (
    <div className="flex flex-col gap-gutter-md">
      <p className="flex items-start gap-gutter-xs rounded-lg border border-info bg-info-container p-gutter-sm text-label-md text-on-info-container">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        Changes apply to new orders only. Existing orders keep their own stages. Archived types stay on old orders but are not offered on New Order.
      </p>
      {(notice || errors.types) && (
        <p role="alert" className="flex items-center gap-gutter-xs rounded-lg border border-error bg-error-container p-gutter-sm text-label-md text-on-error-container">
          <TriangleAlert className="size-4" aria-hidden /> {notice || errors.types}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Left: list */}
        <section aria-label="Order types" className={cn(CARD, "flex flex-col")}>
          <div className="flex items-center justify-between border-b border-outline-variant p-gutter-md">
            <h2 className="text-title-md text-on-surface">Order types</h2>
            <button
              type="button"
              onClick={addType}
              disabled={draft.types.length >= 60}
              className="inline-flex h-10 items-center gap-gutter-xs rounded-lg bg-accent px-gutter-md text-label-md text-on-accent shadow-sm hover:opacity-95 disabled:opacity-50"
            >
              <Plus className="size-4" aria-hidden /> New order type
            </button>
          </div>
          {groups.map(([name, list]) =>
            list.length ? (
              <div key={name}>
                <h3 className="bg-surface-container-low px-gutter-md py-gutter-xs text-label-sm tracking-wider text-on-surface-variant uppercase">{name}</h3>
                <ul className="divide-y divide-outline-variant">
                  {list.map((t) => {
                    const active = t.active !== false;
                    return (
                      <li key={t.id} className={cn("flex items-center gap-gutter-sm px-gutter-md py-gutter-sm", t.id === type?.id && "bg-accent-container/40")}>
                        <Switch on={active} onChange={(v) => setActive(t, v)} label={`${t.label} active`} />
                        <button
                          type="button"
                          onClick={() => setSelectedId(t.id)}
                          aria-current={t.id === type?.id}
                          className={cn("min-w-0 flex-1 truncate text-left text-body-md", active ? "text-on-surface" : "text-on-surface-variant")}
                        >
                          {t.label || "Untitled"}
                          <span className="block text-label-sm text-on-surface-variant">{t.route.length} stages</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicate(t)}
                          aria-label={`Duplicate ${t.label}`}
                          title="Duplicate"
                          className="flex size-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container"
                        >
                          <Copy className="size-4" aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => setActive(t, !active)}
                          aria-label={active ? `Archive ${t.label}` : `Restore ${t.label}`}
                          title={active ? "Archive" : "Restore"}
                          className="flex size-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container"
                        >
                          {active ? <Archive className="size-4" aria-hidden /> : <ArchiveRestore className="size-4" aria-hidden />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null,
          )}
        </section>

        {/* Right: selected type */}
        {type && (
          <section aria-label={`Edit ${type.label}`} className={cn(CARD, "flex flex-col gap-gutter-md p-gutter-lg")}>
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="type-name" className="text-label-md text-on-surface">
                Name
              </label>
              <input
                id="type-name"
                value={type.label}
                maxLength={100}
                aria-invalid={!!errors[`types.${index}.label`]}
                onChange={(e) => edit((t) => void (t.label = e.target.value))}
                className={FIELD}
              />
              <Err msg={errors[`types.${index}.label`]} />
            </div>

            <label className="flex items-center gap-gutter-sm text-body-md text-on-surface">
              <Switch on={!!(type.wholesale ?? type.id === "wholesale")} onChange={(v) => edit((t) => void (t.wholesale = v))} label="Wholesale (needs item)" />
              Wholesale (needs item)
            </label>

            <div className="flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
                <h3 className="text-title-md text-on-surface">Stages</h3>
                <span className="text-label-md text-on-surface-variant">Drag to change the order. Empty time = stage default.</span>
              </div>
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={type.route.map((r) => r.id)} strategy={verticalListSortingStrategy}>
                  <ol className="flex flex-col gap-gutter-xs" aria-label="Stages in order">
                    {type.route.map((r, i) => {
                      const p = draft.processes.find((x) => x.id === r.id);
                      return (
                        <RouteRow
                          key={r.id}
                          id={r.id}
                          label={p?.label || "(removed stage)"}
                          mins={r.mins}
                          defaultMins={p?.mins ?? 0}
                          dayMins={dayMins}
                          canRemove={type.route.length > 1}
                          onMins={(m) => edit((t) => void (t.route[i]!.mins = m))}
                          onRemove={() => edit((t) => void (t.route = t.route.filter((x) => x.id !== r.id)))}
                        />
                      );
                    })}
                  </ol>
                </SortableContext>
              </DndContext>
              <div className="flex flex-wrap gap-gutter-sm">
                <select
                  value={adding}
                  onChange={(e) => setAdding(e.target.value)}
                  aria-label="Stage to add"
                  disabled={!unused.length}
                  className={cn(FIELD, "h-10 w-auto min-w-48")}
                >
                  <option value="">{unused.length ? "Choose a stage…" : "All stages are in this type"}</option>
                  {unused.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label || "(unnamed stage)"}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!adding}
                  onClick={() => {
                    edit((t) => void t.route.push({ id: adding, mins: 0 }));
                    setAdding("");
                  }}
                  className="inline-flex h-10 items-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface px-gutter-md text-label-md text-on-surface hover:bg-surface-container-low disabled:opacity-50"
                >
                  <Plus className="size-4" aria-hidden /> Add stage
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-md">
              <span className="text-label-md text-on-surface">
                Target total <span className="text-on-surface-variant">(optional)</span>
              </span>
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <DurationInput
                  key={type.id + dayMins}
                  label="Target total"
                  mins={type.target}
                  dayMins={dayMins}
                  allowEmpty
                  onChange={(m) => edit((t) => void (t.target = m))}
                />
                <span className="text-label-sm text-on-surface-variant">Empty = promise at the end of the stages.</span>
              </div>
            </div>

            <p className="rounded-lg bg-surface-container-low p-gutter-md text-title-md text-on-surface" aria-live="polite" data-testid="route-total">
              Stages total = {workingDaysText(total, dayMins)}
              {type.target > 0 && <span className="block text-label-md text-on-surface-variant">Promise target = {workingDaysText(type.target, dayMins)}</span>}
            </p>
            {typeErrors.map((m) => (
              <Err key={m} msg={m} />
            ))}
          </section>
        )}
      </div>

      <SaveBar dirty={dirty} busy={busy} onSave={save} onDiscard={() => (reset(), setNotice(""))} />
      {leaveDialog}
    </div>
  );
}
