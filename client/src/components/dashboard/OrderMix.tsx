import { cn } from "@/lib/cn";
import { ORDER_MIX } from "@/mocks/dashboard";
import { CARD } from "./cardClass";

export function OrderMix() {
  const total = ORDER_MIX.reduce((s, m) => s + m.orders, 0);
  return (
    <section aria-label="Order mix breakdown" className={cn(CARD, "flex flex-col gap-gutter-md p-gutter-lg")}>
      <header className="flex items-center justify-between">
        <div>
          <h2 className="text-title-md text-on-surface">Order Mix by Type</h2>
          <p className="text-label-sm text-on-surface-variant">{total} active workshop orders</p>
        </div>
        <span className="rounded-full bg-accent-container px-2 py-0.5 text-label-sm font-semibold text-on-accent-container tabular-nums">100%</span>
      </header>
      <div className="flex flex-col gap-gutter-md">
        {ORDER_MIX.map((m) => {
          const pct = Math.round((m.orders / total) * 100);
          return (
            <div key={m.type} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-gutter-sm text-label-sm">
                <span className="text-on-surface">{m.type}</span>
                <span className="text-on-surface-variant tabular-nums">
                  {m.orders} orders ({pct}%)
                </span>
              </div>
              <div
                className="h-2 w-full overflow-hidden rounded-full bg-surface-container"
                role="progressbar"
                aria-label={m.type}
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className={cn("h-full rounded-full", m.tone)} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
