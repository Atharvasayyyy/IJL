import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { RefreshCw, ServerCrash } from "lucide-react";
import { ApiError } from "@/api";
import { useDesk } from "@/hooks/useDesk";
import { Button, EmptyState, FullPageLoader } from "@/components/ui";
import { useSession } from "./useSession";
import { can, canSeePage, type Action, type Page } from "@/lib/permissions";
import { isMockSignedIn } from "@/mocks/login";

/** Loads /desk. Not signed in (401) → /login. Other errors → retry screen. */
export function AuthGuard({ children }: { children: ReactNode }) {
  const { data, error, isPending, refetch, isFetching } = useDesk();
  const location = useLocation();

  if (isPending) return <FullPageLoader label="Opening workshop…" />;

  if (error) {
    if (error instanceof ApiError && error.status === 401)
      return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <EmptyState
          icon={<ServerCrash />}
          title="Could not load the workshop"
          description={error.message}
          action={
            <Button variant="navy" icon={<RefreshCw className="size-4" />} loading={isFetching} onClick={() => refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  return data ? <>{children}</> : null;
}

/** Mock mode (VITE_DATA=mock): the sample app also opens on the Sign In page until someone signs in. */
export function MockGuard({ children }: { children: ReactNode }) {
  const location = useLocation();
  if (!isMockSignedIn()) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

/** Hides a page from roles that may not see it (same rules as the sidebar). */
// FRONTEND-ONLY build: role comes from the mock session (useSession), not /desk.
export function RequirePage({ page, children }: { page: Page; children: ReactNode }) {
  const { role } = useSession();
  if (!canSeePage(role, page)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

/** Hides a page from roles that may not do an action (e.g. New Order needs "book"). */
export function RequireAction({ action, children }: { action: Action; children: ReactNode }) {
  const { role } = useSession();
  if (!can(role, action)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}
