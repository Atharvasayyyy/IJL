import type { ReactNode } from "react";
import { useServerNow } from "@/hooks/useDesk";
import { formatDate } from "@/lib/format";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  const now = useServerNow();
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {now && <p className="text-xs font-medium text-slate-500">{formatDate(now)} · IST</p>}
        <h1 className="text-2xl font-semibold tracking-tight text-navy-800">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Marks a page that will be rebuilt from its Stitch design. */
export function PlaceholderNote({ page }: { page: string }) {
  return (
    <div className="mb-6 rounded-xl border border-dashed border-gold-300 bg-gold-50/60 px-4 py-3 text-sm text-gold-700">
      Placeholder for the <b>{page}</b> page — it will be replaced with the Stitch design. Data below is live from the old backend.
    </div>
  );
}
