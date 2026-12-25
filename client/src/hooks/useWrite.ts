import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { WriteResult } from "@/api";
import { DESK_KEY } from "./useDesk";

/**
 * Wraps any write function from src/api (bookOrder, moveOrder, saveSettings...).
 *
 * - Keeps ONE request UUID per form until the save succeeds, so retrying the same
 *   form after an error/timeout can never create a duplicate on the server.
 * - Invalidates ["desk"] after every successful write.
 *
 * Usage:
 *   const move = useWrite(moveOrder);
 *   move.mutate({ no, rev, op: "issue" });
 *   move.resetRequest(); // call when the form is reopened for a different record
 */
export function useWrite<TInput>(
  fn: (input: TInput, requestId: string) => Promise<WriteResult>,
) {
  const qc = useQueryClient();
  const requestId = useRef<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: TInput) => {
      requestId.current ??= crypto.randomUUID();
      return fn(input, requestId.current);
    },
    onSuccess: async () => {
      requestId.current = null;
      await qc.invalidateQueries({ queryKey: DESK_KEY });
    },
  });

  return {
    ...mutation,
    /** Start a fresh request id (e.g. when the form is opened for another record). */
    resetRequest: () => {
      requestId.current = null;
    },
  };
}
