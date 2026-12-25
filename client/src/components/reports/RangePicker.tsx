import { useEffect, useRef, useState } from "react";
import { CalendarRange } from "lucide-react";
import { formatDmy } from "@/lib/format";
import type { Range } from "@/mocks/reports";

/** "01-12 to 18-12-2026" (year shown once when both dates share it). */
export function rangeLabel(r: Range) {
  const from = formatDmy(r.from);
  const to = formatDmy(r.to);
  return r.from.slice(0, 4) === r.to.slice(0, 4) ? `${from.slice(0, 5)} to ${to}` : `${from} to ${to}`;
}

const FIELD =
  "h-11 w-full rounded-lg border border-outline-variant bg-surface px-gutter-md text-body-md text-on-surface tabular-nums focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";

/** Date range button + popover with From / To dates. */
export function RangePicker({ value, onChange, defaults }: { value: Range; onChange: (r: Range) => void; defaults: Range }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(value);
    setError("");
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, value]);

  const apply = () => {
    if (!draft.from || !draft.to) return setError("Pick both dates.");
    if (draft.from > draft.to) return setError("“From” must be on or before “To”.");
    onChange(draft);
    setOpen(false);
  };

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Date range ${rangeLabel(value)}. Change`}
        className="inline-flex h-10 items-center gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low px-gutter-md text-on-surface transition-colors duration-state-change hover:bg-surface-container"
      >
        <CalendarRange className="size-[18px] text-on-surface-variant" aria-hidden />
        <span className="text-label-md tabular-nums">{rangeLabel(value)}</span>
      </button>
      {open && (
        <div role="dialog" aria-label="Report date range" className="absolute left-0 z-30 mt-gutter-sm flex w-72 flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface p-gutter-lg shadow-xl">
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs text-label-md text-on-surface">
              From
              <input type="date" className={FIELD} value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
            </label>
            <label className="flex flex-col gap-gutter-xs text-label-md text-on-surface">
              To
              <input type="date" className={FIELD} value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
            </label>
          </div>
          {error && (
            <p role="alert" className="text-label-md text-error-text">
              {error}
            </p>
          )}
          <div className="flex justify-between gap-gutter-sm">
            <button type="button" onClick={() => setDraft(defaults)} className="h-10 rounded-lg px-gutter-md text-label-md text-on-surface-variant hover:bg-surface-container-low">
              This month
            </button>
            <button type="button" onClick={apply} className="h-10 rounded-lg bg-primary px-gutter-lg text-label-lg text-on-primary hover:opacity-95">
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
