import { useQuery } from "@tanstack/react-query";
import { getDesk, type Desk, type PersonKind } from "@/api";

export const DESK_KEY = ["desk"] as const;

/** Everything from GET /desk. Refreshes every 60 s and when the window regains focus. */
export function useDesk() {
  return useQuery({
    queryKey: DESK_KEY,
    queryFn: getDesk,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
  });
}

/* Selectors. They use `select` so components only re-render when their slice changes. */

function useDeskSlice<T>(pick: (d: Desk) => T) {
  return useQuery({
    queryKey: DESK_KEY,
    queryFn: getDesk,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
    select: pick,
  });
}

const EMPTY: never[] = [];

/** All orders the current role can see (newest booking first). */
export function useOrders() {
  return useDeskSlice((d) => d.orders).data ?? EMPTY;
}

/** Shop settings; undefined until /desk has loaded. */
export function useSettings() {
  return useDeskSlice((d) => d.settings).data;
}

/** Directory entries of one kind. Pass activeOnly=false to include archived ones (Admin only sees those). */
export function usePeople(kind: PersonKind, activeOnly = true) {
  return (
    useDeskSlice((d) =>
      d.people.filter((p) => p.kind === kind && (!activeOnly || p.active)),
    ).data ?? EMPTY
  );
}

/** The signed-in user (or the previewed role in demo mode). */
export function useMe() {
  return useDeskSlice((d) => d.me).data;
}

/** Server "now" (IST) — use instead of the browser clock for due-date maths. */
export function useServerNow() {
  return useDeskSlice((d) => d.at).data;
}
