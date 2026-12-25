import { useEffect, useRef, useState } from "react";
import { CalendarDays, X } from "lucide-react";
import { Button, FormField, Input, Select } from "@/components/ui";
import { useFilters, type DateRange } from "@/lib/filters";
import { formatDate } from "@/lib/format";

export function DateFilter() {
  const { range, setRange } = useFilters();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange>(range);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(range);
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open, range]);

  const active = range.from || range.to;
  const label = active
    ? `${range.from ? formatDate(range.from) : "…"} – ${range.to ? formatDate(range.to) : "…"}`
    : "All dates";

  return (
    <div className="relative" ref={box}>
      <Button
        variant="secondary"
        icon={<CalendarDays className="size-4" />}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={active ? "border-gold-500 text-gold-700" : undefined}
      >
        <span className="hidden md:inline">{label}</span>
      </Button>
      {active && (
        <button
          type="button"
          aria-label="Clear date filter"
          onClick={() => setRange({ ...range, from: "", to: "" })}
          className="absolute -top-1.5 -right-1.5 rounded-full bg-navy-800 p-0.5 text-white"
        >
          <X className="size-3" />
        </button>
      )}
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-72 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
          <FormField label="Filter by">
            <Select
              value={draft.basis}
              onChange={(e) => setDraft({ ...draft, basis: e.target.value as DateRange["basis"] })}
              options={[
                { value: "due", label: "Promised delivery date" },
                { value: "at", label: "Order date" },
              ]}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-2">
            <FormField label="From">
              <Input type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
            </FormField>
            <FormField label="To">
              <Input type="date" value={draft.to} min={draft.from} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
            </FormField>
          </div>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setDraft({ from: "", to: "", basis: "due" })}>
              Clear
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setRange(draft);
                setOpen(false);
              }}
            >
              Apply
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
