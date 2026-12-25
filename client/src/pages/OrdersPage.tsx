import { Card } from "@/components/ui";
import { OrdersTable } from "@/components/orders/OrdersTable";
import { PageHeader, PlaceholderNote } from "@/components/PageHeader";
import { useFilteredOrders } from "@/hooks/useFilteredOrders";
import { byUrgency, formatTotalWeight } from "@/lib/format";

export function OrdersPage() {
  const orders = useFilteredOrders();
  const sorted = [...orders].sort(byUrgency);
  return (
    <>
      <PageHeader title="Orders" subtitle={`${orders.length} orders · ${formatTotalWeight(orders)}`} />
      <PlaceholderNote page="Orders" />
      <Card>
        <OrdersTable orders={sorted} />
      </Card>
    </>
  );
}
