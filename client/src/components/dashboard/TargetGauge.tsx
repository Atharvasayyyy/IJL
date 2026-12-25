import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { GAUGE, type GaugePeriod } from "@/mocks/dashboard";
import { CARD } from "./cardClass";

const ARC = 276.46; // length of the semicircle (r = 88)

export function TargetGauge() {
  const [period, setPeriod] = useState<GaugePeriod>("month");
  const d = GAUGE[period];
  return (
    <article className={cn(CARD, "flex h-full flex-col justify-between gap-gutter-md p-gutter-lg")}>
      <header className="flex items-center justify-between gap-gutter-sm">
        <div>
          <h2 className="text-title-md text-on-surface">On-Time Target</h2>
          <p className="text-label-sm text-on-surface-variant">Workshop delivery SLA</p>
        </div>
        <div className="relative">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as GaugePeriod)}
            aria-label="Select target timeframe"
            className="h-8 appearance-none rounded-lg border border-outline-variant bg-surface-container-low pr-7 pl-2.5 text-label-sm text-on-surface focus:ring-2 focus:ring-accent focus:outline-none"
          >
            {(Object.keys(GAUGE) as GaugePeriod[]).map((k) => (
              <option key={k} value={k}>
                {GAUGE[k].label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-on-surface-variant" aria-hidden />
        </div>
      </header>

      <div className="relative flex flex-col items-center justify-center pt-gutter-xs">
        <svg viewBox="0 0 220 125" className="w-full max-w-[230px] overflow-visible" aria-hidden>
          <path d="M 22 108 A 88 88 0 0 1 198 108" fill="none" stroke="#EDF0F5" strokeWidth="16" strokeLinecap="round" />
          <path
            d="M 22 108 A 88 88 0 0 1 198 108"
            fill="none"
            stroke="#C9A227"
            strokeWidth="16"
            strokeLinecap="round"
            strokeDasharray={ARC}
            strokeDashoffset={(ARC * (1 - d.pct / 100)).toFixed(2)}
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute bottom-2 flex flex-col items-center text-center" role="status" aria-live="polite">
          <span className="text-display-lg-mobile leading-none text-on-surface tabular-nums sm:text-display-lg sm:leading-none">
            {d.pct.toFixed(2)}%
          </span>
          <span
            className={cn(
              "mt-1.5 inline-flex items-center rounded-full px-2 py-0.5 text-label-sm tabular-nums",
              d.delta >= 0 ? "bg-success-container text-on-success-container" : "bg-error-container text-on-error-container",
            )}
          >
            {d.delta > 0 ? "+" : ""}
            {d.delta.toFixed(1)}% vs target
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-gutter-sm border-t border-outline-variant pt-gutter-md text-center">
        <div className="flex flex-col items-center gap-0.5">
          <span className="text-label-sm text-on-surface-variant">Target</span>
          <span className="text-title-md text-on-surface tabular-nums">{d.target.toFixed(1)}%</span>
        </div>
        <div className="flex flex-col items-center gap-0.5 border-x border-outline-variant">
          <span className="text-label-sm text-on-surface-variant">On Time</span>
          <span className="flex items-center gap-0.5 text-title-md text-success-text tabular-nums">
            {d.onTime}
            <ArrowUp className="size-3.5" aria-hidden />
          </span>
        </div>
        <div className="flex flex-col items-center gap-0.5">
          <span className="text-label-sm text-on-surface-variant">Delayed</span>
          <span className="flex items-center gap-0.5 text-title-md text-error-text tabular-nums">
            {d.delayed}
            <ArrowDown className="size-3.5" aria-hidden />
          </span>
        </div>
      </div>
    </article>
  );
}
