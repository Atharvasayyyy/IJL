import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, CircleCheck, ImageOff, Printer, TriangleAlert, Truck } from "lucide-react";
import { photoUrl, type MoveOp, type Order } from "@/api";
import { useSession } from "@/auth/useSession";
import { OrderQr } from "@/components/QrCode";
import { Drawer, StageTracker, StatusBadge } from "@/components/ui";
import { fullOrder } from "@/data/moves";
import { useOrderLink } from "@/hooks/useOrderLink";
import { cn } from "@/lib/cn";
import { artisanName, formatDuration, formatMoney, formatStamp, formatTouch, formatWeight } from "@/lib/format";
import { orderActions } from "@/lib/orders";
import { useMastersVersion } from "@/mocks/masters";
import { OrderActionDialog } from "./OrderActionDialog";
import { MorePhotos } from "./DesignPhoto";

type Tab = "details" | "visits" | "history" | "prediction";

const photoSrc = (o: Order) => (!o.photo ? null : /^(data:|blob:|https?:|\/)/.test(o.photo) ? o.photo : photoUrl(o.photo));

const HISTORY_LABEL: Record<string, string> = {
  issue: "Issued",
  receive: "Received",
  hold: "Put on hold",
  resume: "Resumed",
  deliver: "Delivered",
  rework: "Rework",
  assign: "Karigar assigned",
  promise: "Promise changed",
  note: "Note",
};

/**
 * Order Detail drawer: opens over any page with `?order=JW24001` (mounted once in AppLayout).
 * Header, stage tracker, Details / Stage Visits / History / Prediction tabs, and the action
 * buttons the user's role and the order's state allow (lib/orders.ts orderActions()).
 */
export function OrderDrawer() {
  useMastersVersion(); // re-read after /desk reloads or a mock change
  const { no, open, close } = useOrderLink();
  const { role, can } = useSession();
  const [tab, setTab] = useState<Tab>("details");
  const [op, setOp] = useState<MoveOp | null>(null);
  const order = no ? fullOrder(no) : null;

  if (!no) return null;
  if (!order)
    return (
      <Drawer open onClose={close} title={<span className="font-mono">{no}</span>}>
        <p className="text-body-md text-on-surface-variant">Order {no} was not found, or your role cannot see it.</p>
      </Drawer>
    );

  const actions = orderActions(order, role);
  const shownTab = tab === "prediction" && !order.prediction ? "details" : tab;
  const tabs: [Tab, string][] = [
    ["details", "Details"],
    ["visits", "Stage Visits"],
    ["history", "History"],
    ...(order.prediction ? ([["prediction", "Prediction"]] as [Tab, string][]) : []),
  ];
  const img = photoSrc(order);
  const from = order.visits.at(-1)?.label;

  return (
    <>
      <Drawer
        open
        onClose={close}
        width="max-w-2xl"
        title={
          <span className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-mono">{order.no}</span>
            <StatusBadge order={order} />
          </span>
        }
        footer={
          <Link
            to={`/orders/${order.no}/job-card`}
            className="inline-flex h-10 items-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface px-gutter-md text-label-md text-on-surface hover:bg-surface-container-low"
          >
            <Printer className="size-4" aria-hidden /> Print Job Card
          </Link>
        }
      >
        <div className="flex flex-col gap-gutter-lg">
          {/* Header */}
          <section className="flex gap-gutter-md">
            {img ? (
              <img src={img} alt={`Design photo for ${order.no}`} className="size-24 shrink-0 rounded-xl border border-outline-variant object-cover" />
            ) : (
              <div className="flex size-24 shrink-0 items-center justify-center rounded-xl border border-dashed border-outline bg-surface-container-low text-outline" title="No design photo">
                <ImageOff className="size-7" aria-label="No design photo" />
              </div>
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
              <span className="text-title-lg text-on-surface">{order.name}</span>
              <span className="text-body-md text-on-surface-variant">
                {order.typeName} · {order.kind}
              </span>
              <div className="flex flex-wrap gap-gutter-xs">
                {order.hold && (
                  <span className="rounded-full bg-warning-container px-gutter-sm py-gutter-xs text-label-sm text-on-warning-container">On hold: {order.hold}</span>
                )}
                {order.stageLate && !order.hold && (
                  <span className="rounded-full bg-error-container px-gutter-sm py-gutter-xs text-label-sm text-on-error-container">Stage late</span>
                )}
                {order.prediction?.risk && <span className="rounded-full bg-warning-container px-gutter-sm py-gutter-xs text-label-sm text-on-warning-container">At risk</span>}
              </div>
              <div className="text-body-md text-on-surface">
                Promised: <span className="font-semibold tabular-nums">{formatStamp(order.due)}</span>
                {order.original && order.original !== order.due && (
                  <span className="block text-label-sm text-on-surface-variant">Original: {formatStamp(order.original)}</span>
                )}
              </div>
            </div>
            <OrderQr no={order.no} className="size-24 shrink-0 rounded-lg border border-outline-variant" />
          </section>
          {/* Extra design photos (2nd to 6th); tap one for full screen. */}
          <MorePhotos photos={(order.photos ?? []).map((id) => (/^(data:|blob:|https?:|\/)/.test(id) ? id : photoUrl(id)))} orderNo={order.no} />

          {/* Stage tracker */}
          <section className="rounded-xl border border-outline-variant p-gutter-md">
            <StageTracker order={order} />
            {order.delivered ? (
              <p className="mt-gutter-sm flex items-center justify-center gap-gutter-xs text-label-md text-success-text">
                <CircleCheck className="size-4" aria-hidden /> Delivered {formatStamp(order.delivered)}
                {order.proof && ` · ${order.proof}`}
              </p>
            ) : (
              order.sent && (
                <p className="mt-gutter-sm flex items-center justify-center gap-gutter-xs text-label-md text-on-surface">
                  <Truck className="size-4 text-accent" aria-hidden /> In Transit: {from}
                  <ArrowRight className="size-4" aria-hidden /> {order.stage}
                  <span className="text-on-surface-variant"> · issued {formatStamp(order.sent)}</span>
                </p>
              )
            )}
          </section>

          {/* Actions */}
          {actions.length > 0 && (
            <section aria-label="Order actions" className="flex flex-wrap gap-gutter-sm">
              {actions.map((a) => (
                <button
                  key={a.op}
                  type="button"
                  onClick={() => setOp(a.op)}
                  className={cn(
                    "h-10 rounded-lg px-gutter-md text-label-md shadow-sm hover:opacity-95",
                    a.primary ? "bg-accent text-on-accent" : "border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low",
                  )}
                >
                  {a.label}
                </button>
              ))}
            </section>
          )}
          {!order.delivered && actions.length === 0 && (
            <p className="text-label-md text-on-surface-variant">Your role can view this order but not change it.</p>
          )}

          {/* Tabs */}
          <div role="tablist" className="flex gap-gutter-xs border-b border-outline-variant">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={shownTab === id}
                onClick={() => setTab(id)}
                className={cn(
                  "-mb-px border-b-2 px-gutter-md py-gutter-sm text-label-md",
                  shownTab === id ? "border-accent text-on-surface" : "border-transparent text-on-surface-variant hover:text-on-surface",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div role="tabpanel">
            {shownTab === "details" && <Details order={order} showMoney={can("viewCustomer")} onOpen={open} />}
            {shownTab === "visits" && <Visits order={order} />}
            {shownTab === "history" && <History order={order} />}
            {shownTab === "prediction" && order.prediction && <PredictionTab order={order} />}
          </div>
        </div>
      </Drawer>

      <OrderActionDialog order={op ? order : null} op={op} onClose={() => setOp(null)} />
    </>
  );
}

function Details({ order, showMoney, onOpen }: { order: Order; showMoney: boolean; onOpen: (no: string) => void }) {
  const rows: [string, React.ReactNode][] = [
    ["Purity", formatTouch(order.touch)],
    ["Approx. weight", formatWeight(order.grams)],
    ["Metal owner", order.owner],
    ["Metal colour", order.metal],
    ...(showMoney
      ? ([
          ["Advance", formatMoney(order.advance)],
          ["Charges", formatMoney(order.charges)],
        ] as [string, string][])
      : []),
    ["Item", order.itemName || "—"],
    ["New / Repeat", order.kind],
    ...(order.kind === "Repeat"
      ? ([
          [
            "Linked order",
            order.repeat ? (
              <button type="button" onClick={() => onOpen(order.repeat)} className="font-mono text-primary underline-offset-2 hover:underline">
                {order.repeat}
              </button>
            ) : (
              "—"
            ),
          ],
          ["Repeat reason", order.reason || "—"],
        ] as [string, React.ReactNode][])
      : []),
    ["Handled by", order.handler || "—"],
    ["Booked", formatStamp(order.at)],
  ];
  return (
    <div className="flex flex-col gap-gutter-md">
      <dl className="grid grid-cols-2 gap-x-gutter-lg gap-y-gutter-md sm:grid-cols-3">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-label-sm text-on-surface-variant">{k}</dt>
            <dd className="text-body-md font-medium text-on-surface">{v}</dd>
          </div>
        ))}
      </dl>
      <div>
        <div className="text-label-sm text-on-surface-variant">Notes</div>
        <p className="text-body-md whitespace-pre-wrap text-on-surface">{order.notes || "—"}</p>
      </div>
    </div>
  );
}

function Visits({ order }: { order: Order }) {
  if (!order.visits.length) return <p className="text-body-md text-on-surface-variant">No stage visits yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="stack w-full min-w-[640px] text-left text-label-md">
        <thead>
          <tr className="border-b border-outline-variant text-label-sm text-on-surface-variant">
            {["Stage", "Karigar", "Entered", "Exited", "At bench", "Transfer wait", "In (g)", "Out (g)"].map((h) => (
              <th key={h} className="px-gutter-xs py-gutter-sm font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {order.visits.map((v, i) => {
            const check = order.checks.find((c) => c.to === v.label && c.at === v.entered);
            return (
              <tr key={i} className="border-b border-outline-variant/60 align-top">
                <td className="px-gutter-xs py-gutter-sm font-medium text-on-surface">
                  {v.label}
                  {check && (
                    <span className="mt-gutter-xs flex items-center gap-1 text-label-sm text-error-text" title={`${check.from} → ${check.to}`}>
                      <TriangleAlert className="size-3.5" aria-hidden /> Weight mismatch {check.delta > 0 ? "+" : "−"}
                      {formatWeight(Math.abs(check.delta))}
                    </span>
                  )}
                </td>
                <td className="px-gutter-xs py-gutter-sm">{artisanName(v.artisan) || "—"}</td>
                <td className="px-gutter-xs py-gutter-sm tabular-nums">{formatStamp(v.entered)}</td>
                <td className="px-gutter-xs py-gutter-sm tabular-nums">{v.exit ? formatStamp(v.exit) : "—"}</td>
                <td className="px-gutter-xs py-gutter-sm tabular-nums">{v.bench != null ? formatDuration(v.bench, order.calendar) : "—"}</td>
                <td className="px-gutter-xs py-gutter-sm tabular-nums">{i ? formatDuration(v.wait, order.calendar) : "—"}</td>
                <td className="px-gutter-xs py-gutter-sm tabular-nums">{v.gramsIn ? formatWeight(v.gramsIn, false) : "—"}</td>
                <td className="px-gutter-xs py-gutter-sm tabular-nums">{v.gramsOut ? formatWeight(v.gramsOut, false) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function History({ order }: { order: Order }) {
  return (
    <ol className="flex flex-col">
      {[...order.history].reverse().map((h, i) => (
        <li key={i} className="flex gap-gutter-md border-l-2 border-outline-variant pb-gutter-md pl-gutter-md">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-gutter-sm">
              <span className="text-label-md text-on-surface">{HISTORY_LABEL[h.action] ?? h.action}</span>
              <span className="text-label-sm text-on-surface-variant tabular-nums">{formatStamp(h.at)}</span>
            </div>
            {h.detail && <p className="text-label-md break-words text-on-surface-variant">{h.detail}</p>}
            <p className="text-label-sm text-on-surface-variant">by {h.actor}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function PredictionTab({ order }: { order: Order }) {
  const p = order.prediction!;
  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="grid grid-cols-2 gap-gutter-md">
        <div className="rounded-lg bg-surface-container-low p-gutter-md">
          <div className="text-label-sm text-on-surface-variant">Expected finish</div>
          <div className="text-title-md text-on-surface tabular-nums">{formatStamp(p.eta)}</div>
        </div>
        <div className={cn("rounded-lg p-gutter-md", p.risk ? "bg-error-container text-on-error-container" : "bg-success-container text-on-success-container")}>
          <div className="text-label-sm">Risk</div>
          <div className="text-title-md">{p.risk ? "After the promise date" : "On track"}</div>
        </div>
      </div>
      <p className="text-label-md text-on-surface-variant">
        {formatDuration(p.total, order.calendar)} of work left. {p.learned} of {p.evidence.length} steps estimated from past jobs
        {p.samples.length ? ` (${p.samples.slice(0, 5).join(", ")})` : ""}.
      </p>
      <ul className="flex flex-col divide-y divide-outline-variant/60 text-label-md">
        {p.evidence.map((e) => (
          <li key={e.stage} className="flex justify-between py-gutter-xs">
            <span>{e.stage}</span>
            <span className="text-on-surface-variant tabular-nums">
              {formatDuration(e.remaining, order.calendar)} left · {e.peers ? `${e.peers} similar jobs` : "scheduled time"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
