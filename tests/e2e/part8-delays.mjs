// Part 8 — Delays: 24-hour calendar, 1-minute transfer limit, TEST-FAST type (2 × 1 minute).
// Settings are backed up first (Part 2) and restored at the end of this part.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, check, notTested, nowIst, rec, screenshot, sleep, step } from "../lib.mjs";
import { backupSettings } from "./part2-masters-settings.mjs";
import { loginAs, openDrawer, saveSettingsUI, testPng } from "./ui.mjs";

export async function run(ctx) {
  await backupSettings(ctx);
  const hour = Number(nowIst().slice(11, 13));
  if (hour >= 22) {
    notTested("delay tests", "stage late / slow transfer / overdue", `Skipped: IST time ${nowIst()} is too close to 23:00, when the test calendar closes.`);
    return;
  }
  const admin = await loginAs(ctx, "Admin");
  const deskCalls = [];
  try {
    await step("settings for delays (UI)", "calendar 0–23 every day, transfer 1 min", async () => {
      await admin.goto(ctx.F + "/settings");
      await admin.selectOption("#open", "0");
      await admin.selectOption("#close", "23");
      for (const b of await admin.locator('fieldset button[aria-pressed="true"]').all()) await b.click();
      const d0 = await ctx.adminApi.desk();
      for (const h of d0.settings.calendar.holidays) await admin.getByRole("button", { name: new RegExp("^Remove holiday") }).first().click();
      await admin.fill("#handoff", "1");
      const t = await saveSettingsUI(admin);
      const s = (await ctx.adminApi.desk()).settings;
      check("delay settings saved (UI)", "open 0, close 23, no days off, no holidays, handoff 1", `open ${s.calendar.open}, close ${s.calendar.close}, off [${s.calendar.off}], holidays ${s.calendar.holidays.length}, handoff ${s.handoff} · ${t}`, s.calendar.open === 0 && s.calendar.close === 23 && !s.calendar.off.length && !s.calendar.holidays.length && s.handoff === 1);
      // TEST-FAST type: 2 stages of 1 minute (API: the duration editor works in days/hours).
      const d = await ctx.adminApi.desk();
      const next = structuredClone(d.settings);
      next.types.push({ id: "test-fast", label: "TEST-FAST", target: 0, route: [{ id: "p0", mins: 1 }, { id: "p1", mins: 1 }] });
      const r = await ctx.adminApi.act("settings.save", { settings: next, version: d.version });
      check("TEST-FAST type saved (2 stages × 1 minute)", "200", r.status + (r.data.error ? " " + r.data.error : ""), r.status === 200);
    }, admin);

    // Two orders: A stays at CAD, B is issued straight away (in transfer).
    const d = await ctx.adminApi.desk();
    const book = async (name, seed) => (await ctx.adminApi.act("orders.book", { version: d.version, type: "test-fast", kind: "New", name, mobile: "9000000350", weight: "1", touch: "75", owner: "Customer", notes: "TEST- delay check", image: testPng(seed).dataUrl })).data.id;
    const A = await book("TEST-Fast Customer", 70);
    const B = await book("TEST-Fast Customer", 71);
    ctx.orders.fastA = A;
    ctx.orders.fastB = B;
    await ctx.adminApi.act("orders.move", { no: B, rev: (await ctx.adminApi.order(B)).rev, op: "issue" });
    // Promise about 2 minutes ahead, with a reason (as an operator would set it).
    const due2 = new Date(Date.now() + 330 * 60000 + 2 * 60000).toISOString().slice(0, 16);
    const pr = await ctx.adminApi.act("orders.move", { no: A, rev: (await ctx.adminApi.order(A)).rev, op: "promise", due: due2, reason: "TEST- customer asked for a quick check" });
    check("promise set about 2 minutes ahead (with reason)", "200, due " + due2, pr.status + (pr.data.error ? " " + pr.data.error : ""), pr.status === 200);
    const a0 = await ctx.adminApi.order(A);
    rec("TEST-FAST orders booked", "2 orders, due 2 working minutes after booking", `${A} due ${a0?.due} (booked ${a0?.at}), ${B}`, !!(A && B && a0));

    // Dashboard open for ~2.5 minutes: count /desk reloads (auto-refresh about every 60 s).
    await admin.goto(ctx.F + "/dashboard");
    admin.on("request", (r) => r.url().endsWith("/desk") && deskCalls.push(Date.now()));
    const t0 = Date.now();
    await sleep(155000);
    const calls = deskCalls.filter((t) => t > t0 + 1000);
    check("dashboard auto-refreshes about every 60 s", "2 reloads in ~155 s", `${calls.length} reloads, gaps ${calls.map((t, i) => Math.round((t - (calls[i - 1] ?? t0)) / 1000) + "s").join(", ")}`, calls.length >= 2);

    // Times are kept to the minute: an order is late only once its due minute has passed.
    const dueA = (await ctx.adminApi.order(A)).due;
    for (let i = 0; i < 90 && nowIst() <= dueA; i++) await sleep(1000);
    const a = await ctx.adminApi.order(A),
      b = await ctx.adminApi.order(B);
    check("stage late (server)", `${A}: stageLate after > 1 min at CAD`, `elapsed ${a.elapsed} / limit ${a.limit}, stageLate ${a.stageLate}`, a.stageLate);
    check("slow transfer (server)", `${B}: in transit > 1 min → stageLate + waiting`, `elapsed ${b.elapsed} / limit ${b.limit}, waiting ${b.waiting}, stageLate ${b.stageLate}`, b.waiting && b.stageLate && b.limit === 1);
    check("overdue (server)", "late after the 2-minute promise", `due ${a.due}, late ${a.late}`, a.late);

    await step("delays shown everywhere", "UI marks", async () => {
      const dr = await openDrawer(admin, ctx, A);
      const txt = await dr.innerText();
      check("drawer: Stage late + Overdue badges", "“Stage late”, “Overdue”", `${/Stage late/.test(txt) ? "Stage late" : "-"}, ${/Overdue/.test(txt) ? "Overdue" : "-"}`, /Stage late/.test(txt) && /Overdue/.test(txt), await screenshot(admin, "p8-drawer-late"));
      const drB = await openDrawer(admin, ctx, B);
      const tb = await drB.innerText();
      check("drawer: slow transfer is marked", "late marker on the in-transit order", /Stage late|late/i.test(tb) ? "marked" : "no marker", /Stage late/.test(tb), await screenshot(admin, "p8-drawer-transfer"));
      await admin.goto(ctx.F + "/dashboard");
      const cad = await admin.locator('[aria-label^="CAD:"]').getAttribute("aria-label").catch(() => "");
      const cam = await admin.locator('[aria-label^="CAM:"]').getAttribute("aria-label").catch(() => "");
      check("Admin dashboard stage cards count the delays", "CAD ≥1 delayed, CAM ≥1 delayed (in transit to CAM)", `${cad} | ${cam}`, /[1-9]\d* delayed/.test(cad) && /[1-9]\d* delayed/.test(cam));
      const c = await loginAs(ctx, "Counter");
      const follow = c.getByRole("tab", { name: /Follow Up/ });
      await follow.click();
      const listed = (await c.getByText(A).count()) > 0;
      check("Counter “Follow Up” lists the overdue order", A + " listed", listed ? "listed" : "not listed", listed, listed ? "" : await screenshot(c, "p8-counter-follow"));
      await c.context().close();
      const w = await loginAs(ctx, "Workshop");
      await w.selectOption("#my-department", "p0");
      await w.getByRole("tab", { name: /At Bench/ }).click();
      const row = w.getByRole("button", { name: "Open order " + A });
      const wl = (await row.count()) > 0;
      const rowText = wl ? await w.locator("tr, li", { has: row }).first().innerText() : "";
      check("Workshop queue (CAD) lists the late order with a marker", "listed + late marker", wl ? rowText.replace(/\s+/g, " ").slice(0, 120) : "not listed", wl && /late|overdue/i.test(rowText), await screenshot(w, "p8-workshop-late"));
      await w.context().close();
      await admin.goto(ctx.F + "/orders?status=delayed");
      const inList = (await admin.getByText(A).count()) > 0;
      check("Orders list “Overdue / Stage Late” tab lists the order", A + " listed", inList ? "listed" : "not listed", inList, inList ? "" : await screenshot(admin, "p8-orders-tab"));
      await admin.goto(ctx.F + "/reports");
      const rep = await admin.locator("main").innerText().catch(() => "");
      check("Delayed report lists the order", A + " listed", rep.includes(A) ? "listed" : "not listed", rep.includes(A), rep.includes(A) ? "" : await screenshot(admin, "p8-report"));
    }, admin);
  } finally {
    // Archive TEST-FAST (orders still reference it), then restore the settings saved before any change.
    try {
      const d0 = await ctx.adminApi.desk();
      const nx = structuredClone(d0.settings);
      const ft = nx.types.find((t) => t.id === "test-fast");
      if (ft) {
        ft.active = false;
        const ar = await ctx.adminApi.act("settings.save", { settings: nx, version: d0.version });
        check("TEST-FAST type archived", "200, active false", ar.status + (ar.data.error ? " " + ar.data.error : ""), ar.status === 200);
      }
    } catch (e) {
      rec("TEST-FAST type archived", "200", "error " + e.message, false);
    }
    const backup = JSON.parse(readFileSync(join(ROOT, "settings-backup.json"), "utf8"));
    const d = await ctx.adminApi.desk();
    const r = await ctx.adminApi.act("settings.save", { settings: backup.settings, version: d.version });
    const same = JSON.stringify((await ctx.adminApi.desk()).settings) === JSON.stringify(backup.settings);
    check("settings restored after the delay tests", "identical to tests/settings-backup.json", r.status + (same ? ", identical" : ", DIFFERENT"), same);
    await admin.context().close();
  }
}
