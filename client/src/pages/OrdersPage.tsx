import { Link, useSearchParams } from "react-router";
import { Card } from "@/components/ui";
import { OrdersTable } from "@/components/orders/OrdersTable";
import { PageHeader, PlaceholderNote } from "@/components/PageHeader";
import { useFilteredOrders } from "@/hooks/useFilteredOrders";
import { byUrgency, formatTotalWeight } from "@/lib/format";
import { ORDER_STATUS, isOrderStatus } from "@/lib/orders";

/** Orders list. `?status=in-process|delayed|delivered` comes from the sidebar's Orders menu. */
export function OrdersPage() {
  const [params] = useSearchParams();
  const raw = params.get("status");
  const status = isOrderStatus(raw) ? raw : null;
  const all = useFilteredOrders();
  const orders = status ? all.filter(ORDER_STATUS[status].test) : all;
  const sorted = [...orders].sort(byUrgency);
  const title = status ? `${ORDER_STATUS[status].label} Orders` : "Orders";
  return (
    <>
      <PageHeader
        title={title}
        subtitle={`${orders.length} orders · ${formatTotalWeight(orders)}`}
        actions={
          status ? (
            <Link to="/orders" className="text-label-md text-primary underline-offset-2 hover:underline">
              Show all orders
            </Link>
          ) : undefined
        }
      />
      <PlaceholderNote page="Orders" />
      <Card>
        <OrdersTable
          orders={sorted}
          emptyText={status ? `No ${ORDER_STATUS[status].label.toLowerCase()} orders match these filters.` : undefined}
        />
      </Card>
    </>
  );
}
