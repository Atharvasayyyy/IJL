import { Navigate, useParams } from "react-router";

/** Old links to /orders/:no open the Order Detail drawer over the Orders list. */
export function OrderDetailPage() {
  const { no } = useParams();
  return <Navigate to={`/orders?order=${encodeURIComponent(no ?? "")}`} replace />;
}
