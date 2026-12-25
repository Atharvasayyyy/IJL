import type { ReactNode } from "react";
import { ImageOff } from "lucide-react";
import { photoUrl, type Order } from "@/api";
import { cn } from "@/lib/cn";

export const CARD = "rounded-xl bg-surface shadow-[0_2px_10px_rgba(30,42,68,0.06)]";

/** Design photo: server photo id, or a data URL in mock mode. */
export const photoSrc = (o: Pick<Order, "photo">) =>
  !o.photo ? null : /^(data:|blob:|https?:|\/)/.test(o.photo) ? o.photo : photoUrl(o.photo);

export function OrderThumb({ order, className = "size-10" }: { order: Pick<Order, "photo" | "no">; className?: string }) {
  const src = photoSrc(order);
  return src ? (
    <img src={src} alt="" loading="lazy" className={cn("shrink-0 rounded-lg border border-outline-variant bg-surface-container-low object-cover", className)} />
  ) : (
    <span className={cn("flex shrink-0 items-center justify-center rounded-lg border border-dashed border-outline bg-surface-container-low text-outline", className)} title="No design photo">
      <ImageOff className="size-4" aria-label="No design photo" />
    </span>
  );
}

/** Tab strip with a count on each tab. Scrolls sideways on phones. */
export function QueueTabs<T extends string>({
  tabs,
  counts,
  value,
  onChange,
  label,
  big,
}: {
  tabs: { id: T; label: string }[];
  counts: Record<T, number>;
  value: T;
  onChange: (t: T) => void;
  label: string;
  big?: boolean;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-gutter-xs overflow-x-auto border-b border-outline-variant">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            "-mb-px inline-flex shrink-0 items-center gap-gutter-xs border-b-2 whitespace-nowrap",
            big ? "h-12 px-gutter-sm text-label-lg sm:px-gutter-md" : "h-11 px-gutter-md text-label-md",
            value === t.id ? "border-accent text-on-surface" : "border-transparent text-on-surface-variant hover:text-on-surface",
          )}
        >
          {t.label}
          <span
            className={cn(
              "rounded-full px-gutter-sm text-label-sm tabular-nums",
              value === t.id ? "bg-accent-container text-on-accent-container" : "bg-surface-container text-on-surface-variant",
            )}
          >
            {counts[t.id]}
          </span>
        </button>
      ))}
    </div>
  );
}

export function PageTitle({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-gutter-md">
      <div className="flex flex-col gap-gutter-xs">
        <h1 className="text-headline-lg-mobile text-on-surface sm:text-headline-lg">{title}</h1>
        {sub && <p className="text-body-md text-on-surface-variant">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-gutter-sm">{actions}</div>}
    </div>
  );
}

export function EmptyQueue({ children }: { children: ReactNode }) {
  return <p className="px-gutter-lg py-gutter-xl text-center text-body-md text-on-surface-variant">{children}</p>;
}
