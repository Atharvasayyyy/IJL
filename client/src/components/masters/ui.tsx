import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useOverlay } from "@/components/ui/overlay";
import { cn } from "@/lib/cn";

/* Shared pieces for the Masters tabs (Stitch design "Masters"). */

export const CARD = "rounded-xl bg-surface shadow-[0_2px_10px_rgba(30,42,68,0.06)]";
export const TH = "px-gutter-lg py-gutter-md text-label-sm tracking-wider text-on-surface-variant uppercase";
export const TD = "px-gutter-lg py-gutter-md text-body-md";

/** Old-backend mobile rule: strip spaces/()+-, drop a leading 91, then exactly 10 digits. */
export const normalizeMobile = (x: string) => x.trim().replace(/[\s()+-]/g, "").replace(/^91(?=\d{10}$)/, "");
export const isMobile = (x: string) => /^\d{10}$/.test(normalizeMobile(x));
export const mobileText = (m: string) => (m ? `+91 ${m.slice(0, 5)} ${m.slice(5)}` : "—");

export function Toolbar({
  search,
  onSearch,
  placeholder,
  onAdd,
  addLabel = "Add New",
}: {
  search: string;
  onSearch: (v: string) => void;
  placeholder: string;
  onAdd?: () => void;
  addLabel?: string;
}) {
  return (
    <div className={cn(CARD, "flex flex-wrap items-center justify-between gap-gutter-md p-gutter-md")}>
      <div className="relative max-w-md min-w-0 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-on-surface-variant" aria-hidden />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-low pr-gutter-md pl-9 text-body-md text-on-surface placeholder:text-on-surface-variant focus:ring-2 focus:ring-accent focus:outline-none"
        />
      </div>
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-gutter-xs rounded-lg bg-accent px-gutter-lg text-on-accent shadow-sm transition-colors duration-100 hover:opacity-95"
        >
          <Plus className="size-5" aria-hidden />
          <span className="text-label-lg">{addLabel}</span>
        </button>
      )}
    </div>
  );
}

export function RowActions({ name, onEdit, onDelete, deleteDisabled }: { name: string; onEdit: () => void; onDelete: () => void; deleteDisabled?: string }) {
  return (
    <div className="flex items-center justify-end gap-gutter-xs">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${name}`}
        title="Edit"
        className="flex size-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
      >
        <Pencil className="size-[18px]" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={!!deleteDisabled}
        aria-label={`Delete ${name}`}
        title={deleteDisabled || "Delete"}
        className="flex size-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-error-container hover:text-error-text disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-on-surface-variant"
      >
        <Trash2 className="size-[18px]" aria-hidden />
      </button>
    </div>
  );
}

export function EmptyRow({ cols, children }: { cols: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={cols} className="px-gutter-lg py-gutter-xl text-center text-body-md text-on-surface-variant">
        {children}
      </td>
    </tr>
  );
}

/** Dialog from the design: header with title + close, body, footer buttons. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  width = "max-w-md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: string;
}) {
  useOverlay(open, onClose);
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    // Focus the first field (or the first button).
    const first = panel.current?.querySelector<HTMLElement>("input:not([type=hidden]):not([disabled]), select, textarea, button:not([aria-label='Close dialog'])");
    first?.focus();
    return () => (opener.current as HTMLElement | null)?.focus?.();
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-primary/40 p-gutter-lg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="master-dialog-title"
        className={cn("max-h-[calc(100vh-32px)] w-full overflow-y-auto rounded-xl border border-outline-variant bg-surface shadow-2xl", width)}
      >
        <header className="flex items-center justify-between border-b border-outline-variant px-gutter-xl py-gutter-md">
          <h2 id="master-dialog-title" className="text-title-lg text-on-surface">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex size-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low"
          >
            <X className="size-5" aria-hidden />
          </button>
        </header>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function DialogFooter({ onCancel, saveLabel = "Save", danger, busy }: { onCancel: () => void; saveLabel?: string; danger?: boolean; busy?: boolean }) {
  return (
    <footer className="flex items-center justify-end gap-gutter-sm border-t border-outline-variant pt-gutter-md">
      <button
        type="button"
        onClick={onCancel}
        className="h-11 rounded-lg border border-outline-variant bg-surface px-gutter-lg text-label-lg text-on-surface hover:bg-surface-container-low"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={busy}
        className={cn(
          "h-11 rounded-lg px-gutter-xl text-label-lg shadow-sm hover:opacity-95 disabled:opacity-60",
          danger ? "bg-error text-on-primary" : "bg-accent text-on-accent",
        )}
      >
        {saveLabel}
      </button>
    </footer>
  );
}

/** "Delete X?" confirmation. */
export function ConfirmDelete({
  open,
  title,
  message,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <form
        className="flex flex-col gap-gutter-md p-gutter-xl"
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm();
        }}
      >
        <div className="text-body-md text-on-surface-variant">{message}</div>
        <DialogFooter onCancel={onClose} saveLabel="Delete" danger />
      </form>
    </Dialog>
  );
}
