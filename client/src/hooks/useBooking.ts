import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getEstimate, getPlan, type EstimateInput } from "@/api";
import { LIVE } from "@/data/mode";

/**
 * New Order helpers (live mode only; mock mode plans in the browser).
 *
 *   usePlan(type)       POST /plan     → route, planned finish per stage, automatic delivery date
 *   useEstimate(input)  POST /estimate → forecast finish from similar past orders + risk check
 */

/** Server plan for an order type, starting now. `version` = settings version (re-plan after edits). */
export function usePlan(type: string, version: number | undefined) {
  return useQuery({
    queryKey: ["plan", type, version],
    queryFn: () => getPlan(type),
    enabled: LIVE && !!type,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
}

/** `value` after it has stopped changing for `ms`. */
function useSettled<T>(value: T, ms = 500) {
  const [settled, setSettled] = useState(value);
  const key = JSON.stringify(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ms]);
  return settled;
}

/** Risk check for the order being typed. `input` null = not enough details yet. */
export function useEstimate(input: EstimateInput | null) {
  const settled = useSettled(input);
  return useQuery({
    queryKey: ["estimate", settled],
    queryFn: () => getEstimate(settled!),
    enabled: LIVE && !!settled,
    staleTime: 30_000,
    retry: false,
  });
}
