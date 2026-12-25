import { useRef, type KeyboardEvent } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { ContactsTab } from "@/components/masters/ContactsTab";
import { ItemsTab } from "@/components/masters/ItemsTab";
import { OrderTypesTab } from "@/components/masters/OrderTypesTab";
import { ProcessesTab } from "@/components/masters/ProcessesTab";
import { UsersTab } from "@/components/masters/UsersTab";
import { cn } from "@/lib/cn";
import { CUSTOMERS, KARIGARS } from "@/mocks/masters";

/*
 * Masters — Stitch design "Masters". FRONTEND ONLY (src/mocks/masters.ts, in memory).
 * The tab is part of the URL (/masters/customers …), so the sidebar links and the tabs agree.
 */

const TABS = [
  { id: "customers", label: "Customers" },
  { id: "items", label: "Items" },
  { id: "karigars", label: "Karigars" },
  { id: "processes", label: "Processes" },
  { id: "order-types", label: "Order Types" },
  { id: "users", label: "Users" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function MastersPage() {
  const { tab } = useParams();
  const navigate = useNavigate();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = TABS.find((t) => t.id === tab)?.id;
  if (!current) return <Navigate to="/masters/customers" replace />;

  const go = (id: TabId) => navigate(`/masters/${id}`);
  const onKey = (e: KeyboardEvent, i: number) => {
    const n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const to = e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : n ? (i + n + TABS.length) % TABS.length : -1;
    if (to < 0) return;
    e.preventDefault();
    go(TABS[to]!.id);
    refs.current[to]?.focus();
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="text-headline-lg-mobile text-on-surface sm:text-headline-lg">Masters</h1>
          <p className="text-body-md text-on-surface-variant">Manage customers, jewellery items, karigars, stages, order types and user permissions.</p>
        </div>

        <div className="max-w-full overflow-x-auto">
          <div
            role="tablist"
            aria-label="Masters sections"
            className="inline-flex gap-gutter-xs rounded-xl sm:inline-grid sm:grid-cols-6 border border-outline-variant bg-surface p-gutter-xs shadow-[0_2px_10px_rgba(30,42,68,0.04)]"
          >
            {TABS.map((t, i) => {
              const active = t.id === current;
              return (
                <button
                  key={t.id}
                  ref={(el) => {
                    refs.current[i] = el;
                  }}
                  role="tab"
                  type="button"
                  id={`tab-${t.id}`}
                  aria-selected={active}
                  aria-controls={`panel-${t.id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => go(t.id)}
                  onKeyDown={(e) => onKey(e, i)}
                  className={cn(
                    "min-h-10 shrink-0 rounded-lg px-gutter-md py-gutter-xs text-label-md whitespace-nowrap transition-colors duration-100",
                    active ? "bg-primary text-on-primary" : "text-on-surface-variant hover:text-on-surface",
                  )}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <section role="tabpanel" id={`panel-${current}`} aria-labelledby={`tab-${current}`}>
        {current === "customers" && <ContactsTab key="c" kind="Customer" list={CUSTOMERS} />}
        {current === "items" && <ItemsTab />}
        {current === "karigars" && <ContactsTab key="k" kind="Karigar" list={KARIGARS} />}
        {current === "processes" && <ProcessesTab />}
        {current === "order-types" && <OrderTypesTab />}
        {current === "users" && <UsersTab />}
      </section>
    </div>
  );
}
