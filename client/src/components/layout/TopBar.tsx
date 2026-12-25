import { useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { Calendar, Menu, Plus, Printer, ScanQrCode, Search } from "lucide-react";
import { useSession } from "@/auth/useSession";
import { RoleSwitcher } from "@/auth/RoleSwitcher";
import { LIVE } from "@/data/mode";
import { useFilters } from "@/lib/filters";
import { formatDmy } from "@/lib/format";
import { cn } from "@/lib/cn";
import { DateFilter } from "./DateFilter";
import { UserMenu } from "./UserMenu";

/* Top bar — Stitch design "Dashboard". */

const outlineBtn =
  "inline-flex h-11 shrink-0 items-center justify-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface text-on-surface transition-colors duration-100 hover:bg-surface-container-low focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none";

/** Date chip that opens the browser's date picker. */
function DayPicker() {
  const { day, setDay } = useFilters();
  const input = useRef<HTMLInputElement>(null);
  const open = () => {
    const el = input.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
      el.click();
    }
  };
  return (
    <div className="relative shrink-0">
      <button type="button" onClick={open} className={cn(outlineBtn, "gap-gutter-sm px-gutter-md")} aria-label={`Working date ${formatDmy(day)}. Change date`}>
        <Calendar className="size-[18px] text-on-surface-variant" aria-hidden />
        <span className="hidden text-label-md tabular-nums sm:inline">{formatDmy(day)}</span>
      </button>
      <input
        ref={input}
        type="date"
        value={day}
        onChange={(e) => e.target.value && setDay(e.target.value)}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0"
      />
    </div>
  );
}

export function TopBar({ onMenu }: { onMenu: () => void }) {
  const { can } = useSession();
  const { search, setSearch } = useFilters();
  const onScan = useLocation().pathname === "/scan";
  const navigate = useNavigate();

  return (
    <header className="no-print sticky top-0 z-20 flex flex-wrap items-center justify-between gap-gutter-sm sm:flex-nowrap sm:gap-gutter-md border-b border-outline-variant bg-surface px-page-margin py-gutter-md lg:gap-gutter-lg lg:px-gutter-xl">
      <button type="button" onClick={onMenu} aria-label="Open menu" className={cn(outlineBtn, "w-11 lg:hidden")}>
        <Menu className="size-5" aria-hidden />
      </button>
      {/* Phones: search + date get their own full-width row under the buttons. */}
      <div className="order-last flex w-full min-w-0 items-center gap-gutter-sm sm:order-none sm:w-auto sm:max-w-2xl sm:flex-1 sm:gap-gutter-md">
        <form className="relative min-w-0 flex-1" role="search" onSubmit={(e) => e.preventDefault()}>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-on-surface-variant" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search orders or customers"
            placeholder="Search order no (e.g. JW24001), customer, karigar..."
            className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-low pr-gutter-md pl-10 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none"
          />
        </form>
        <DayPicker />
        <DateFilter />
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-gutter-sm sm:ml-0 sm:gap-gutter-md">
        {can("book") && (
          <button
            type="button"
            onClick={() => navigate("/orders/new")}
            aria-label="New Order"
            className="inline-flex h-11 items-center justify-center gap-gutter-xs rounded-lg bg-accent px-gutter-md text-on-accent shadow-sm transition-colors duration-100 hover:opacity-95 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none sm:px-gutter-lg"
          >
            <Plus className="size-5" aria-hidden />
            <span className="hidden text-label-lg sm:inline">New Order</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate("/scan")}
          aria-label="Scan QR"
          aria-current={onScan ? "page" : undefined}
          className={cn(
            onScan
              ? "inline-flex h-11 shrink-0 items-center justify-center gap-gutter-xs rounded-lg border-2 border-accent bg-accent-container text-on-accent-container focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              : outlineBtn,
            "w-11 md:w-auto md:px-gutter-md",
          )}
        >
          <ScanQrCode className={cn("size-5", onScan ? "text-on-accent-container" : "text-primary")} aria-hidden />
          <span className="hidden text-label-md md:inline">Scan QR</span>
        </button>
        <button type="button" onClick={() => window.print()} aria-label="Print report" title="Print" className={cn(outlineBtn.replace("inline-flex ", ""), "hidden w-11 sm:inline-flex")}>
          <Printer className="size-5" aria-hidden />
        </button>
        {/* Demo backend only (it hides itself otherwise). Needs /desk, so not in mock mode. */}
        {LIVE && <RoleSwitcher className="hidden md:block" />}
        <div className="hidden h-7 w-px bg-outline-variant sm:block" aria-hidden />
        <UserMenu />
      </div>
    </header>
  );
}
