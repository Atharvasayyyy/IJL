import { createBrowserRouter, Navigate } from "react-router";
import { AuthGuard, MockGuard, RequireAction, RequirePage } from "@/auth/AuthGuard";
import { DeskSync } from "@/data/DeskSync";
import { LIVE } from "@/data/mode";
import { AppLayout } from "@/components/layout/AppLayout";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { OrdersPage } from "@/pages/OrdersPage";
import { OrderDetailPage } from "@/pages/OrderDetailPage";
import { NewOrderPage } from "@/pages/NewOrderPage";
import { JobCardPage } from "@/pages/JobCardPage";
import { ScanPage } from "@/pages/ScanPage";
import { MastersPage } from "@/pages/MastersPage";
import { ReportsPage } from "@/pages/ReportsPage";
import {
  DeliveriesPage,
  NotFoundPage,
} from "@/pages/Placeholders";
import { SettingsPage } from "@/pages/SettingsPage";
import type { Page } from "@/lib/permissions";
import type { ReactNode } from "react";

const only = (page: Page, el: ReactNode) => <RequirePage page={page}>{el}</RequirePage>;

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    // Live mode: sign-in check + load /desk (backend in ../backend) before any page shows.
    // Mock mode (VITE_DATA=mock): sample data only, no backend.
    element: LIVE ? (
      <AuthGuard>
        <DeskSync>
          <AppLayout />
        </DeskSync>
      </AuthGuard>
    ) : (
      <MockGuard>
        <AppLayout />
      </MockGuard>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: "dashboard", element: <DashboardPage /> },
      { path: "orders", element: <OrdersPage /> },
      {
        path: "orders/new",
        element: (
          <RequireAction action="book">
            <NewOrderPage />
          </RequireAction>
        ),
      },
      { path: "orders/:no", element: <OrderDetailPage /> },
      { path: "orders/:no/job-card", element: <JobCardPage /> },
      { path: "scan", element: <ScanPage /> },
      { path: "deliveries", element: only("Deliveries", <DeliveriesPage />) },
      { path: "reports", element: only("Reports", <ReportsPage />) },
      { path: "masters", element: only("Masters", <MastersPage />) },
      { path: "masters/:tab", element: only("Masters", <MastersPage />) },
      { path: "settings", element: only("Settings", <SettingsPage />) },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
