import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { StatusTone } from "@/lib/format";

export type BadgeTone = StatusTone | "navy";

const TONES: Record<BadgeTone, string> = {
  red: "bg-red-50 text-red-700 ring-red-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/25",
  blue: "bg-blue-50 text-blue-700 ring-blue-600/20",
  gold: "bg-gold-50 text-gold-700 ring-gold-500/30",
  green: "bg-green-50 text-green-700 ring-green-600/20",
  gray: "bg-slate-100 text-slate-600 ring-slate-500/20",
  navy: "bg-navy-50 text-navy-700 ring-navy-500/20",
};

const DOTS: Record<BadgeTone, string> = {
  red: "bg-delay",
  amber: "bg-amber-500",
  blue: "bg-blue-500",
  gold: "bg-gold-500",
  green: "bg-ontime",
  gray: "bg-slate-400",
  navy: "bg-navy-500",
};

export function Badge({
  tone = "gray",
  dot,
  className,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        TONES[tone],
        className,
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full", DOTS[tone])} aria-hidden />}
      {children}
    </span>
  );
}
