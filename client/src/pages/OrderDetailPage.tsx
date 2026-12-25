import { Link, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { photoUrl, qrUrl } from "@/api";
import { Card, CardBody, CardHeader, EmptyState, StageTracker, StatusBadge } from "@/components/ui";
import { PageHeader, PlaceholderNote } from "@/components/PageHeader";
import { useOrders } from "@/hooks/useDesk";
import { formatMoney, formatStamp, formatTouch, formatWeight } from "@/lib/format";

export function OrderDetailPage() {
  const { no } = useParams();
  const order = useOrders().find((o) => o.no === no);

  if (!order)
    return (
      <EmptyState
        title={`Order ${no} not found`}
        description="It may not exist, or your role cannot see it."
        action={<Link to="/orders" className="text-sm font-medium text-gold-700">Back to orders</Link>}
      />
    );

  const facts: [string, string][] = [
    ["Customer", order.name],
    ["Mobile", order.mobile || "—"],
    ["Order type", order.typeName],
    ["Metal", order.metal],
    ["Weight", formatWeight(order.grams)],
    ["Touch", formatTouch(order.touch)],
    ["Advance", formatMoney(order.advance)],
    ["Charges", formatMoney(order.charges)],
    ["Booked", formatStamp(order.at)],
    ["Promised", formatStamp(order.due)],
    ["Forecast", order.prediction ? formatStamp(order.prediction.eta) : "—"],
    ["Handled by", order.handler],
  ];

  return (
    <>
      <Link to="/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-800">
        <ArrowLeft className="size-4" /> Orders
      </Link>
      <PageHeader title={order.no} subtitle={order.typeName} actions={<StatusBadge order={order} />} />
      <PlaceholderNote page="Order detail" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Progress" subtitle={`Current stage: ${order.stage}${order.hold ? " · On hold: " + order.hold : ""}`} />
          <CardBody>
            <StageTracker order={order} />
          </CardBody>
          <CardBody className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-slate-100 text-sm sm:grid-cols-3">
            {facts.map(([k, v]) => (
              <div key={k}>
                <div className="text-xs text-slate-500">{k}</div>
                <div className="font-medium text-slate-800">{v}</div>
              </div>
            ))}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Design & job card" />
          <CardBody className="space-y-4">
            <img src={photoUrl(order.photo)} alt={`Design for ${order.no}`} className="aspect-square w-full rounded-lg bg-slate-100 object-cover" />
            <img src={qrUrl(order.no)} alt={`QR code for ${order.no}`} className="mx-auto size-40" />
          </CardBody>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader title="History" />
        <ul className="divide-y divide-slate-100">
          {[...order.history].reverse().map((h, i) => (
            <li key={i} className="flex flex-wrap gap-x-4 px-5 py-3 text-sm">
              <span className="w-40 shrink-0 text-slate-500">{formatStamp(h.at)}</span>
              <span className="font-medium capitalize">{h.action}</span>
              <span className="text-slate-600">{h.detail}</span>
              <span className="ml-auto text-slate-400">{h.actor}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
