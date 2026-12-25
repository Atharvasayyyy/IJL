import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

/**
 * Segmented choice (radio group) from the design: Metal Colour, Whose Metal.
 * Arrow keys move between options, as with native radios.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  activeClass = "bg-primary text-on-primary",
  invalid,
  describedBy,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  activeClass?: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = options.findIndex((o) => o.value === value);

  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (Math.max(0, index) + step + options.length) % options.length;
    onChange(options[next]!.value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      onKeyDown={onKey}
      className={cn(
        "grid gap-gutter-xs rounded-lg border border-outline-variant bg-surface-container-low p-gutter-xs",
        invalid && "border-error",
      )}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (index < 0 && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-9 rounded-lg px-gutter-sm text-label-sm transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none",
              on ? activeClass : "text-on-surface-variant hover:text-on-surface",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
