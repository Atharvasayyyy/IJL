import { useState } from "react";
import { CalendarPlus, Info, Lock, X } from "lucide-react";
import { Err, SaveBar, useSettingsDraft } from "@/features/settings/useSettingsDraft";
import { cn } from "@/lib/cn";
import { formatDmy } from "@/lib/format";

const CARD = "flex flex-col gap-gutter-md rounded-xl bg-surface p-gutter-lg shadow-[0_2px_10px_rgba(30,42,68,0.06)] sm:p-gutter-xl";
const FIELD =
  "h-11 rounded-lg border border-outline-variant bg-surface-container-low px-gutter-md text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none aria-invalid:border-error disabled:cursor-not-allowed disabled:opacity-60";
const LABEL = "text-label-md text-on-surface";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const hour = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** Whole number from a text box; "" → NaN so validation reports it. */
const int = (v: string) => (v.trim() === "" ? NaN : Number(v));

/** Settings (Admin): working calendar, transfer limit, upcoming window, job card print. */
export function SettingsPage() {
  const { draft, dirty, busy, errors, update, reset, save, leaveDialog } = useSettingsDraft();
  const [holiday, setHoliday] = useState("");
  const [holidayError, setHolidayError] = useState("");
  const cal = draft.calendar;

  const addHoliday = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(holiday)) return setHolidayError("Pick a date first.");
    if (cal.holidays.includes(holiday)) return setHolidayError("That date is already a holiday.");
    setHolidayError("");
    update((d) => {
      d.calendar.holidays = [...d.calendar.holidays, holiday].sort();
    });
    setHoliday("");
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <h1 className="text-headline-lg-mobile text-on-surface sm:text-headline-lg">Settings</h1>
        <p className="text-body-md text-on-surface-variant">Workshop hours, transfer limit, delivery window and job card printing.</p>
      </div>

      {/* Working calendar */}
      <section className={CARD} aria-labelledby="cal-h">
        <h2 id="cal-h" className="text-title-lg text-on-surface">
          Working calendar
        </h2>
        <p className="flex items-start gap-gutter-xs rounded-lg border border-warning bg-warning-container p-gutter-sm text-label-md text-on-warning-container">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          Changing working hours does not change already-saved stage durations.
        </p>
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="open" className={LABEL}>
              Opening hour
            </label>
            <select id="open" value={cal.open} onChange={(e) => update((d) => void (d.calendar.open = Number(e.target.value)))} className={FIELD}>
              {Array.from({ length: 23 }, (_, h) => (
                <option key={h} value={h}>
                  {hour(h)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="close" className={LABEL}>
              Closing hour
            </label>
            <select
              id="close"
              value={cal.close}
              aria-invalid={!!errors["calendar.close"]}
              onChange={(e) => update((d) => void (d.calendar.close = Number(e.target.value)))}
              className={FIELD}
            >
              {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => (
                <option key={h} value={h}>
                  {hour(h)}
                </option>
              ))}
            </select>
            <Err msg={errors["calendar.close"] ?? (cal.close <= cal.open ? "Closing hour must be later than opening hour" : undefined)} />
          </div>
        </div>
        <p className="text-label-sm text-on-surface-variant">
          1 working day = {Math.max(0, cal.close - cal.open)} hours.
        </p>

        <fieldset className="flex flex-col gap-gutter-xs">
          <legend className={cn(LABEL, "mb-gutter-xs")}>Closed weekdays</legend>
          <div className="flex flex-wrap gap-gutter-xs">
            {DAYS.map((name, i) => {
              const closed = cal.off.includes(i);
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={closed}
                  onClick={() =>
                    update((d) => {
                      d.calendar.off = closed ? d.calendar.off.filter((x) => x !== i) : [...d.calendar.off, i].sort();
                    })
                  }
                  className={cn(
                    "h-10 min-w-14 rounded-full border px-gutter-md text-label-md",
                    closed ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low",
                  )}
                >
                  {name}
                </button>
              );
            })}
          </div>
          <p className="text-label-sm text-on-surface-variant">Highlighted days are closed.</p>
          <Err msg={errors["calendar.off"]} />
        </fieldset>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="holiday" className={LABEL}>
            Holidays
          </label>
          <div className="flex flex-wrap gap-gutter-sm">
            <input id="holiday" type="date" value={holiday} onChange={(e) => (setHoliday(e.target.value), setHolidayError(""))} className={FIELD} />
            <button
              type="button"
              onClick={addHoliday}
              className="inline-flex h-11 items-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface px-gutter-md text-label-md text-on-surface hover:bg-surface-container-low"
            >
              <CalendarPlus className="size-4" aria-hidden /> Add holiday
            </button>
          </div>
          <Err msg={holidayError || errors["calendar.holidays"]} />
          {cal.holidays.length ? (
            <ul className="flex flex-wrap gap-gutter-xs" aria-label="Holidays">
              {cal.holidays.map((h) => (
                <li key={h} className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-container px-gutter-md py-gutter-xs text-label-md text-on-surface">
                  <span className="tabular-nums">{formatDmy(h)}</span>
                  <button
                    type="button"
                    aria-label={`Remove holiday ${formatDmy(h)}`}
                    onClick={() => update((d) => void (d.calendar.holidays = d.calendar.holidays.filter((x) => x !== h)))}
                    className="rounded-full p-0.5 text-on-surface-variant hover:bg-surface-container-low hover:text-error-text"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-label-sm text-on-surface-variant">No holidays added.</p>
          )}
        </div>
      </section>

      {/* Limits */}
      <section className={CARD} aria-labelledby="limits-h">
        <h2 id="limits-h" className="text-title-lg text-on-surface">
          Transfers and deliveries
        </h2>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="handoff" className={LABEL}>
            Transfer limit (minutes)
          </label>
          <input
            id="handoff"
            type="number"
            min={1}
            max={66000}
            value={Number.isNaN(draft.handoff) ? "" : draft.handoff}
            aria-invalid={!!errors.handoff}
            onChange={(e) => update((d) => void (d.handoff = int(e.target.value)))}
            className={cn(FIELD, "w-40 tabular-nums")}
          />
          <p className="text-label-sm text-on-surface-variant">Working minutes allowed between Issue and Receive before the order shows as late.</p>
          <Err msg={errors.handoff} />
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <span className={LABEL} id="horizon-l">
            Upcoming window
          </span>
          <div className="flex flex-wrap items-center gap-gutter-sm text-body-md text-on-surface">
            <label htmlFor="horizon">Show deliveries due in the next</label>
            <input
              id="horizon"
              type="number"
              min={1}
              max={90}
              aria-describedby="horizon-l"
              value={Number.isNaN(draft.horizon) ? "" : draft.horizon}
              aria-invalid={!!errors.horizon}
              onChange={(e) => update((d) => void (d.horizon = int(e.target.value)))}
              className={cn(FIELD, "w-24 tabular-nums")}
            />
            <span>days</span>
          </div>
          <Err msg={errors.horizon} />
        </div>
      </section>

      {/* Job card */}
      <section className={CARD} aria-labelledby="card-h">
        <h2 id="card-h" className="text-title-lg text-on-surface">
          Job card
        </h2>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="header" className={LABEL}>
            Header text
          </label>
          <input id="header" value={draft.header} maxLength={100} aria-invalid={!!errors.header} onChange={(e) => update((d) => void (d.header = e.target.value))} className={FIELD} />
          <Err msg={errors.header} />
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="footer" className={LABEL}>
            Footer text
          </label>
          <input id="footer" value={draft.footer} maxLength={100} aria-invalid={!!errors.footer} onChange={(e) => update((d) => void (d.footer = e.target.value))} className={FIELD} />
          <Err msg={errors.footer} />
        </div>
        <fieldset className="flex flex-col gap-gutter-xs">
          <legend className={cn(LABEL, "mb-gutter-xs")}>Print format</legend>
          <div className="flex gap-gutter-sm">
            {(["Compact", "Full"] as const).map((f) => (
              <label
                key={f}
                className={cn(
                  "inline-flex h-11 cursor-pointer items-center gap-gutter-xs rounded-lg border px-gutter-md text-label-md",
                  draft.format === f ? "border-accent bg-accent-container text-on-accent-container" : "border-outline-variant bg-surface text-on-surface",
                )}
              >
                <input type="radio" name="format" value={f} checked={draft.format === f} onChange={() => update((d) => void (d.format = f))} className="accent-primary" />
                {f}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="prefix" className={LABEL}>
            Order number prefix
          </label>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {/* TODO: new backend — the old backend always numbers orders JW… (see TODO_BACKEND.md). */}
            <input id="prefix" value="JW" disabled aria-describedby="prefix-note" className={cn(FIELD, "w-28 font-mono")} />
            <span id="prefix-note" className="inline-flex items-center gap-gutter-xs rounded-full bg-neutral-container px-gutter-md py-gutter-xs text-label-sm text-on-neutral-container">
              <Lock className="size-3.5" aria-hidden /> Coming soon
            </span>
          </div>
        </div>
      </section>

      <SaveBar dirty={dirty} busy={busy} onSave={save} onDiscard={reset} />
      {leaveDialog}
    </div>
  );
}
