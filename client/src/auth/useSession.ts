import { useCallback } from "react";
import { useNavigate } from "react-router";
import { MOCK_USER } from "@/mocks/session";
import { can, canSeePage, type Action, type Page } from "@/lib/permissions";

/**
 * Signed-in user for the FRONTEND-ONLY build (mock, no backend).
 * TODO: new backend — swap MOCK_USER for the real session; keep this hook's shape
 * so the layout and pages don't change.
 */
export function useSession() {
  const navigate = useNavigate();
  const user = MOCK_USER;
  const signOut = useCallback(() => navigate("/login", { replace: true }), [navigate]);
  return {
    user,
    role: user.role,
    can: (action: Action) => can(user.role, action),
    canSeePage: (page: Page) => canSeePage(user.role, page),
    signOut,
  };
}
