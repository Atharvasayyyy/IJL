/**
 * Delivery forecast learned from finished orders, and the "estimate before booking" check.
 */
import { addWork, work } from "../../shared/time.ts";
import type { Settings } from "../settings/settings.schema.ts";
import { makeOrder, type Order } from "./order.create.ts";
import { plan } from "./order.plan.ts";
import { bookingInput } from "./order.schema.ts";

/**
 * For each remaining stage: take the 5 most similar delivered orders of the same type
 * (weight, touch, new/repeat, metal). With at least 3 of them, use their average time at
 * that stage; otherwise use the planned time. Sum it up from now → estimated finish (eta).
 */
export function forecast(o: Order, jobs: Order[], at: string) {
  let learned = 0,
    total = 0;
  const evidence: { stage: string; minutes: number; peers: number; remaining: number }[] = [];
  const samples: string[] = [];
  for (const [i, s] of o.steps.entries()) {
    if (i < o.index) continue;
    const peers = jobs
      .filter(
        (j) =>
          j.no !== o.no &&
          j.type === o.type &&
          j.delivered &&
          j.delivered <= at &&
          j.visits.some((v) => v.id === s.id && v.bench),
      )
      .map((j) => ({
        j,
        d:
          Math.abs(Math.log(j.grams / o.grams)) +
          Math.abs(j.touch - o.touch) / 10000 +
          (j.kind === o.kind ? 0 : 1) +
          (j.metal === o.metal ? 0 : 1),
      }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 5);
    let expected = s.mins;
    if (peers.length >= 3) {
      learned++;
      expected = Math.round(
        peers.reduce(
          (sum, { j }) => sum + j.visits.filter((v) => v.id === s.id).reduce((a, v) => a + (v.bench || 0), 0),
          0,
        ) / peers.length,
      );
      samples.push(...peers.map((x) => x.j.no));
    }
    const remaining = Math.max(
      0,
      expected - (i === o.index && !o.sent ? work(o.visits.at(-1)!.entered, at, o.calendar) : 0),
    );
    total += remaining;
    evidence.push({ stage: s.label, minutes: expected, peers: peers.length >= 3 ? peers.length : 0, remaining });
  }
  const eta = addWork(at, total, o.calendar);
  return { eta, learned, evidence, total, samples: [...new Set(samples)], risk: !o.delivered && eta > o.due };
}

/**
 * Estimate for a possible order before booking it. Uses only the work details,
 * never contact details or a design photo.
 */
export function assessBooking(settings: Settings, raw: unknown, jobs: Order[], at: string) {
  const details = bookingInput
    .pick({ type: true, kind: true, touch: true, weight: true, metal: true, due: true })
    .parse(raw);
  const route = plan(settings, details.type, at);
  const draft = makeOrder(
    settings,
    {
      ...details,
      weight: (details.weight / 1000).toFixed(3),
      touch: (details.touch / 100).toFixed(2),
      name: "Preview",
      mobile: "0000000000",
      owner: "Customer",
      customer: "preview",
      photo: "preview",
      reason: "Preview",
    },
    "preview",
    "preview",
    at,
  );
  const prediction = forecast(draft, jobs, at);
  return {
    ...prediction,
    target: draft.due,
    planEnd: route.steps.at(-1)!.planned,
    scheduled: route.due,
    at,
    // How many open orders are waiting at each stage of this route
    queue: route.steps.map((s) => ({
      label: s.label,
      count: jobs.filter((o) => !o.delivered && o.steps[o.index]?.id === s.id).length,
    })),
  };
}
