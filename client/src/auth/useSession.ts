import { useCallback } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { logout, setPreviewRole } from "@/api";
import { LIVE } from "@/data/mode";
import { MOCK_USER } from "@/mocks/session";
import { setMockSignedIn } from "@/mocks/login";
import { useMastersVersion } from "@/mocks/masters";
import { can, canSeePage, type Action, type Page } from "@/lib/permissions";

/**
 * Signed-in user. Live mode: filled from /desk by <DeskSync> (src/data/fromDesk.ts).
 * Mock mode: the sample user in src/mocks/session.ts.
 */
export function useSession() {
  useMastersVersion(); // re-render when /desk reloads (e.g. demo role preview)
  const navigate = useNavigate();
  const qc = useQueryClient();
  const user = MOCK_USER;
  const signOut = useCallback(async () => {
    if (LIVE) {
      try {
        await logout();
      } catch {
        /* signed out anyway */
      }
      setPreviewRole(null);
      qc.clear();
    } else setMockSignedIn(false);
    navigate("/login", { replace: true });
  }, [navigate, qc]);
  return {
    user,
    role: user.role,
    can: (action: Action) => can(user.role, action),
    canSeePage: (page: Page) => canSeePage(user.role, page),
    signOut,
  };
}
