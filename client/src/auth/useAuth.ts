import { useCallback } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { logout, setPreviewRole, type Role } from "@/api";
import { useDesk, DESK_KEY } from "@/hooks/useDesk";
import { can, canOp, canSeePage, type Action, type Page } from "@/lib/permissions";
import type { MoveOp } from "@/api";

/**
 * Current user + permission helpers. Use inside <AuthGuard> (desk is loaded there).
 *
 *   const { role, can } = useAuth();
 *   {can("book") && <Button>New order</Button>}
 */
export function useAuth() {
  const { data } = useDesk();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const role = data?.me.role;

  const signOut = useCallback(async () => {
    try {
      await logout();
    } finally {
      setPreviewRole(null);
      qc.clear();
      navigate("/login", { replace: true });
    }
  }, [qc, navigate]);

  /** Demo mode only: view the app as another role (sends X-Preview-Role). */
  const previewAs = useCallback(
    async (r: Role) => {
      setPreviewRole(r);
      await qc.resetQueries({ queryKey: DESK_KEY });
    },
    [qc],
  );

  return {
    me: data?.me,
    role,
    demo: !!data?.demo,
    can: (action: Action) => can(role, action),
    canOp: (op: MoveOp) => canOp(role, op),
    canSeePage: (page: Page) => canSeePage(role, page),
    signOut,
    previewAs,
  };
}
