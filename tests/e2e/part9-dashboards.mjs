// Part 9 — Dashboards: expected numbers computed from the database (read-only, independent code)
// and compared with what each role's screen shows.
import { check, nowIst, rec, screenshot, step, supabaseDb } from "../lib.mjs";
import { loginAs } from "./ui.mjs";

/** Working minutes between two IST stamps (minute stepping, independent from the backend). */
export function workMinutes(start, end, cal) {
  let t = Date.parse(start + "Z"),
    n = 0;
  const stop = Date.parse(end + "Z");
  while (t < stop) {
    const d = new Date(t);
    const m = d.getUTCHours() * 60 + d.getUTCMinutes();
    if (!cal.off.includes(d.getUTCDay()) && !cal.holidays.includes(d.toISOString().slice(0, 10)) && m >= cal.open * 60 && m < cal.close * 60) n++;
    t += 60000;
  }
  return n;
}

/** Orders straight from the database, with the live flags worked out here. */
export async function dbOrders(ctx) {
  const db = supabaseDb(ctx.schema);
  try {
    const rows = (await db.query("select body from jobs where no is not null")).rows;
    const now = nowIst();
    return rows.map((r) => {
      const o = JSON.parse(r.body);
      const open = !o.delivered;
      const v = o.visits.at(-1);
      const limit = o.sent ? (o.handoff ?? 60) : v.mins;
      const elapsed = workMinutes(o.sent || v.entered, o.delivered || now, o.calendar);
      return { ...o, open, late: open && now > o.due, stageLate: open && !!limit && elapsed > limit, stageId: o.steps[o.index]?.id ?? "delivery" };
    });
  } finally {
    await db.end();
  }
}

const num = (s) => Number(String(s).replace(/[^\d.]/g, ""));

export async function run(ctx) {
  const all = await dbOrders(ctx);
  const desk = await ctx.adminApi.desk();
  const s = desk.settings;
  const now = nowIst(),
    today = now.slice(0, 10);
  const addDays = (n) => new Date(Date.parse(today + "T00:00Z") + n * 86400000).toISOString().slice(0, 10);
  const open = all.filter((o) => o.open);
  const delayed = open.filter((o) => o.late || o.stageLate);
  const expected = {
    pending: open.length,
    delayed: delayed.length,
    dueSoon: open.filter((o) => o.due.slice(0, 10) >= today && o.due.slice(0, 10) <= addDays(s.horizon)).length,
    delivered: all.filter((o) => !o.open).length,
  };
  const mismatches = (ctx.mismatches ??= []);
  const cmp = (where, metric, exp, got, shot = "") => {
    const ok = exp === got;
    if (!ok) mismatches.push({ where, metric, db: exp, ui: got });
    return check(`${where}: ${metric}`, `${exp} (database)`, `${got} (screen)`, ok, shot);
  };

  const admin = await loginAs(ctx, "Admin");
  await step("admin dashboard numbers", "match the database", async () => {
    await admin.goto(ctx.F + "/dashboard");
    await admin.locator('[aria-label="Summary metrics"]').waitFor();
    const cards = await admin.locator('[aria-label="Summary metrics"] > *').allInnerTexts();
    const val = (re) => num(cards.find((c) => re.test(c))?.split("\n").map((x) => x.trim()).filter(Boolean)[1] ?? "-1");
    const shot = await screenshot(admin, "p9-admin-dashboard");
    cmp("Admin dashboard", "Total Pending Orders", expected.pending, val(/Total Pending/), shot);
    cmp("Admin dashboard", "Total Delayed Orders", expected.delayed, val(/Total Delayed/), shot);
    cmp("Admin dashboard", `Deliveries Due (${s.horizon} days)`, expected.dueSoon, val(/Deliveries Due/), shot);
    const today = nowIst().slice(0, 10);
    const gramsMg = all.filter((o) => o.history[0].at.slice(0, 10) === today).reduce((t, o) => t + (o.grams || 0), 0);
    const gCard = cards.find((c) => /Grams/i.test(c)) ?? "";
    const gUi = Math.round(num(gCard.split("\n").map((x) => x.trim()).filter(Boolean)[1] ?? "-1") * 10);
    cmp("Admin dashboard", "Total Grams (New Orders, today)", Math.round(gramsMg / 100), gUi, shot);
    for (const p of s.processes) {
      const label = await admin.locator(`[aria-label^="${p.label}:"]`).getAttribute("aria-label").catch(() => "");
      const m = /(\d+) in process, (\d+) delayed/.exec(label ?? "");
      const here = open.filter((o) => o.stageId === p.id);
      cmp("Admin dashboard", `${p.label} in process`, here.length, m ? Number(m[1]) : -1, shot);
      cmp("Admin dashboard", `${p.label} delayed`, here.filter((o) => o.late || o.stageLate).length, m ? Number(m[2]) : -1, shot);
    }
    const side = await admin.locator('nav[aria-label="Main"]').innerText();
    const sideNum = (name) => Number(new RegExp(name + "\\s+(\\d+)").exec(side)?.[1] ?? -1);
    cmp("Sidebar", "In Process", expected.pending, sideNum("In Process"));
    cmp("Sidebar", "Delayed", expected.delayed, sideNum("Delayed"));
    cmp("Sidebar", "Delivered", expected.delivered, sideNum("Delivered"));
  }, admin);

  await step("date filter", "changes the figures", async () => {
    await admin.goto(ctx.F + "/dashboard");
    const before = await admin.locator('[aria-label="Summary metrics"]').innerText();
    await admin.getByRole("button", { name: /^Date range filter/ }).click();
    const dates = admin.locator('input[type="date"]');
    await dates.nth(0).fill("2020-01-01");
    await dates.nth(1).fill("2020-01-31");
    await admin.getByRole("button", { name: "Apply" }).click();
    await admin.waitForTimeout(800);
    const after = await admin.locator('[aria-label="Summary metrics"]').innerText();
    const stagesAfter = await admin.locator('[aria-label*=" in process, "]').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")).join(" | "));
    check("date filter (Jan 2020, no orders) changes the dashboard figures", "figures for the chosen dates (0 orders)", before === after ? `unchanged: ${after.replace(/\s+/g, " ").slice(0, 120)}` : `changed: ${after.replace(/\s+/g, " ").slice(0, 120)}`, before !== after && /\b0\b/.test(after), await screenshot(admin, "p9-date-filter"));
    rec("date filter: stage cards", "follow the filter", stagesAfter.slice(0, 200), null);
    await admin.getByRole("button", { name: "Clear date filter" }).click().catch(() => {});
  }, admin);

  // Role dashboards (tab counts).
  const tabCount = async (page, name) => num((await page.getByRole("tab", { name }).first().innerText()).match(/\d+\s*$/)?.[0] ?? "-1");
  const horizonEnd = (n) => new Date(Date.parse(now.slice(0, 10) + "T00:00Z") + n * 86400000).toISOString().slice(0, 10) + now.slice(10);
  const dueSoon = (o) => o.open && o.due >= now && o.due <= horizonEnd(s.horizon);
  const risk = new Map(desk.orders.map((o) => [o.no, !!o.prediction?.risk]));

  await step("counter tabs", "match", async () => {
    const c = await loginAs(ctx, "Counter");
    const shot = await screenshot(c, "p9-counter");
    cmp("Counter desk", "Follow Up", open.filter((o) => o.late || o.hold || risk.get(o.no)).length, await tabCount(c, /Follow Up/), shot);
    cmp("Counter desk", "Ready to Collect", open.filter((o) => o.index === o.steps.length && !o.sent && !o.hold).length, await tabCount(c, /Ready to Collect/), shot);
    cmp("Counter desk", "Due Soon", open.filter(dueSoon).length, await tabCount(c, /Due Soon/), shot);
    cmp("Counter desk", "All Open", open.length, await tabCount(c, /All Open/), shot);
    await c.context().close();
  });

  await step("workshop queue", "match", async () => {
    const w = await loginAs(ctx, "Workshop");
    for (const p of s.processes.slice(0, 3)) {
      await w.selectOption("#my-department", p.id);
      const mine = open.filter((o) => o.stageId === p.id);
      const shot = await screenshot(w, "p9-workshop-" + p.id);
      cmp(`Workshop queue ${p.label}`, "To Receive", mine.filter((o) => o.sent).length, await tabCount(w, /To Receive/), shot);
      cmp(`Workshop queue ${p.label}`, "At Bench", mine.filter((o) => !o.sent && !o.hold).length, await tabCount(w, /At Bench/), shot);
      cmp(`Workshop queue ${p.label}`, "On Hold", mine.filter((o) => o.hold).length, await tabCount(w, /On Hold/), shot);
    }
    const wtext = await w.locator("main").innerText().catch(() => "");
    const wLeak = all.filter((o) => (o.name && wtext.includes(o.name)) || (o.mobile && wtext.includes(o.mobile))).map((o) => o.name || o.mobile);
    check("Workshop queue hides customer names and mobiles", "none shown", wLeak.length ? [...new Set(wLeak)].slice(0, 3).join(", ") : "none", !wLeak.length);
    await w.context().close();
  });

  await step("viewer", "match + no customer data", async () => {
    const v = await loginAs(ctx, "Viewer");
    const shot = await screenshot(v, "p9-viewer");
    cmp("Viewer board", "All Open", open.length, await tabCount(v, /All Open/), shot);
    cmp("Viewer board", "In Transit", open.filter((o) => o.sent).length, await tabCount(v, /In Transit/), shot);
    cmp("Viewer board", "On Hold", open.filter((o) => o.hold).length, await tabCount(v, /On Hold/), shot);
    cmp("Viewer board", "Due Soon", open.filter(dueSoon).length, await tabCount(v, /Due Soon/), shot);
    const text = await v.locator("main").innerText().catch(() => "");
    const leaked = all.filter((o) => o.name && text.includes(o.name)).map((o) => o.name);
    check("Viewer sees no customer names", "none shown", leaked.length ? leaked.slice(0, 3).join(", ") : "none", !leaked.length);
    await v.context().close();
  });

  await step("rename a stage", "counts follow the stage id", async () => {
    const d = await ctx.adminApi.desk();
    const before = await (async () => {
      await admin.goto(ctx.F + "/dashboard");
      return admin.locator('[aria-label^="CAM:"]').getAttribute("aria-label");
    })();
    const next = structuredClone(d.settings);
    next.processes.find((p) => p.id === "p1").label = "TEST-CAM Renamed";
    await ctx.adminApi.act("settings.save", { settings: next, version: d.version });
    await admin.goto(ctx.F + "/dashboard");
    await admin.waitForTimeout(800);
    const after = await admin.locator('[aria-label^="TEST-CAM Renamed:"]').getAttribute("aria-label").catch(() => "(card not found)");
    const same = before?.split(":")[1] === after?.split(":")[1];
    check("rename CAM → counts kept by stage id", `${before} → same numbers under the new name`, after, same, await screenshot(admin, "p9-renamed"));
    const d2 = await ctx.adminApi.desk();
    const back = structuredClone(d2.settings);
    back.processes.find((p) => p.id === "p1").label = "CAM";
    const r = await ctx.adminApi.act("settings.save", { settings: back, version: d2.version });
    check("stage renamed back to CAM", "200", r.status, r.status === 200);
  }, admin);

  rec("console errors during Part 9", "none", admin.errors.slice(0, 3).join(" | ") || "none", !admin.errors.length);
  await admin.context().close();
}
