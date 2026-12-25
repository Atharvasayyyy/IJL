import { cn } from "@/lib/cn";

/** Stage colours from the Stitch designs. */
const BY_STAGE: Record<string, string> = {
  CAD: "bg-primary-container text-on-primary-container",
  CAM: "bg-info-container text-on-info-container",
  Wax: "bg-amber-container text-on-amber-container",
  Casting: "bg-accent-container text-on-accent-container",
  Factory: "bg-neutral-container text-on-neutral-container",
  Delivery: "bg-success-container text-on-success-container",
  Delivered: "bg-delivered text-on-delivered",
};

// For custom stages added in Settings: cycle through the same colours by position.
const FALLBACK = Object.values(BY_STAGE).slice(0, 5);

/** Current stage label. `index` = position in settings.processes, used only for custom stages. */
export function StagePill({ stage, index = 0, className }: { stage: string; index?: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-lg px-gutter-sm py-gutter-xs text-label-sm whitespace-nowrap",
        BY_STAGE[stage] ?? FALLBACK[Math.max(0, index) % FALLBACK.length],
        className,
      )}
    >
      {stage}
    </span>
  );
}
