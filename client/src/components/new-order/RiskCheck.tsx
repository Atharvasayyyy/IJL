import { CircleCheck, LoaderCircle, TriangleAlert } from "lucide-react";
import type { Estimate } from "@/api";
import { cn } from "@/lib/cn";
import { formatClock, formatDmy } from "@/lib/format";

/**
 * "Delivery Risk Check" card on New Order (POST /estimate, live mode).
 * Compares the forecast finish (from similar past orders and the current queue) with the
 * delivery date on the form.
 */
export function RiskCheck({
  estimate,
  loading,
  error,
  ready,
}: {
  estimate: Estimate | undefined;
  loading: boolean;
  error: unknown;
  /** Weight and purity entered (the estimate needs them) */
  ready: boolean;
}) {
  const busy = queueTotal(estimate);
  return (
    <section aria-label="Delivery Risk Check" aria-live="polite" className="flex flex-col gap-gutter-md rounded-xl bg-surface p-gutter-xl shadow-[0_2px_10px_rgba(30,42,68,0.06)]">
      <header className="flex items-center justify-between gap-gutter-sm">
        <h2 className="text-title-md text-on-surface">Delivery Risk Check</h2>
        {loading && <LoaderCircle className="size-[18px] animate-spin text-on-surface-variant" aria-label="Checking" />}
      </header>

      {!ready ? (
        <p className="text-body-md text-on-surface-variant">Enter the purity and weight to check the delivery date against the workshop's load.</p>
      ) : error ? (
        <p className="text-body-md text-error-text">{error instanceof Error ? error.message : "The risk check is not available."}</p>
      ) : !estimate ? (
        <p className="text-body-md text-on-surface-variant">Checking…</p>
      ) : (
        <>
          <div
            className={cn(
              "flex items-start gap-gutter-sm rounded-lg p-gutter-md",
              estimate.risk ? "bg-error-container text-on-error-container" : "bg-success-container text-on-success-container",
            )}
          >
            {estimate.risk ? <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden /> : <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden />}
            <p className="text-label-md">
              {estimate.risk
                ? `At risk: likely ready ${formatDmy(estimate.eta)}, after the delivery date ${formatDmy(estimate.target)}.`
                : `On track: likely ready ${formatDmy(estimate.eta)}, before the delivery date ${formatDmy(estimate.target)}.`}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-gutter-sm text-label-md">
            <dt className="text-on-surface-variant">Forecast ready</dt>
            <dd className="text-right text-on-surface tabular-nums">
              {formatDmy(estimate.eta)} • {formatClock(estimate.eta)}
            </dd>
            <dt className="text-on-surface-variant">Route plan ends</dt>
            <dd className="text-right text-on-surface tabular-nums">{formatDmy(estimate.planEnd)}</dd>
            <dt className="text-on-surface-variant">Based on</dt>
            <dd className="text-right text-on-surface">
              {estimate.learned ? `${estimate.learned} of ${estimate.evidence.length} stages from past orders` : "the route plan (too few past orders)"}
            </dd>
            <dt className="text-on-surface-variant">Open orders on this route</dt>
            <dd className="text-right text-on-surface tabular-nums">{busy}</dd>
          </dl>
          {estimate.queue.some((q) => q.count) && (
            <ul className="flex flex-wrap gap-gutter-xs" aria-label="Orders waiting per stage">
              {estimate.queue.map((q) => (
                <li key={q.label} className="rounded-full bg-surface-container-low px-gutter-sm py-0.5 text-label-sm text-on-surface-variant tabular-nums">
                  {q.label}: {q.count}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

const queueTotal = (e: Estimate | undefined) => e?.queue.reduce((s, q) => s + q.count, 0) ?? 0;
