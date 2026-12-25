import { useId, type ComponentProps, type ReactElement, type ReactNode, cloneElement } from "react";
import { cn } from "@/lib/cn";

export const inputClass = cn(
  "block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm",
  "placeholder:text-slate-400 focus:border-gold-500 focus:ring-2 focus:ring-gold-500/30 focus:outline-none",
  "disabled:bg-slate-50 disabled:text-slate-500 aria-[invalid=true]:border-delay",
);

/**
 * Label + control + hint/error. Pass one control as the child; it gets the id and aria props.
 *
 *   <FormField label="Mobile" error={errors.mobile?.message}>
 *     <Input {...register("mobile")} />
 *   </FormField>
 */
export function FormField({
  label,
  hint,
  error,
  required,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }>;
}) {
  const id = useId();
  const note = id + "-note";
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-delay">*</span>}
      </label>
      {cloneElement(children, {
        id,
        "aria-invalid": !!error || undefined,
        "aria-describedby": error || hint ? note : undefined,
      })}
      {(error || hint) && (
        <p id={note} className={cn("text-xs", error ? "text-delay" : "text-slate-500")}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Textarea({ className, rows = 3, ...props }: ComponentProps<"textarea">) {
  return <textarea rows={rows} className={cn(inputClass, className)} {...props} />;
}
