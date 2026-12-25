/**
 * Mock mode (VITE_DATA=mock): full orders for the Order Detail drawer, made from the sample
 * dashboard lists + job cards, and changed with a copy of the server's move rules
 * (backend/src/features/orders/order.move.ts change()). Live mode never uses this file.
 */
import type { MoveOrderInput, Order, Stamp, Visit } from "@/api";
import { orderStatus } from "@/lib/format";
import { currentStageName } from "@/lib/orders";
import { DELIVERED_ORDERS, ORDERS, type DashboardOrder } from "./dashboard";
import { getJobCard, orderTypeOf } from "./jobCards";
import { changed, KARIGARS } from "./masters";
import { MOCK_USER } from "./session";

const FULL = new Map<string, Order>();

/** Browser time as an IST-style stamp "YYYY-MM-DDTHH:mm". */
export function nowStamp(): Stamp {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const minutesBetween = (a: Stamp, b: Stamp) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 60_000));

function build(d: DashboardOrder, delivered?: { delivered: string; proof: string }): Order {
  const card = getJobCard(d.no);
  const type = orderTypeOf(card?.typeId ?? "gold");
  // The order keeps its own copy of the type's stages (by id), like the server does.
  const steps = type.route.map((s) => ({ id: s.id, label: s.label, mins: s.mins, planned: "" }));
  const index = delivered || d.stageId === "delivery" ? steps.length : Math.max(0, steps.findIndex((s) => s.id === d.stageId));
  const at = card?.placedAt ?? `${d.due}T10:00`;
  const due = `${d.due}T21:00`;
  const handler = card?.staff ?? MOCK_USER.name;
  const inTransit = d.status === "In Transit";
  const hold = d.status === "On Hold" ? "Waiting for design approval" : "";
  // Visits: one per stage reached; in transit, the last one is the stage it left.
  const reached = inTransit ? Math.max(1, index) : Math.min(index, steps.length) + 1;
  const left = inTransit ? reached : index;
  const visits: Visit[] = steps.slice(0, reached).map((s, i) => ({
    id: s.id,
    label: s.label,
    mins: s.mins,
    entered: i === 0 ? at : `${at.slice(0, 10)}T${String(11 + (i % 8)).padStart(2, "0")}:00`,
    by: handler,
    artisan: i < left ? KARIGARS[i % KARIGARS.length]!.name + " · " + KARIGARS[i % KARIGARS.length]!.id.slice(0, 6) : "",
    wait: i === 0 ? 0 : 45,
    ...(i < left ? { exit: `${at.slice(0, 10)}T${String(11 + ((i + 1) % 8)).padStart(2, "0")}:00`, bench: 480, outBy: handler } : {}),
  }));
  if (!inTransit && index === steps.length && !visits.some((v) => v.id === "delivery"))
    visits.push({ id: "delivery", label: "Delivery", mins: 0, entered: at, by: handler, artisan: "", wait: 30 });
  return {
    no: d.no,
    customer: "",
    name: d.customer,
    mobile: card?.mobile ?? "",
    type: type.id,
    typeName: type.label,
    grams: card?.weightMg ?? 0,
    touch: d.touch,
    owner: "Customer",
    kind: card?.kind ?? "New",
    photo: card?.photo ?? "",
    metal: card?.metal ?? "Yellow gold",
    advance: card?.advance ?? null,
    charges: card?.charges ?? null,
    item: "",
    itemName: d.item,
    notes: card?.notes ?? "",
    repeat: card?.repeat ?? "",
    reason: card?.reason ?? "",
    handler,
    legacy: "",
    steps,
    wholesale: !!type.wholesale,
    handoff: 120,
    at,
    original: due,
    due,
    scheduled: due,
    calendar: { open: 10, close: 21, off: [0], holidays: [] },
    index,
    sent: inTransit ? at : "",
    hold,
    delivered: delivered ? `${delivered.delivered}T18:00` : "",
    proof: delivered?.proof ?? "",
    rev: 1,
    visits,
    history: [{ at, actor: handler, action: "Booked", detail: type.label }],
    open: !delivered,
    stage: delivered ? "Delivered" : d.stage,
    elapsed: 0,
    limit: 0,
    late: d.status === "Overdue",
    stageLate: d.status === "Stage Late",
    waiting: inTransit,
    checks: [],
    prediction: null,
  };
}

/** Full order for the drawer (mock mode), or null. */
export function mockFullOrder(no: string): Order | null {
  const cached = FULL.get(no);
  if (cached) return cached;
  const open = ORDERS.find((o) => o.no === no);
  const done = open ? undefined : DELIVERED_ORDERS.find((o) => o.no === no);
  if (!open && !done) return null;
  const o = build((open ?? done)!, done);
  FULL.set(no, o);
  return o;
}

const stageOf = (o: Order) => (o.delivered ? "Delivered" : (o.steps[o.index]?.label ?? "Delivery"));

/** Weight checks like the server: each receipt paired with the issue before it. */
function weightChecks(o: Order) {
  const out: Order["checks"] = [];
  o.visits.forEach((v, i) => {
    const prev = o.visits[i - 1];
    if (i && prev?.gramsOut && v.gramsIn && prev.gramsOut !== v.gramsIn)
      out.push({ from: prev.label, to: v.label, out: prev.gramsOut, in: v.gramsIn, delta: v.gramsIn - prev.gramsOut, at: v.entered });
  });
  return out;
}

/** Grams string → mg. */
const mg = (w?: string) => (w ? Math.round(Number(w) * 1000) : 0);

/**
 * Mock orders.move: same checks and messages as the server, then the dashboard lists follow.
 * Throws on a stale rev like the server does.
 */
export function mockMove(input: MoveOrderInput) {
  const o = mockFullOrder(input.no);
  if (!o) throw Error(`Order ${input.no} not found`);
  if (input.rev !== o.rev) throw Error("Another operator updated this order. Refresh to review.");
  const { op, reason = "", to, due, weight } = input;
  const artisanId = input.artisan ?? "";
  const k = artisanId ? KARIGARS.find((x) => x.id === artisanId) : undefined;
  if (artisanId && !k) throw Error("Choose an active karigar");
  const artisan = k ? `${k.name} · ${k.id.slice(0, 6)}` : "";
  const at = nowStamp();
  const actor = MOCK_USER.name;
  const v = o.visits.at(-1)!;
  const guard = (c: unknown, m = "Refresh and check the current stage") => {
    if (!c) throw Error(m);
  };
  guard(!o.delivered);
  guard(!o.hold || ["resume", "note", "promise"].includes(op), "Resume this job first");
  let detail = reason;
  const close = () => {
    v.exit = at;
    v.outBy = actor;
    v.bench = minutesBetween(v.entered, at);
    if (weight) v.gramsOut = mg(weight);
    if (reason) v.reason = reason;
  };
  switch (op) {
    case "note":
      guard(reason, "Add a note");
      break;
    case "hold":
      guard(reason, "Add a block reason");
      o.hold = reason;
      break;
    case "resume":
      guard(o.hold);
      detail = o.hold;
      o.hold = "";
      break;
    case "promise":
      guard(reason && due && due >= at, "Enter a future promise and a reason");
      detail = o.due + " → " + due + " · " + reason;
      o.due = due!;
      break;
    case "assign":
      guard(!o.sent && artisan);
      v.artisan = artisan;
      detail = artisan;
      break;
    case "issue":
    case "rework":
      guard(!o.sent);
      if (op === "rework")
        guard(reason && to !== undefined && to <= o.index && to < o.steps.length, "Select a previous process and give the reason");
      else guard(o.index < o.steps.length);
      close();
      o.index = op === "issue" ? o.index + 1 : to!;
      o.sent = at;
      detail = v.label + " → " + stageOf(o) + (reason ? " · " + reason : "");
      break;
    case "receive": {
      guard(o.sent);
      const s = o.steps[o.index];
      o.visits.push({
        id: s?.id ?? "delivery",
        label: stageOf(o),
        mins: s?.mins ?? 0,
        entered: at,
        by: actor,
        artisan,
        wait: minutesBetween(o.sent, at),
        receivedFrom: o.sent,
        ...(weight ? { gramsIn: mg(weight) } : {}),
      });
      o.sent = "";
      detail = [stageOf(o), artisan, reason].filter(Boolean).join(" · ");
      break;
    }
    case "deliver":
      guard(!o.sent && o.index === o.steps.length && reason, "Receive at delivery and record collection proof");
      close();
      o.delivered = at;
      o.proof = reason;
      break;
  }
  o.history.push({ at, action: op, actor, detail });
  o.rev++;
  // Calculated fields
  o.open = !o.delivered;
  o.stage = stageOf(o);
  o.waiting = !!o.sent;
  o.late = !o.delivered && o.due < at;
  if (["issue", "receive", "rework"].includes(op)) o.stageLate = false;
  o.checks = weightChecks(o);
  syncLists(o);
}

/** Keep the Dashboard / Orders / Reports sample lists in step with the full order. */
function syncLists(o: Order) {
  const i = ORDERS.findIndex((x) => x.no === o.no);
  if (i < 0) return changed();
  const d = ORDERS[i]!;
  if (o.delivered) {
    ORDERS.splice(i, 1);
    DELIVERED_ORDERS.unshift({ ...d, stage: "Delivery", status: "Delivered", delivered: o.delivered.slice(0, 10), proof: o.proof });
  } else {
    d.stage = currentStageName(o);
    d.stageId = o.steps[o.index]?.id ?? "delivery";
    d.due = o.due.slice(0, 10);
    d.status = orderStatus(o);
    if (!o.stageLate) d.overMins = 0;
  }
  changed();
}
