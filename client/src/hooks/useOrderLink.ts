import { useCallback } from "react";
import { useSearchParams } from "react-router";

/**
 * The Order Detail drawer opens from any page with `?order=JW24001`.
 * `open(no)` keeps the current page and its other filters; `close()` removes the param.
 */
export function useOrderLink() {
  const [params, setParams] = useSearchParams();
  const open = useCallback(
    (no: string) =>
      setParams((p) => {
        const next = new URLSearchParams(p);
        next.set("order", no);
        return next;
      }),
    [setParams],
  );
  const close = useCallback(
    () =>
      setParams((p) => {
        const next = new URLSearchParams(p);
        next.delete("order");
        return next;
      }),
    [setParams],
  );
  return { no: params.get("order"), open, close };
}
