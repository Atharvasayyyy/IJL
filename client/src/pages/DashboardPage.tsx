import { useState } from "react";
import { DeliveryCalendar } from "@/components/dashboard/DeliveryCalendar";
import { OrderMix } from "@/components/dashboard/OrderMix";
import { OrdersPanel } from "@/components/dashboard/OrdersPanel";
import { ProcessStatus } from "@/components/dashboard/ProcessStatus";
import { SummaryCards } from "@/components/dashboard/SummaryCards";
import { TargetGauge } from "@/components/dashboard/TargetGauge";
import { TrendChart } from "@/components/dashboard/TrendChart";
import { formatClock, formatDmy } from "@/lib/format";
import { MOCK_NOW } from "@/mocks/session";
import { useMastersVersion } from "@/mocks/masters";

/*
 * Dashboard — Stitch design "Dashboard — IJPL Order Tracking CRM".
 * FRONTEND ONLY: all figures come from src/mocks/dashboard.ts. No backend calls.
 */
export function DashboardPage() {
  useMastersVersion(); // re-render when /desk reloads (live mode)
  // Day picked in the calendar → filters the orders table.
  const [dueDate, setDueDate] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-section">
      <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
        <h1 className="text-headline-lg-mobile text-on-surface sm:text-headline-lg">Workshop Dashboard</h1>
        {/* TODO: new backend — server time of the last refresh (old backend: desk.at). */}
        <span className="text-label-md text-on-surface-variant tabular-nums">
          Updated: {formatDmy(MOCK_NOW)} • {formatClock(MOCK_NOW)}
        </span>
      </div>

      <SummaryCards />
      <ProcessStatus />

      <section aria-label="Workshop performance analytics" className="grid grid-cols-1 items-stretch gap-gutter-lg lg:grid-cols-12">
        <div className="lg:col-span-4">
          <TargetGauge />
        </div>
        <div className="min-w-0 lg:col-span-8">
          <TrendChart />
        </div>
      </section>

      <section className="grid grid-cols-1 items-start gap-gutter-lg xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-8">
          <OrdersPanel dueDate={dueDate} onClearDueDate={() => setDueDate(null)} />
        </div>
        <div className="grid grid-cols-1 gap-gutter-lg md:grid-cols-2 xl:col-span-4 xl:grid-cols-1">
          <OrderMix />
          <DeliveryCalendar selected={dueDate} onSelect={setDueDate} />
        </div>
      </section>
    </div>
  );
}
