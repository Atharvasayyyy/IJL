import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CalendarDays, CircleAlert, Clock, FileText, Printer, Sheet } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDmy } from "@/lib/format";
import { useFilters } from "@/lib/filters";
import { useToast } from "@/components/ui/Toast";
import { StagePill } from "@/components/ui/StagePill";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { CARD } from "@/components/dashboard/cardClass";
import { BarChart } from "@/components/reports/BarChart";
import { RangePicker, rangeLabel } from "@/components/reports/RangePicker";
import { DeliveriesByDate } from "@/components/reports/DeliveriesByDate";
import { downloadCsv } from "@/components/reports/exportCsv";
import {
  RANGED,
  REPORT_IDS,
  REPORT_TITLE,
  buildReport,
  dueByDay,
  grams,
  reportBadge,
  type Range,
  type ReportId,
  type ReportRow,
} from "@/mocks/reports";
import { useMastersVersion } from "@/mocks/masters";

const TH = "px-gutter-md py-gutter-md text-label-sm text-on-surface-variant uppercase tracking-wider whitespace-nowrap";
const TD = "px-gutter-md py-gutter-sm";
const TOOL_BTN =
  "inline-flex h-10 items-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface px-gutter-md text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-container-low";

function DelayChip({ row }: { row: ReportRow }) {
  const overdue = row.status === "Overdue";
  const Icon = overdue ? CircleAlert : Clock;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs text-label-sm whitespace-nowrap",
        overdue ? "bg-error-container text-on-error-container" : "bg-orange-container text-on-orange-container",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {overdue ? "Overdue" : "Stage Late"} (+{row.delayDays}d)
    </span>
  );
}

/**
 * Reports (Stitch design "Reports"). FRONTEND ONLY: computed from the mock orders.
 * Left: report list. Right: KPIs + bar chart + table, or the Deliveries by Date calendar.
 * TODO: new backend — server-side reports (see src/mocks/reports.ts and TODO_BACKEND.md).
 */
export function ReportsPage() {
  const toast = useToast();
  const { day: today } = useFilters();
  const [params, setParams] = useSearchParams();
  const raw = params.get("r") as ReportId | null;
  const id: ReportId = raw && REPORT_IDS.includes(raw) ? raw : "delayed";

  // Until the user picks a range / day, follow the top-bar date (it can change after load,
  // e.g. live mode switches it to the server's date).
  const monthRange = useMemo<Range>(() => ({ from: today.slice(0, 8) + "01", to: today }), [today]);
  const [pickedRange, setRange] = useState<Range | null>(null);
  const range = pickedRange ?? monthRange;
  const [pickedDay, setCalDay] = useState<string | null>(null);
  const calDay = pickedDay ?? today;

  const version = useMastersVersion(); // recompute when /desk reloads (live mode)
  const report = useMemo(() => (id === "calendar" ? null : buildReport(id, today, range)), [id, today, range, version]);
  const byDay = useMemo(() => dueByDay(today), [today, version]);
  const badges = useMemo(() => Object.fromEntries(REPORT_IDS.map((r) => [r, reportBadge(r, today, range)])), [today, range, version]);

  const select = (r: ReportId) => setParams(r === "delayed" ? {} : { r }, { replace: true });
  const title = REPORT_TITLE[id];
  const ranged = RANGED.includes(id);
  const subtitle = ranged ? `${formatDmy(range.from)} to ${formatDmy(range.to)}` : `As of ${formatDmy(today)}`;

  const exportExcel = () => {
    const rows = report ? report.rows : (byDay.get(calDay) ?? []);
    const delay = report?.lastColumn === "delay";
    const header = ["Order No", "Customer", "Item", "Order Type", "Stage", "Weight (g)", "Due Date", delay ? "Delay" : "Status"];
    const data = rows.map((r) => [
      r.no,
      r.customer,
      r.item,
      r.typeLabel,
      r.stage,
      grams(r.weightMg).toFixed(3),
      formatDmy(r.due),
      delay ? `${r.status} (+${r.delayDays}d)` : r.status,
    ]);
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    downloadCsv(`ijpl-${slug}-${id === "calendar" ? calDay : today}.csv`, header, data);
    toast.success(`${title}: ${rows.length} ${rows.length === 1 ? "row" : "rows"} exported for Excel.`);
  };

  const exportPdf = () => {
    toast.info("In the print window, choose “Save as PDF” as the printer.");
    window.print();
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <div className="no-print flex flex-col gap-gutter-xs">
        <h1 className="text-headline-lg-mobile text-on-surface sm:text-headline-lg">Reports</h1>
        <p className="text-body-md text-on-surface-variant">Select a workshop report on the left to inspect metrics, charts, and delivery schedules.</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12 print:block">
        {/* Report list */}
        <nav aria-label="Available reports" className={cn(CARD, "no-print flex flex-col gap-gutter-xs p-gutter-sm lg:col-span-3")}>
          {REPORT_IDS.map((r) => {
            const active = r === id;
            const badge = badges[r];
            return (
              <button
                key={r}
                type="button"
                onClick={() => select(r)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex w-full items-center justify-between gap-gutter-sm rounded-lg px-gutter-md py-gutter-md text-left transition-colors duration-state-change",
                  active ? "bg-primary text-on-primary" : "text-on-surface hover:bg-surface-container-low",
                )}
              >
                <span className="text-label-md">{REPORT_TITLE[r]}</span>
                {r === "calendar" ? (
                  <CalendarDays className={cn("size-[18px] shrink-0", active ? "text-on-primary" : "text-on-surface-variant")} aria-hidden />
                ) : r === "delayed" && badge !== "0" ? (
                  <span className="shrink-0 rounded-full bg-error-container px-gutter-xs py-0.5 text-label-sm text-on-error-container tabular-nums">{badge}</span>
                ) : (
                  <span className={cn("shrink-0 text-label-sm tabular-nums", active ? "text-on-primary/80" : "text-on-surface-variant")}>{badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Selected report */}
        <section aria-label={title} className="flex min-w-0 flex-col gap-gutter-lg lg:col-span-9">
          <div className={cn(CARD, "flex flex-wrap items-center justify-between gap-gutter-md p-gutter-md print:border-0 print:shadow-none")}>
            <div className="flex flex-wrap items-center gap-gutter-md">
              <h2 className="text-title-lg text-on-surface">{title}</h2>
              {ranged ? (
                <>
                  <div className="no-print">
                    <RangePicker value={range} onChange={setRange} defaults={monthRange} />
                  </div>
                  <span className="hidden text-label-md tabular-nums print:inline">{rangeLabel(range)}</span>
                </>
              ) : (
                <span className="text-label-md text-on-surface-variant tabular-nums">{subtitle}</span>
              )}
            </div>
            <div className="no-print flex flex-wrap items-center gap-gutter-sm">
              <button type="button" onClick={exportPdf} className={TOOL_BTN}>
                <FileText className="size-[18px] text-error-text" aria-hidden />
                Export PDF
              </button>
              <button type="button" onClick={exportExcel} className={TOOL_BTN}>
                <Sheet className="size-[18px] text-success-text" aria-hidden />
                Export Excel
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-10 items-center gap-gutter-xs rounded-lg bg-accent px-gutter-md text-label-md text-on-accent shadow-sm transition-colors duration-state-change hover:opacity-95"
              >
                <Printer className="size-[18px]" aria-hidden />
                Print
              </button>
            </div>
          </div>

          {report ? (
            <>
              <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3 print:grid-cols-3">
                {report.kpis.map((k) => (
                  <div key={k.label} className={cn(CARD, "flex h-full flex-col justify-between gap-gutter-xs p-gutter-lg")}>
                    <span className="text-label-md text-on-surface-variant">{k.label}</span>
                    <span className={cn("text-display-lg-mobile tabular-nums sm:text-display-lg", k.alert ? "text-error-text" : "text-on-surface")}>{k.value}</span>
                  </div>
                ))}
              </div>

              <div className={cn(CARD, "flex flex-col gap-gutter-md p-gutter-lg break-inside-avoid")}>
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <h3 className="text-title-md text-on-surface">{report.chartTitle}</h3>
                  <span className="text-label-sm text-on-surface-variant tabular-nums">{subtitle}</span>
                </div>
                <BarChart bars={report.bars} peakTone={report.peakTone} />
              </div>

              <div className={cn(CARD, "overflow-hidden")}>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-outline-variant bg-surface-container-low">
                        <th className={TH}>Order No</th>
                        <th className={TH}>Customer</th>
                        <th className={TH}>Order Type</th>
                        <th className={TH}>Stage</th>
                        <th className={cn(TH, "text-right")}>Weight (g)</th>
                        <th className={TH}>{id === "grams" ? "Order Date" : "Due Date"}</th>
                        <th className={TH}>{report.lastColumn === "delay" ? "Delay" : "Status"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {report.rows.map((r) => (
                        <tr key={r.no} className="hover:bg-surface-container-low">
                          <td className={cn(TD, "font-mono text-mono-md tabular-nums")}>
                            <Link to={`/orders/${r.no}/job-card`} className="text-on-surface hover:underline">
                              {r.no}
                            </Link>
                          </td>
                          <td className={cn(TD, "text-body-md font-medium whitespace-nowrap text-on-surface")}>{r.customer}</td>
                          <td className={cn(TD, "text-body-md whitespace-nowrap text-on-surface-variant")}>{r.typeLabel}</td>
                          <td className={TD}>
                            <StagePill stage={r.stage} />
                          </td>
                          <td className={cn(TD, "text-right text-body-md text-on-surface tabular-nums")}>{grams(r.weightMg).toFixed(2)}</td>
                          <td className={cn(TD, "text-body-md whitespace-nowrap text-on-surface tabular-nums")}>{formatDmy(id === "grams" ? r.placed : r.due)}</td>
                          <td className={TD}>{report.lastColumn === "delay" ? <DelayChip row={r} /> : <StatusBadge status={r.status} />}</td>
                        </tr>
                      ))}
                      {report.rows.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-gutter-md py-gutter-xl text-center text-body-md text-on-surface-variant">
                            {ranged ? "No orders in this date range." : "No orders in this report right now."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <DeliveriesByDate today={today} byDay={byDay} selected={calDay} onSelect={setCalDay} />
          )}
        </section>
      </div>
    </div>
  );
}
