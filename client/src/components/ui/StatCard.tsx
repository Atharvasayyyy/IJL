import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "navy" | "gold" | "red" | "green" | "blue";

const TONES: Record<Tone, string> = {
  navy: "bg-navy-50 text-navy-700",
  gold: "bg-gold-50 text-gold-700",
  red: "bg-red-50 text-delay",
  green: "bg-green-50 text-ontime",
  blue: "bg-blue-50 text-blue-600",
};

export interface StatCardProps {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
  /** e.g. "+12% vs last week" */
  trend?: ReactNode;
  onClick?: () => void;
}

export function StatCard({ label, value, sub, icon, tone = "navy", trend, onClick }: StatCardProps) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "flex w-full flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm",
        onClick && "transition hover:border-gold-300 hover:shadow-md",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        {icon && <span className={cn("rounded-lg p-2 [&>svg]:size-5", TONES[tone])}>{icon}</span>}
      </div>
      <strong className="text-2xl font-semibold tracking-tight text-navy-800">{value}</strong>
      {(sub || trend) && (
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>{sub}</span>
          {trend}
        </div>
      )}
    </Tag>
  );
}
