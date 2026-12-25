import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getDesk } from "@/api";
import { useDesk, DESK_KEY } from "@/hooks/useDesk";
import { useFilters } from "@/lib/filters";
import { changed } from "@/mocks/masters";
import { applyDesk } from "./fromDesk";
import { setRefresher } from "./refresh";

/**
 * Live mode: keeps the pages' shared lists filled from GET /desk.
 * Must be inside <AuthGuard> (which waits for the first /desk and handles "not signed in").
 */
export function DeskSync({ children }: { children: ReactNode }) {
  const { data } = useDesk();
  const qc = useQueryClient();
  const { setDay } = useFilters();
  const applied = useRef<unknown>(null);
  const first = useRef(true);

  // Apply during render, so the first page render already sees server data.
  // Subscribers (sidebar, dashboard…) are told after commit: React forbids
  // updating other components while this one renders.
  if (data && applied.current !== data) {
    applied.current = data;
    applyDesk(data, false);
  }
  useLayoutEffect(() => {
    if (data) changed();
  }, [data]);

  // Top-bar date starts at the server's date.
  useEffect(() => {
    if (data && first.current) {
      first.current = false;
      setDay(data.at.slice(0, 10));
    }
  }, [data, setDay]);

  // Writes call refreshDesk() to reload /desk right away.
  useEffect(() => {
    setRefresher(async () => {
      const fresh = await qc.fetchQuery({ queryKey: DESK_KEY, queryFn: getDesk, staleTime: 0 });
      applied.current = fresh;
      applyDesk(fresh);
    });
  }, [qc]);

  return <>{children}</>;
}
