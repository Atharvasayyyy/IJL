import { cn } from "@/lib/cn";

/** Text input / select from the Stitch New Order design. */
export const fieldClass = cn(
  "h-11 w-full rounded-lg border border-outline-variant bg-surface px-gutter-md text-body-md text-on-surface",
  "focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none",
  "aria-[invalid=true]:border-error aria-[invalid=true]:ring-error/30",
);

export const labelClass = "text-label-md text-on-surface";

export function Required() {
  return (
    <span className="text-error-text" aria-hidden>
      {" "}*
    </span>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <span id={id} role="alert" className="text-label-sm text-error-text">
      {message}
    </span>
  );
}
