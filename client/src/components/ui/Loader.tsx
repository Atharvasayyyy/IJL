import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

export function Loader({ label = "Loading…", className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn("flex items-center justify-center gap-2 p-8 text-sm text-slate-500", className)}>
      <LoaderCircle className="size-5 animate-spin text-gold-500" aria-hidden />
      {label}
    </div>
  );
}

export function FullPageLoader({ label }: { label?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <Loader label={label} />
    </div>
  );
}
