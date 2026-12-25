import type { ReactNode } from "react";
import { Clock, Package, Scale, TrendingDown, TrendingUp, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { addDays, formatDmy } from "@/lib/format";
import { useFilters } from "@/lib/filters";
import { SUMMARY } from "@/mocks/dashboard";
import { CARD } from "./cardClass";

const grams = (mg: number) =>
  new Intl.NumberFormat("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(mg / 1000) + " g";

function Trend({ value, good = value >= 0, note }: { value: number; good?: boolean; note: string }) {
  const Icon = value >= 0 ? TrendingUp : TrendingDown;
  return (
    <div className="flex items-center gap-gutter-xs">
      <span className={cn("inline-flex items-center gap-0.5 text-label-sm tabular-nums", good ? "text-success-text" : "text-error-text")}>
        <Icon className="size-[15px]" aria-hidden />
        {value > 0 ? "+" : ""}
        {value.toFixed(1)}%
      </span>
      <span className="text-label-sm text-on-surface-variant">{note}</span>
    </div>
  );
}

function SummaryCard({
  title,
  icon: Icon,
  iconTone,
  value,
  valueTone = "text-on-surface",
  footer,
}: {
  title: string;
  icon: LucideIcon;
  iconTone: string;
  value: ReactNode;
  valueTone?: string;
  footer: ReactNode;
}) {
  return (
    <article className={cn(CARD, "flex h-full flex-col justify-between gap-gutter-md p-gutter-lg")}>
      <header className="flex items-center justify-between gap-gutter-sm">
        <h2 className="text-label-md text-on-surface-variant">{title}</h2>
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", iconTone)}>
          <Icon className="size-5" aria-hidden />
        </span>
      </header>
      <div className="flex flex-col gap-gutter-xs">
        <p className={cn("text-display-lg-mobile tabular-nums sm:text-display-lg", valueTone)}>{value}</p>
        {footer}
      </div>
    </article>
  );
}

export function SummaryCards() {
  const { day } = useFilters();
  const s = SUMMARY;
  const end = addDays(day, s.dueSoon.horizonDays);
  return (
    <section aria-label="Summary metrics" className="grid grid-cols-1 items-stretch gap-gutter-lg sm:grid-cols-2 xl:grid-cols-4">
      {/* TODO: new backend — "vs last week" trends need history snapshots (not in old backend). */}
      <SummaryCard
        title="Total Pending Orders"
        icon={Package}
        iconTone="bg-accent-container text-on-accent-container"
        value={s.pending.value}
        footer={<Trend value={s.pending.trend} note="vs last week" />}
      />
      <SummaryCard
        title="Total Delayed Orders"
        icon={TriangleAlert}
        iconTone="bg-error-container text-on-error-container"
        value={s.delayed.value}
        valueTone="text-error-text"
        // Fewer delays is good, but the design shows this trend in red.
        footer={<Trend value={s.delayed.trend} good={false} note="vs last week" />}
      />
      <SummaryCard
        title={`Deliveries Due (${s.dueSoon.horizonDays} Days)`}
        icon={Clock}
        iconTone="bg-warning-container text-on-warning-container"
        value={s.dueSoon.value}
        valueTone="text-warning-text"
        footer={
          <div className="flex items-center gap-gutter-xs">
            <span className="inline-flex items-center rounded-full bg-warning-container px-gutter-sm py-0.5 text-label-sm text-on-warning-container tabular-nums">
              {formatDmy(day).slice(0, 5)} to {formatDmy(end)}
            </span>
          </div>
        }
      />
      <SummaryCard
        title="Total Grams (New Orders)"
        icon={Scale}
        iconTone="bg-success-container text-on-success-container"
        value={grams(s.newOrderMg.value)}
        footer={<Trend value={s.newOrderMg.trend} note="Gold & Silver today" />}
      />
    </section>
  );
}
