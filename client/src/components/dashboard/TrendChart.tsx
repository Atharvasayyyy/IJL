import { useState } from "react";
import { cn } from "@/lib/cn";
import { TREND, TREND_DEFAULT_MONTH, TREND_YEAR } from "@/mocks/dashboard";
import { CARD } from "./cardClass";

/* Order & Output Trend — three-series line chart drawn in SVG (no chart library). */

const W = 680;
const TOP = 20; // y of the max gridline
const BASE = 162; // y of zero
const MAX = 200;
const X0 = 52;
const STEP = (644 - X0) / 11;

const x = (i: number) => X0 + i * STEP;
const y = (v: number) => BASE - (v / MAX) * (BASE - TOP);
const points = (key: "newOrders" | "completed" | "delayed") => TREND.map((m, i) => `${x(i)},${y(m[key])}`).join(" ");

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const SERIES = [
  { key: "newOrders", label: "New Orders", color: "#C9A227", dot: "bg-accent", width: 2.5 },
  { key: "completed", label: "Completed", color: "#1E2A44", dot: "bg-primary", width: 2.5 },
  { key: "delayed", label: "Delayed", color: "#D24444", dot: "bg-error", width: 2 },
] as const;

export function TrendChart() {
  const [active, setActive] = useState(TREND_DEFAULT_MONTH);
  const m = TREND[active]!;
  const ax = x(active);
  const leftPct = (ax / W) * 100;
  // Keep the tooltip inside the chart: show it left of the point on the right half.
  const flip = leftPct > 55;

  const area = `M ${points("newOrders").split(" ").join(" L ")} L ${x(11)} ${BASE} L ${X0} ${BASE} Z`;

  return (
    <article className={cn(CARD, "flex h-full flex-col justify-between gap-gutter-md p-gutter-lg")}>
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="text-title-md text-on-surface">Order &amp; Output Trend</h2>
          <p className="text-label-sm text-on-surface-variant">Monthly workshop volume across {TREND_YEAR}</p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-lg">
          <div className="flex flex-wrap items-center gap-gutter-md">
            {SERIES.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5 text-label-sm text-on-surface-variant">
                <span className={cn("size-2.5 rounded-full", s.dot)} />
                {s.label}
              </span>
            ))}
          </div>
          {/* TODO: new backend — year picker; only one year of mock data. */}
          <span className="rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1 text-label-sm text-on-surface tabular-nums">
            {TREND_YEAR}
          </span>
        </div>
      </header>

      {/* Narrow screens: keep the chart readable and scroll it sideways. */}
      <div className="-mx-gutter-lg overflow-x-auto px-gutter-lg">
      <div className="relative h-[215px] w-full min-w-[560px]">
        <svg
          viewBox={`0 0 ${W} 190`}
          className="h-full w-full overflow-visible"
          role="group"
          aria-label={`Monthly order and delay trend chart for ${TREND_YEAR}. Select a month to see its figures.`}
        >
          <g stroke="#E1E2EA" strokeWidth="1">
            {[200, 150, 100, 50].map((v) => (
              <line key={v} x1="36" x2="665" y1={y(v)} y2={y(v)} strokeDasharray="3 3" />
            ))}
            <line x1="36" x2="665" y1={BASE} y2={BASE} />
          </g>
          <g fill="#505F79" fontFamily="Inter, sans-serif" fontSize="11" textAnchor="end">
            {[200, 150, 100, 50, 0].map((v) => (
              <text key={v} x="28" y={y(v) + 4}>
                {v}
              </text>
            ))}
          </g>

          <line x1={ax} x2={ax} y1={TOP} y2={BASE} stroke="#C9A227" strokeWidth="1.2" strokeDasharray="4 3" />

          <defs>
            <linearGradient id="goldAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C9A227" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#C9A227" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill="url(#goldAreaGrad)" />

          {SERIES.map((s) => (
            <polyline key={s.key} fill="none" stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" points={points(s.key)} />
          ))}
          {SERIES.map((s) => (
            <circle key={s.key} cx={ax} cy={y(m[s.key])} r={s.key === "delayed" ? 4.5 : 5} fill={s.color} stroke="#FAFBFD" strokeWidth="2" />
          ))}

          {/* Month labels + full-height hit areas (click, hover or keyboard) */}
          {TREND.map((t, i) => (
            <g
              key={t.month}
              role="button"
              tabIndex={0}
              aria-label={`${MONTH_NAMES[i]} ${TREND_YEAR}: ${t.newOrders} new, ${t.completed} completed, ${t.delayed} delayed`}
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") setActive((a) => Math.min(11, a + 1));
                if (e.key === "ArrowLeft") setActive((a) => Math.max(0, a - 1));
              }}
              className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-accent"
            >
              <rect x={x(i) - STEP / 2} y={TOP - 10} width={STEP} height={190 - TOP + 10} fill="transparent" strokeWidth="1" rx="4" />
              <text
                x={x(i)}
                y="180"
                textAnchor="middle"
                fontFamily="Inter, sans-serif"
                fontSize="11"
                fill={i === active ? "#1E2A44" : "#505F79"}
                fontWeight={i === active ? 600 : 400}
              >
                {t.month}
              </text>
            </g>
          ))}
        </svg>

        <div
          className="pointer-events-none absolute top-2 min-w-[148px] rounded-xl border border-outline-variant bg-surface px-3 py-2 shadow-md transition-all duration-200"
          style={{ left: `${leftPct}%`, transform: flip ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
          aria-live="polite"
        >
          <p className="mb-1 text-label-sm font-semibold text-on-surface">
            {MONTH_NAMES[active]} {TREND_YEAR}
          </p>
          <div className="flex flex-col gap-0.5 text-[12px]">
            {SERIES.map((s) => (
              <div key={s.key} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-on-surface-variant">
                  <span className={cn("size-2 rounded-full", s.dot)} />
                  {s.label}
                </span>
                <span className={cn("font-semibold tabular-nums", s.key === "delayed" ? "text-error-text" : "text-on-surface")}>{m[s.key]}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>
    </article>
  );
}
