import { CircleCheck, LoaderCircle, TriangleAlert } from "lucide-react";
import type { Estimate } from "@/api";
import { cn } from "@/lib/cn";
import { formatDmy } from "@/lib/format";

/**
 * "Delivery Risk Check" card on New Order (POST /estimate, live mode).
 * Compares the forecast finish (from similar past orders) with the delivery date on the form:
 * a verdict (On track / At risk), the likely-ready date and the delivery date.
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
  return (
    <section aria-label="Delivery Risk Check" aria-live="polite" className="flex flex-col gap-gutter-md rounded-xl bg-surface p-gutter-xl shadow-[0_2px_10px_rgba(30,42,68,0.06)]">
      <header className="flex items-center justify-between gap-gutter-sm">
        <h2 className="text-title-md text-on-surface">Delivery Risk Check</h2>
        {loading && <LoaderCircle className="size-[18px] animate-spin text-on-surface-variant" aria-label="Checking" />}
      </header>

      {!ready ? (
        <p className="text-body-md text-on-surface-variant">Enter the purity and weight to check if the order will be ready by the delivery date.</p>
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
              {estimate.risk ? "At risk: likely ready after the delivery date." : "On track: likely ready before the delivery date."}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-gutter-sm text-label-md">
            <dt className="text-on-surface-variant">Likely ready</dt>
            <dd className="text-right text-on-surface tabular-nums">{formatDmy(estimate.eta)}</dd>
            <dt className="text-on-surface-variant">Delivery date</dt>
            <dd className="text-right text-on-surface tabular-nums">{formatDmy(estimate.target)}</dd>
          </dl>
        </>
      )}
    </section>
  );
}
