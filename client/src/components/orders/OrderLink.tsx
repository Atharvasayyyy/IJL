import { useOrderLink } from "@/hooks/useOrderLink";

/** An order number that opens the Order Detail drawer (?order=…) on the current page. */
export function OrderLink({ no, className = "text-on-surface hover:underline" }: { no: string; className?: string }) {
  const { open } = useOrderLink();
  return (
    <button type="button" onClick={() => open(no)} className={className}>
      {no}
    </button>
  );
}
