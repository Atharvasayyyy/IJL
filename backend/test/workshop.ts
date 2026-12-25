import test from "node:test";
import assert from "node:assert/strict";
import { addWork, work } from "../src/shared/time.ts";
import { defaultCalendar as calendar, initialSettings as initial } from "../src/features/settings/settings.defaults.ts";
import { makeOrder } from "../src/features/orders/order.create.ts";
import { change } from "../src/features/orders/order.move.ts";
import { stats } from "../src/features/orders/order.stats.ts";
import { forecast } from "../src/features/orders/order.forecast.ts";
const noon = "2026-12-14T12:00",
  settings = initial(),
  type = settings.types[0]!;
const entry = {
  customer: "c",
  name: "Demo",
  mobile: "0000000000",
  type: type.id,
  weight: "13.401",
  touch: "83.50",
  owner: "Customer",
  kind: "New",
  photo: "asset",
  metal: "Yellow gold",
};
const make = () => makeOrder(settings, entry, "J100", "desk", noon);
test("closed days, overnight and working minutes", () => {
  const c = { ...calendar, holidays: ["2026-12-14"] };
  assert.equal(addWork("2026-12-12T20:00", 120, c), "2026-12-15T11:00");
  assert.equal(work("2026-12-12T20:00", "2026-12-15T11:00", c), 120);
});
test("five routes, separate lead times and snapshots", () => {
  assert.deepEqual(
    settings.types.map((t) => t.route.length),
    [4, 5, 5, 5, 5],
  );
  const o = make();
  assert.equal(o.grams, 13401);
  assert.equal(o.touch, 8350);
  assert.equal(o.steps.map((x) => x.label).join("/"), "CAD/CAM/Wax/Casting");
  assert.equal(work(noon, o.due, o.calendar), 3960);
  const clone = structuredClone(settings);
  clone.types[0]!.target = 110;
  assert.equal(
    makeOrder(clone, entry, "J1", "desk", noon).due,
    "2026-12-14T13:50",
  );
  assert.equal(o.steps[0]!.mins, 1320);
});
test("required fields and wholesale-only item", () => {
  for (const x of [
    { photo: "" },
    { touch: "100.1" },
    { touch: "0" },
    { weight: "9.0001" },
    { weight: "0" },
    { owner: "" },
    { kind: "" },
    { item: "i1" },
    { mobile: "n/a" },
    { type: "bad" },
  ])
    assert.throws(() =>
      makeOrder(settings, { ...entry, ...x }, "J2", "desk", noon),
    );
});
test("separate handover from bench time and preserve promise on rework", () => {
  const o = make();
  change(o, { op: "issue" }, "A", "2026-12-14T13:00");
  assert.throws(() => change(o, { op: "issue" }, "A", "2026-12-14T13:30"));
  change(o, { op: "receive" }, "B", "2026-12-14T14:00");
  change(o, { op: "hold", reason: "Approval" }, "B", "2026-12-14T14:01");
  assert.throws(() => change(o, { op: "issue" }, "B", "2026-12-14T14:02"));
  change(o, { op: "resume" }, "B", "2026-12-14T14:03");
  change(o, { op: "rework", to: 0, reason: "Fault" }, "B", "2026-12-14T14:04");
  assert.equal(o.visits[0]!.bench, 60);
  assert.equal(o.visits[1]!.wait, 60);
  assert.equal(o.index, 0);
  assert.equal(o.original, o.due);
});
test("proof required after final transition and no duplicate completion", () => {
  const o = make();
  for (const step of o.steps) {
    change(o, { op: "issue" }, "a", noon);
    change(o, { op: "receive" }, "b", noon);
  }
  assert.throws(() => change(o, { op: "deliver" }, "a", noon));
  change(o, { op: "deliver", reason: "Signed" }, "a", noon);
  assert.equal(stats(o, noon).open, false);
  assert.throws(() =>
    change(o, { op: "deliver", reason: "Signed" }, "a", noon),
  );
});
test("honest cold start", () =>
  assert.equal(forecast(make(), [], noon).learned, 0));

import { assessBooking } from "../src/features/orders/order.forecast.ts";
import { discrepancies } from "../src/features/orders/order.stats.ts";
import { settingsSchema as preferences } from "../src/features/settings/settings.schema.ts";
test("a promise comparison uses comparable finished jobs and never changes a deadline", () => {
  const { photo, name, mobile, customer, owner, ...data } = entry;
  const draft = { ...data, metal: "Yellow gold", due: "2026-12-14T13:00" };
  const jobs = ["a", "b", "c"].map((n) => {
    const o = makeOrder(settings, entry, n, "test", "2026-12-14T10:00");
    let t = 0;
    for (const s of o.steps) {
      const at = addWork(o.at, (t += 15), calendar);
      change(o, { op: "issue" }, "test", at);
      change(o, { op: "receive" }, "test", at);
    }
    change(
      o,
      { op: "deliver", reason: "Collected" },
      "test",
      "2026-12-14T11:00",
    );
    return o;
  });
  assert.equal(assessBooking(settings, draft, jobs.slice(1), noon).learned, 0);
  const p = assessBooking(settings, draft, jobs, noon);
  assert.equal(p.total, 60);
  assert.equal(p.eta, draft.due);
  assert.equal(p.evidence.length, 4);
  assert.equal(p.risk, false);
  assert.equal(p.learned, 4);
  assert.equal(
    assessBooking(settings, { ...draft, due: "2026-12-14T12:30" }, jobs, noon)
      .risk,
    true,
  );
  assert.ok(jobs.every((o) => o.due === o.original));
});
test("only paired transfer weights trigger a review and no implied reading is invented", () => {
  const o = make();
  change(o, { op: "issue", weight: "1.021" }, "A", noon);
  change(o, { op: "receive", weight: "1.001" }, "B", noon);
  change(o, { op: "issue" }, "B", noon);
  change(o, { op: "receive", weight: "2" }, "C", noon);
  assert.deepEqual(discrepancies(o), [
    { from: "CAD", to: "CAM", out: 1021, in: 1001, delta: -20, at: noon },
  ]);
});
test("Delivery remains distinct from custom production processes", () => {
  const s = initial();
  s.processes[0]!.label = "Delivery";
  assert.throws(() => preferences.parse(s));
});

test("custom job type, process order, durations, thresholds and archived types", () => {
  const s = initial();
  s.processes.push({ id: "custom", label: "Polish", mins: 95 });
  s.types.push({
    id: "express",
    label: "Express",
    wholesale: true,
    target: 180,
    route: [
      { id: "p3", mins: 60 },
      { id: "custom", mins: 0 },
    ],
  });
  s.handoff = 15;
  s.reports.push({
    id: "express_report",
    label: "Express at polish",
    metric: "pending",
    measure: "Grams",
    type: "express",
    stage: "custom",
    placement: "Card",
  });
  const active = preferences.parse(s);
  const o = makeOrder(
    active,
    { ...entry, type: "express", item: "ring" },
    "x",
    "me",
    noon,
  );
  assert.deepEqual(
    o.steps.map((x) => x.label),
    ["Casting", "Polish"],
  );
  assert.equal(o.steps[1]!.planned, "2026-12-14T14:35");
  assert.equal(o.due, "2026-12-14T15:00");
  change(o, { op: "issue" }, "test", noon);
  s.handoff = 60;
  assert.ok(stats(o, "2026-12-14T12:16").stageLate);
  s.types.at(-1)!.active = false;
  assert.throws(() =>
    makeOrder(s, { ...entry, type: "express" }, "z", "me", noon),
  );
  assert.equal(stats(o, noon).stage, "Polish");
  s.reports.at(-1)!.stage = "missing";
  assert.throws(() => preferences.parse(s));
});
test("prior settings get the requested dashboard and no arbitrary report rules are accepted", () => {
  const { reports, horizon, handoff, ...old } = initial();
  const s = preferences.parse(old);
  assert.deepEqual(
    s.reports.map((r) => r.id),
    ["open", "late", "soon", "new", "retail", "wholesale", "silver"],
  );
  assert.equal(s.horizon, 2);
  assert.throws(() =>
    preferences.parse({ ...s, reports: [{ ...reports[0], metric: "bad" }] }),
  );
  assert.throws(() =>
    preferences.parse({
      ...s,
      types: s.types.map((t) => ({ ...t, active: false })),
    }),
  );
});
