import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import {
  ChartColumn,
  ChevronDown,
  CirclePlus,
  FolderCog,
  Gem,
  LayoutDashboard,
  ReceiptText,
  ScanQrCode,
  Settings,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/api";
import { cn } from "@/lib/cn";
import { useSession } from "@/auth/useSession";
import { ORDER_COUNTS } from "@/mocks/dashboard";
import { useMastersVersion } from "@/mocks/masters";
import { SETTINGS } from "@/mocks/settings";

/*
 * Sidebar — Stitch design "Dashboard" (white surface).
 * Items are filtered by role (src/lib/permissions.ts) and ordered by each role's main task.
 */

type Block = "dashboard" | "orders" | "new" | "scan" | "reports" | "masters" | "settings";

/** Menu order per role: the role's main task first. A role still sees only what it may use. */
const ROLE_MENU: Record<Role, Block[]> = {
  Admin: ["dashboard", "orders", "new", "reports", "masters", "settings"],
  Counter: ["new", "dashboard", "orders", "reports"],
  Workshop: ["dashboard", "scan", "orders"],
  Viewer: ["dashboard", "orders", "reports"],
};

const itemClass = (active: boolean) =>
  cn(
    "flex items-center gap-gutter-md rounded-lg px-gutter-md py-gutter-md text-label-lg transition-colors duration-100",
    active
      ? "bg-accent font-semibold text-on-accent"
      : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface",
  );

const subClass = (active: boolean) =>
  cn(
    "flex items-center justify-between rounded-lg px-gutter-md text-body-md transition-colors duration-100",
    active
      ? "bg-surface-container-low font-medium text-on-surface"
      : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface",
  );

function NavItem({ to, icon: Icon, label, onNavigate }: { to: string; icon: LucideIcon; label: string; onNavigate?: () => void }) {
  return (
    <NavLink to={to} end onClick={onNavigate} className={({ isActive }) => itemClass(isActive)}>
      <Icon className="size-5 shrink-0" aria-hidden />
      <span>{label}</span>
    </NavLink>
  );
}

// Counts are filled from /desk in live mode (src/data/fromDesk.ts); read them at render time.
const ORDER_LINKS = [
  { status: "in-process", label: "In Process", count: () => ORDER_COUNTS.inProcess, pill: "bg-accent-container text-on-accent-container" },
  { status: "delayed", label: "Delayed", count: () => ORDER_COUNTS.delayed, pill: "bg-error-container text-on-error-container" },
  { status: "delivered", label: "Delivered", count: () => ORDER_COUNTS.delivered, pill: "bg-success-container text-on-success-container" },
];

const MASTER_LINKS = [
  { tab: "customers", label: "Customers" },
  { tab: "items", label: "Items" },
  { tab: "karigars", label: "Karigars" },
  { tab: "processes", label: "Processes" },
  { tab: "order-types", label: "Order Types" },
  { tab: "users", label: "Users" },
];

/** Navigation content. Used by the desktop sidebar and the mobile menu. */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  useMastersVersion(); // order counters follow /desk (live mode)
  const { can, canSeePage, role } = useSession();
  const { pathname, search } = useLocation();
  const [ordersOpen, setOrdersOpen] = useState(true);
  const status = new URLSearchParams(search).get("status");
  const onOrders = pathname === "/orders";
  // An order page (detail, job card) belongs to Orders; New Order has its own link.
  const onOrderPage = pathname.startsWith("/orders/") && pathname !== "/orders/new";

  return (
    <div className="flex min-h-full flex-col justify-between bg-surface text-on-surface">
      <div className="flex flex-col gap-gutter-xl p-gutter-lg">
        {/* Brand */}
        <Link to="/dashboard" onClick={onNavigate} className="flex items-center gap-gutter-md px-gutter-sm pt-gutter-xs">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent">
            <Gem className="size-[22px]" aria-hidden />
          </div>
          <div className="flex flex-col">
            <span className="text-title-lg leading-tight text-primary">IJPL</span>
            <span className="text-label-md text-on-surface-variant">Order Tracking CRM</span>
          </div>
        </Link>

        <nav className="flex flex-col gap-gutter-xs" aria-label="Main">
          {ROLE_MENU[role].map((block) => {
            switch (block) {
              case "dashboard":
                return <NavItem key={block} to="/dashboard" icon={LayoutDashboard} label="Dashboard" onNavigate={onNavigate} />;
              case "new":
                return can("book") && <NavItem key={block} to="/orders/new" icon={CirclePlus} label="New Order" onNavigate={onNavigate} />;
              case "scan":
                return <NavItem key={block} to="/scan" icon={ScanQrCode} label="Scan QR" onNavigate={onNavigate} />;
              case "reports":
                return canSeePage("Reports") && <NavItem key={block} to="/reports" icon={ChartColumn} label="Reports" onNavigate={onNavigate} />;
              case "orders":
                return (
                  canSeePage("Orders") && (
                    <div key={block} className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center">
                        <Link
                          to="/orders"
                          onClick={onNavigate}
                          aria-current={(onOrders && !status) || onOrderPage ? "page" : undefined}
                          className={cn(itemClass((onOrders && !status) || onOrderPage), "flex-1")}
                        >
                          <ReceiptText className="size-5 shrink-0" aria-hidden />
                          <span>Orders</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => setOrdersOpen((o) => !o)}
                          aria-expanded={ordersOpen}
                          aria-label={ordersOpen ? "Collapse orders menu" : "Expand orders menu"}
                          className="-ml-9 flex size-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container"
                        >
                          <ChevronDown className={cn("size-4 transition-transform duration-100", !ordersOpen && "-rotate-90")} aria-hidden />
                        </button>
                      </div>
                      {ordersOpen && (
                        <div className="ml-gutter-lg flex flex-col gap-gutter-xs border-l border-outline-variant pl-gutter-lg">
                          {ORDER_LINKS.map((l) => (
                            <Link
                              key={l.status}
                              to={`/orders?status=${l.status}`}
                              onClick={onNavigate}
                              aria-current={onOrders && status === l.status ? "page" : undefined}
                              className={cn(subClass(onOrders && status === l.status), "py-gutter-xs")}
                            >
                              <span>{l.label}</span>
                              <span className={cn("rounded-full px-2 py-0.5 text-label-sm font-semibold tabular-nums", l.pill)}>{l.count()}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                );
              case "masters":
                return (
                  canSeePage("Masters") && (
                    <div key={block} className="flex flex-col gap-gutter-xs pt-gutter-md">
                      <div
                        className={cn(
                          "flex items-center gap-gutter-md px-gutter-md py-gutter-xs",
                          pathname.startsWith("/masters") ? "font-semibold text-primary" : "text-on-surface-variant",
                        )}
                      >
                        <FolderCog className="size-[18px]" aria-hidden />
                        <span className="text-label-md tracking-wider uppercase">Masters</span>
                      </div>
                      <div className="ml-gutter-lg flex flex-col gap-gutter-xs border-l border-outline-variant pl-gutter-lg">
                        {MASTER_LINKS.map((m) => (
                          <NavLink
                            key={m.tab}
                            to={`/masters/${m.tab}`}
                            onClick={onNavigate}
                            className={({ isActive }) =>
                              cn(
                                "flex items-center rounded-lg px-gutter-md py-gutter-sm transition-colors duration-100",
                                isActive
                                  ? "bg-accent text-label-md font-semibold text-on-accent"
                                  : "text-body-md text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface",
                              )
                            }
                          >
                            {m.label}
                          </NavLink>
                        ))}
                      </div>
                    </div>
                  )
                );
              case "settings":
                return (
                  canSeePage("Settings") && (
                    <div key={block} className="mt-gutter-sm">
                      <NavItem to="/settings" icon={Settings} label="Settings" onNavigate={onNavigate} />
                    </div>
                  )
                );
            }
          })}
        </nav>
      </div>

      <div className="border-t border-outline-variant p-gutter-lg">
        {/* Shop name = print header from Settings. */}
        <p className="text-label-md text-on-surface-variant">{SETTINGS.header}</p>
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside
      aria-label="Sidebar navigation"
      className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 overflow-y-auto border-r border-outline-variant lg:block"
    >
      <SidebarContent />
    </aside>
  );
}
