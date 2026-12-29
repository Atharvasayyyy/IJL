import { useCallback, useState } from "react";
import { createPortal } from "react-dom";
import { Outlet } from "react-router";
import { X } from "lucide-react";
import { OrderDrawer } from "@/components/orders/OrderDrawer";
import { useOverlay } from "@/components/ui/overlay";
import { useStackedTables } from "@/hooks/useStackedTables";
import { Sidebar, SidebarContent } from "./Sidebar";
import { TopBar } from "./TopBar";

/** Mobile: the sidebar becomes a slide-in menu. */
function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-primary/50" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label="Menu" className="relative h-full w-72 max-w-[85vw] overflow-y-auto shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="absolute top-5 right-3 z-10 rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container-low"
        >
          <X className="size-5" />
        </button>
        <SidebarContent onNavigate={onClose} />
      </div>
    </div>,
    document.body,
  );
}

export function AppLayout() {
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  useStackedTables(); // phones: tables become cards with column labels
  return (
    <div className="min-h-screen bg-surface-container-low text-on-surface print:bg-white">
      <Sidebar />
      <MobileMenu open={menu} onClose={closeMenu} />
      <div className="flex min-h-screen min-w-0 flex-col lg:pl-64 print:pl-0">
        <TopBar onMenu={() => setMenu(true)} />
        <main className="flex-1 p-page-margin lg:p-gutter-xl">
          <Outlet />
        </main>
      </div>
      {/* Order Detail drawer: any page, opened with ?order=JW24001 */}
      <OrderDrawer />
    </div>
  );
}
