import { useId, useState, type ComponentProps } from "react";
import { BookUser, Search, UserPlus } from "lucide-react";
import { cn } from "@/lib/cn";
import { CUSTOMERS } from "@/mocks/newOrder";
import { FieldError, Required, fieldClass, labelClass } from "./styles";

export type Customer = (typeof CUSTOMERS)[number];

type ContactsApi = { select: (props: string[], opts?: { multiple?: boolean }) => Promise<{ name?: string[]; tel?: string[] }[]> };

/**
 * Customer Name with search over existing customers (combobox), "+ Add New" and
 * "Import from Contacts" (browser Contact Picker; Android Chrome).
 */
export function CustomerField({
  value,
  inputProps,
  error,
  status,
  onPick,
  onAddNew,
  onContact,
  onContactsUnsupported,
}: {
  value: string;
  inputProps: ComponentProps<"input">;
  error?: string;
  /** "existing" | "new" | "" — shown as a small badge */
  status: "existing" | "new" | "";
  onPick: (c: Customer) => void;
  onAddNew: () => void;
  onContact: (c: { name: string; mobile: string }) => void;
  onContactsUnsupported: () => void;
}) {
  const id = useId();
  const listId = id + "-list";
  const errorId = id + "-error";
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const q = value.trim().toLowerCase();
  // TODO: new backend — customers from the directory (old backend: /desk people, kind "Customer").
  const matches = q ? CUSTOMERS.filter((c) => c.name.toLowerCase().includes(q) || c.mobile.includes(q)).slice(0, 6) : [];
  const exact = matches.length === 1 && matches[0]!.name.toLowerCase() === q;
  const show = open && matches.length > 0 && !exact;

  const pick = (c: Customer) => {
    onPick(c);
    setOpen(false);
  };

  const importContact = async () => {
    const contacts = (navigator as Navigator & { contacts?: ContactsApi }).contacts;
    if (!contacts) return onContactsUnsupported();
    try {
      const [c] = await contacts.select(["name", "tel"], { multiple: false });
      if (c) onContact({ name: c.name?.[0] ?? "", mobile: c.tel?.[0] ?? "" });
    } catch {
      /* user cancelled */
    }
  };

  return (
    <div className="flex flex-col gap-gutter-xs sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <label htmlFor={id} className={labelClass}>
          Customer Name
          <Required />
          {status && (
            <span
              className={cn(
                "ml-gutter-sm rounded-full px-gutter-sm py-0.5 text-label-sm",
                status === "existing" ? "bg-success-container text-on-success-container" : "bg-info-container text-on-info-container",
              )}
            >
              {status === "existing" ? "Existing customer" : "New customer"}
            </span>
          )}
        </label>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex items-center gap-gutter-xs rounded-lg bg-accent-container px-gutter-sm py-gutter-xs text-label-sm text-on-accent-container hover:opacity-90"
          >
            <UserPlus className="size-3.5" aria-hidden />Add New
          </button>
          <button
            type="button"
            onClick={importContact}
            className="inline-flex items-center gap-gutter-xs rounded-lg bg-surface-container px-gutter-sm py-gutter-xs text-label-sm text-on-surface hover:bg-outline-variant/40"
          >
            <BookUser className="size-3.5" aria-hidden />
            Import from Contacts
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-on-surface-variant" aria-hidden />
        <input
          {...inputProps}
          id={id}
          type="text"
          autoComplete="off"
          placeholder="Search existing customer..."
          role="combobox"
          aria-expanded={show}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={show ? `${listId}-${active}` : undefined}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={cn(fieldClass, "pl-10")}
          onChange={(e) => {
            inputProps.onChange?.(e);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={(e) => {
            inputProps.onBlur?.(e);
            // Let a click on a suggestion land first.
            setTimeout(() => setOpen(false), 120);
          }}
          onKeyDown={(e) => {
            if (!show) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => (a + 1) % matches.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => (a - 1 + matches.length) % matches.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              pick(matches[active]!);
            } else if (e.key === "Escape") setOpen(false);
          }}
        />
        {show && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-outline-variant bg-surface py-1 shadow-[0_6px_20px_rgba(30,42,68,0.12)]"
          >
            {matches.map((c, i) => (
              <li
                key={c.mobile}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(c);
                }}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm text-body-md",
                  i === active ? "bg-surface-container-low text-on-surface" : "text-on-surface",
                )}
              >
                <span>{c.name}</span>
                <span className="text-label-md text-on-surface-variant tabular-nums">
                  +91 {c.mobile.slice(0, 5)} {c.mobile.slice(5)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <FieldError id={errorId} message={error} />
    </div>
  );
}
