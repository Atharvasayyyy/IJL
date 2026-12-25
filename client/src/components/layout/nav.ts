import { ChartColumn, ClipboardList, Database, LayoutDashboard, Settings, Truck, type LucideIcon } from "lucide-react";
import type { Page } from "@/lib/permissions";

export const NAV: { page: Page; to: string; icon: LucideIcon }[] = [
  { page: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { page: "Orders", to: "/orders", icon: ClipboardList },
  { page: "Deliveries", to: "/deliveries", icon: Truck },
  { page: "Reports", to: "/reports", icon: ChartColumn },
  { page: "Masters", to: "/masters", icon: Database },
  { page: "Settings", to: "/settings", icon: Settings },
];
