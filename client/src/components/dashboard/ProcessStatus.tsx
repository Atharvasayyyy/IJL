import { Fragment } from "react";
import { Link } from "react-router";
import { ArrowRight, Cpu, Droplet, Flame, Hammer, PenTool, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { STAGES } from "@/mocks/dashboard";

const ICONS: Record<string, LucideIcon> = { cad: PenTool, cam: Cpu, wax: Droplet, casting: Flame, factory: Hammer };

export function ProcessStatus() {
  return (
    <section aria-labelledby="process-status-heading" className="flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
        <h2 id="process-status-heading" className="text-title-lg text-on-surface">
          Process Status
        </h2>
        <span className="text-label-md text-on-surface-variant">
          {STAGES.map((s) => s.label).join(" → ")} → Delivery
        </span>
      </div>

      {/* Phones/tablets: a grid of cards. Wide screens: one row with arrows, however many stages there are. */}
      <div className="grid grid-cols-2 items-center gap-gutter-sm sm:grid-cols-3 xl:flex">
        {STAGES.map((s, i) => {
          const Icon = ICONS[s.label.toLowerCase()] ?? PenTool;
          return (
            <Fragment key={s.id}>
              {i > 0 && <ArrowRight className="hidden size-[22px] text-accent xl:block" aria-hidden />}
              <Link
                to={`/orders?stage=${s.id}`}
                aria-label={`${s.label}: ${s.inProcess} in process, ${s.delayed} delayed`}
                className={cn(
                  "flex h-full flex-col gap-gutter-md rounded-xl bg-surface p-gutter-lg xl:min-w-0 xl:flex-1 shadow-[0_2px_10px_rgba(30,42,68,0.06)]",
                  "transition-colors duration-100 hover:bg-surface-container-low focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none",
                )}
              >
                <header className="flex items-center justify-between gap-gutter-xs">
                  <span className="text-title-md text-on-surface">{s.label}</span>
                  <Icon className="size-5 text-primary" aria-hidden />
                </header>
                <div className="flex flex-wrap items-end justify-between gap-gutter-sm">
                  <div className="flex flex-col">
                    <span className="text-headline-lg text-on-surface tabular-nums">{s.inProcess}</span>
                    <span className="text-label-sm text-on-surface-variant">In Process</span>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-error-container px-gutter-sm py-gutter-xs text-label-sm text-on-error-container tabular-nums">
                    {s.delayed} Delayed
                  </span>
                </div>
              </Link>
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}
