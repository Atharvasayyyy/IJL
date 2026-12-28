// Part 6 — Full production flow of a Gold Ready Retail order through every stage (browser),
// checked against the server after each step. Then a shorter Gold Casting run (API).
import { check, rec, screenshot, step } from "../lib.mjs";
import { apiAs, drawerActions, loginAs, openDrawer, runDrawerAction } from "./ui.mjs";

export async function run(ctx) {
  const no = ctx.orders.byType.retail;
  const ws = await loginAs(ctx, "Workshop");
  const workshopApi = await apiAs(ctx, "Workshop");
  const counter = await loginAs(ctx, "Counter");
  const counterApi = await apiAs(ctx, "Counter");
  const get = () => ctx.adminApi.order(no);

  let o = await get();
  const route = o.steps.map((s) => s.label);
  rec("route of the test order", "CAD → CAM → Wax → Casting → Factory → Delivery", route.join(" → ") + " → Delivery", route.join(",") === "CAD,CAM,Wax,Casting,Factory");

  for (let i = 0; i < route.length; i++) {
    const from = route[i],
      to = route[i + 1] ?? "Delivery";
    // Issue (with a weight reading; the first hand-off gets a different reading on receive).
    await step(`issue ${from} → ${to}`, "in transit", async () => {
      await openDrawer(ws, ctx, no);
      const r = await runDrawerAction(ws, /^Issue to/, { weight: i === 0 ? "12.345" : "12.300" });
      o = await get();
      const visits = o.visits.length;
      check(`issue ${from} → ${to}: server`, `stage ${to}, in transit, history “issue”`, `stage ${o.stage}, waiting ${o.waiting}, last “${o.history.at(-1).action}: ${o.history.at(-1).detail}” · toast “${r.toast}”`, o.stage === to && o.waiting && o.history.at(-1).action === "issue");
      await openDrawer(ws, ctx, no);
      const drawer = await ws.locator("aside[role=dialog]").first().innerText();
      const transit = drawer.includes(`In Transit: ${from}`) && drawer.includes(to);
      check(`issue ${from} → ${to}: drawer shows In Transit`, `“In Transit: ${from} → ${to}”`, transit ? "shown" : "not shown", transit, transit ? "" : await screenshot(ws, `p6-transit-${i}`));
      if (to !== "Delivery") {
        // Workshop queue of the next department lists it under "To Receive".
        const stageId = o.steps[o.index].id;
        await ws.goto(ctx.F + "/dashboard");
        await ws.selectOption("#my-department", stageId);
        const tab = ws.getByRole("tab", { name: /To Receive/ });
        const count = Number((await tab.innerText()).match(/\d+/)?.[0] ?? -1);
        await tab.click();
        const listed = await ws.getByRole("button", { name: "Open order " + no }).count();
        check(`issue ${from} → ${to}: ${to} queue “To Receive”`, "order listed", `${listed ? "listed" : "not listed"}, tab count ${count}`, listed > 0);
      }
    }, ws);
    // Receive at the next stage.
    await step(`receive at ${to}`, "at bench", async () => {
      // Workshop receives at a stage (with karigar); the Counter receives at Delivery.
      const who = to === "Delivery" ? counter : ws;
      await openDrawer(who, ctx, no);
      const r = await runDrawerAction(who, /^Receive at/, to === "Delivery" ? { weight: "12.300" } : { weight: "12.300", karigar: i % 2 ? "TEST-Karigar 2" : "TEST-Karigar 1" });
      o = await get();
      const v = o.visits.at(-1);
      const h = o.history.at(-1);
      const actor = to === "Delivery" ? "TEST-Counter" : "TEST-Workshop";
      check(`receive at ${to}: history entry`, `receive by ${actor}, with time`, `${h.action} by ${h.actor} at ${h.at} · “${h.detail}”`, h.action === "receive" && h.actor === actor && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(h.at));
      const prev = o.visits.at(-2);
      check(`receive at ${to}: visit record`, "times, karigar (stages), weights in/out", `${prev.label}: ${prev.entered} → ${prev.exit}, out ${prev.gramsOut ?? "-"} mg · ${v.label}: in ${v.gramsIn ?? "-"} mg at ${v.entered}, karigar “${v.artisan}”`, prev.exit && prev.gramsOut && v.gramsIn === 12300 && (to === "Delivery" || /TEST-Karigar/.test(v.artisan)));
      if (to !== "Delivery") {
        const tracker = await who.locator("aside[role=dialog] ol").first().innerText().catch(() => "");
        check(`receive at ${to}: stage tracker`, `${to} is the current step`, tracker.replace(/\s+/g, " ").slice(0, 120), tracker.includes(to));
      }
      check(`receive at ${to}: server`, `stage ${to}, not in transit, new visit “${to}”`, `stage ${o.stage}, waiting ${o.waiting}, visits ${o.visits.length} (last “${v.label}”, in ${v.gramsIn ?? "-"} mg) · toast “${r.toast}”`, o.stage === to && !o.waiting && v.label === to);
      await who.locator('[role=tab]', { hasText: "Stage Visits" }).click().catch(() => {});
      const visitsText = await who.locator("aside[role=dialog] [role=tabpanel]").innerText().catch(() => "");
      if (to !== "Delivery") {
        await ws.goto(ctx.F + "/dashboard");
        await ws.selectOption("#my-department", o.steps[o.index].id);
        await ws.getByRole("tab", { name: /At Bench/ }).click();
        const atBench = await ws.getByRole("button", { name: "Open order " + no }).count();
        check(`receive at ${to}: ${to} queue “At Bench”`, "order listed", atBench ? "listed" : "not listed", atBench > 0);
      }
      check(`receive at ${to}: Stage Visits tab shows it`, `Stage Visits lists ${to}`, visitsText.includes(to) ? "listed" : "missing", visitsText.includes(to));
      if (i === 0) {
        const mismatch = o.checks?.[0];
        check("weight mismatch is flagged (server)", "CAD → CAM, 12.345 g out, 12.300 g in, −45 mg", mismatch ? `${mismatch.from} → ${mismatch.to}, ${mismatch.out} → ${mismatch.in}, ${mismatch.delta} mg` : "no check", mismatch && mismatch.delta === -45);
        check("weight mismatch is flagged (UI)", "“Weight mismatch” in Stage Visits", /Weight mismatch/.test(visitsText) ? "shown" : "not shown", /Weight mismatch/.test(visitsText), /Weight mismatch/.test(visitsText) ? "" : await screenshot(who, "p6-mismatch"));
      }
    }, ws);
  }

  // Ready to Collect on the counter.
  await step("ready to collect", "Counter tab lists it", async () => {
    await counter.goto(ctx.F + "/dashboard");
    await counter.getByRole("tab", { name: /Ready to Collect/ }).click();
    const listed = await counter.getByText(no).count();
    check("Ready to Collect (Counter desk)", "order listed", listed ? "listed" : "not listed", listed > 0, listed ? "" : await screenshot(counter, "p6-ready"));
    const wsDeliver = await (async () => {
      await openDrawer(ws, ctx, no);
      return drawerActions(ws);
    })();
    check("Workshop cannot mark delivered (UI)", "no “Mark delivered” button", wsDeliver.join(", ") || "(none)", !wsDeliver.includes("Mark delivered"));
    const r = await workshopApi.act("orders.move", { no, rev: (await get()).rev, op: "deliver", reason: "TEST- proof" });
    check("Workshop cannot mark delivered (API)", "400", r.status + " " + r.data.error, r.status === 400);
  }, counter);

  // Deliver with proof (empty proof blocked first).
  await step("deliver", "delivered with proof", async () => {
    await openDrawer(counter, ctx, no);
    const empty = await runDrawerAction(counter, "Mark delivered", { reason: "" });
    check("deliver without proof is blocked (UI)", "“Enter the collection proof…”", empty.errors.join(" | ") || "(no message)", /collection proof/i.test(empty.errors.join(" ")));
    await openDrawer(counter, ctx, no);
    const r = await runDrawerAction(counter, "Mark delivered", { reason: "TEST- collected, slip 1042" });
    o = await get();
    check("delivered with proof (server)", "delivered, proof saved, stage Delivered", `stage ${o.stage}, delivered ${o.delivered}, proof “${o.proof}” · toast “${r.toast}”`, o.stage === "Delivered" && o.delivered && o.proof === "TEST- collected, slip 1042");
  }, counter);

  // Nothing more possible.
  await step("after delivery", "no actions (UI + API)", async () => {
    await openDrawer(counter, ctx, no);
    const acts = await drawerActions(counter);
    check("delivered order: no action buttons (UI)", "none", acts.join(", ") || "none", !acts.length);
    const rev = (await get()).rev;
    const out = [];
    for (const op of ["issue", "receive", "hold", "note", "promise", "rework", "deliver", "assign"]) {
      const r = await counterApi.act("orders.move", { no, rev, op, reason: "TEST- after delivery", due: "2030-01-01T12:00", to: 0, artisan: ctx.ids.karigar1 });
      out.push(`${op} ${r.status}`);
    }
    check("delivered order: every operation refused (API)", "all 400", out.join(", "), out.every((x) => x.endsWith("400")));
  });

  // Shorter Gold Casting run: Casting → Delivery.
  await step("gold casting run", "Casting → Delivery", async () => {
    const g = ctx.orders.byType.gold;
    let x = await ctx.adminApi.order(g);
    const seen = [x.stage];
    while (x.index < x.steps.length) {
      await ctx.adminApi.act("orders.move", { no: g, rev: x.rev, op: "issue" });
      x = await ctx.adminApi.order(g);
      await ctx.adminApi.act("orders.move", { no: g, rev: x.rev, op: "receive" });
      x = await ctx.adminApi.order(g);
      seen.push(x.stage);
    }
    check("Gold Casting run goes Casting → Delivery (no Factory)", "CAD → CAM → Wax → Casting → Delivery", seen.join(" → "), seen.join(",") === "CAD,CAM,Wax,Casting,Delivery");
    ctx.orders.goldAtDelivery = g;
  });

  rec("console errors during Part 6", "none", [...ws.errors, ...counter.errors].slice(0, 3).join(" | ") || "none", ![...ws.errors, ...counter.errors].length);
  await ws.context().close();
  await counter.context().close();
}
