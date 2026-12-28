// Part 10 — Orders list, Deliveries, Reports (numbers vs database, CSV, print), Audit log.
import { readFileSync } from "node:fs";
import { check, nowIst, rec, screenshot, step, supabaseDb } from "../lib.mjs";
import { dbOrders } from "./part9-dashboards.mjs";
import { loginAs, testPng } from "./ui.mjs";

export async function run(ctx) {
  const page = await loginAs(ctx, "Admin");
  await page.context().addInitScript(() => {
    window.__prints = 0;
    window.print = () => window.__prints++;
  });
  const mismatches = (ctx.mismatches ??= []);

  // An order whose customer name starts with a spreadsheet formula (CSV injection check).
  const d = await ctx.adminApi.desk();
  const formulaName = '=HYPERLINK("http://example.invalid","x") TEST-csv';
  const f = await ctx.adminApi.act("orders.book", { version: d.version, type: "retail", kind: "New", name: formulaName, mobile: "9000000360", weight: "2", touch: "75", owner: "Customer", notes: "TEST- CSV formula escaping", image: testPng(80).dataUrl });
  ctx.orders.formula = f.data.id;

  const all = await dbOrders(ctx);
  const now = nowIst(),
    today = now.slice(0, 10),
    monthStart = today.slice(0, 8) + "01";
  const open = all.filter((o) => o.open);

  await step("orders list", "tabs, filters, sort, pagination, URL, CSV", async () => {
    await page.goto(ctx.F + "/orders");
    await page.waitForTimeout(800);
    const shot = await screenshot(page, "p10-orders-list");
    const tabs = await page.getByRole("tab").count();
    const csv = await page.getByRole("button", { name: /csv|export|excel/i }).count();
    const pager = await page.getByRole("button", { name: /next|previous|page/i }).count();
    const filters = await page.locator("main select").count();
    const sortable = await page.locator("th[aria-sort], th button").count();
    const placeholder = (await page.getByText(/placeholder|waiting for|design/i).count()) > 0;
    check("Orders list: tabs", "status tabs", `${tabs} tabs`, tabs > 0, shot);
    check("Orders list: filters", "filter controls", `${filters} filter controls`, filters > 0, shot);
    check("Orders list: sort", "sortable columns", `${sortable} sortable headers`, sortable > 0, shot);
    check("Orders list: pagination", "pager", `${pager} pager buttons`, pager > 0, shot);
    check("Orders list: CSV export (with formula escaping)", "CSV button", `${csv} export buttons${placeholder ? "; page shows a placeholder note" : ""}`, csv > 0, shot);
    const rows = await page.locator("main tbody tr").count();
    check("Orders list: shows every order", `${all.length} (database)`, `${rows} rows`, rows === all.length);
    if (rows !== all.length) mismatches.push({ where: "Orders list", metric: "rows", db: all.length, ui: rows });
    // URL parameters: the sidebar's status links.
    await page.goto(ctx.F + "/orders?status=delayed");
    await page.waitForTimeout(800);
    const delayedRows = await page.locator("main tbody tr").count();
    const exp = open.filter((o) => o.late || o.stageLate).length;
    check("Orders list: ?status=delayed from the URL", `${exp} delayed orders (database)`, `${delayedRows} rows`, delayedRows === exp, await screenshot(page, "p10-orders-delayed"));
    if (delayedRows !== exp) mismatches.push({ where: "Orders list ?status=delayed", metric: "rows", db: exp, ui: delayedRows });
  }, page);

  await step("deliveries", "calendar", async () => {
    await page.goto(ctx.F + "/deliveries");
    await page.waitForTimeout(600);
    const text = await page.locator("main").innerText();
    check("Deliveries calendar page", "calendar of deliveries by promised date", text.replace(/\s+/g, " ").slice(0, 150), !/Waiting for the Deliveries design/.test(text), await screenshot(page, "p10-deliveries"));
  }, page);

  const kpi = async (title) => {
    const sec = page.locator(`section[aria-label="${title}"]`).first();
    await sec.waitFor({ timeout: 10000 });
    const t = await sec.innerText();
    return t;
  };
  const kpiValue = (text, label) => {
    const lines = text.split("\n").map((x) => x.trim()).filter(Boolean);
    const i = lines.findIndex((l) => l === label);
    return i >= 0 ? lines[i + 1] : "?";
  };

  await step("reports numbers", "match the database", async () => {
    await page.goto(ctx.F + "/reports");
    let t = await kpi("Delayed Orders Report").catch(async () => page.locator("main").innerText());
    const delayedExp = open.filter((o) => (o.late || o.stageLate) && o.due.slice(0, 10) >= monthStart && o.due.slice(0, 10) <= today).length;
    const delayedUi = Number(kpiValue(t, "Total Delayed Orders"));
    check("Reports · Delayed: Total Delayed Orders (due this month)", `${delayedExp} (database)`, delayedUi, delayedUi === delayedExp, await screenshot(page, "p10-report-delayed"));
    if (delayedUi !== delayedExp) mismatches.push({ where: "Reports · Delayed", metric: "Total Delayed Orders", db: delayedExp, ui: delayedUi });

    await page.goto(ctx.F + "/reports?r=retail");
    await page.waitForTimeout(800);
    t = await page.locator("main").innerText();
    const retailOpen = open.filter((o) => o.type === "retail").length;
    const retailUi = Number(kpiValue(t, "Retail Pending Orders"));
    check("Reports · Retail: Retail Pending Orders", `${retailOpen} open retail orders (database)`, retailUi, retailUi === retailOpen, await screenshot(page, "p10-report-retail"));
    if (retailUi !== retailOpen) mismatches.push({ where: "Reports · Retail", metric: "Retail Pending Orders", db: retailOpen, ui: retailUi });

    await page.goto(ctx.F + "/reports?r=grams");
    await page.waitForTimeout(800);
    t = await page.locator("main").innerText();
    const newThisMonth = all.filter((o) => o.at.slice(0, 10) >= monthStart && o.at.slice(0, 10) <= today && o.kind === "New");
    const countUi = Number(kpiValue(t, "New Orders Count"));
    check("Reports · Grams: New Orders Count (this month)", `${newThisMonth.length} (database, kind New)`, countUi, countUi === newThisMonth.length, await screenshot(page, "p10-report-grams"));
    if (countUi !== newThisMonth.length) mismatches.push({ where: "Reports · Grams", metric: "New Orders Count", db: newThisMonth.length, ui: countUi });
  }, page);

  await step("reports CSV + print", "export + escaping", async () => {
    await page.goto(ctx.F + "/reports?r=retail");
    await page.waitForTimeout(800);
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.getByRole("button", { name: "Export Excel" }).click()]);
    const csv = readFileSync(await dl.path(), "utf8").replace(/^\uFEFF/, "");
    const lines = csv.split(/\r\n/);
    const dangerous = lines.filter((l) => /(^|,)"?[=+\-@]/.test(l.split(",").slice(1, 2).join(",")) || l.includes(',"=HYPERLINK') || l.includes(",=HYPERLINK"));
    check("Reports CSV export downloads", "CSV with a header + rows", `${dl.suggestedFilename()}, ${lines.length - 1} rows`, lines.length > 1);
    check("Reports CSV escapes spreadsheet formulas", "cell starting with = is prefixed (e.g. '=…)", dangerous.length ? `unescaped: ${dangerous[0].slice(0, 90)}` : "escaped", !dangerous.length);
    await page.getByRole("button", { name: "Print" }).last().click();
    await page.getByRole("button", { name: "Export PDF" }).click();
    const prints = await page.evaluate(() => window.__prints);
    check("Reports Print / Export PDF open the print dialog", "2 calls", prints, prints === 2);
  }, page);

  await step("audit log", "screen + server log", async () => {
    const audit = (await ctx.adminApi.desk()).audit;
    const db = supabaseDb(ctx.schema);
    const kinds = (await db.query("select action, count(*)::int as n from audit group by action order by action")).rows;
    const rows = (await db.query("select a.action, a.ref, u.name from audit a left join users u on u.id = a.actor")).rows;
    await db.end();
    const has = (action, name, ref) => rows.some((r) => r.action === action && r.name === name && (ref === undefined || r.ref === ref));
    const booked = Object.values(ctx.orders.byType || {});
    const bookOk = booked.filter((no) => has("orders.book", "TEST-Counter", no));
    check("Audit: each Part 3 booking logged with user and order number", `${booked.length} rows: orders.book · TEST-Counter · JW…`, `${bookOk.length}/${booked.length} found`, booked.length > 0 && bookOk.length === booked.length);
    check("Audit: Workshop moves logged under TEST-Workshop", "orders.move rows by TEST-Workshop", has("orders.move", "TEST-Workshop") ? "found" : "missing", has("orders.move", "TEST-Workshop"));
    check("Audit: settings and users changes logged under the Admin", "settings.save + users.save by TEST-Admin", `${has("settings.save", "TEST-Admin") ? "settings ✓" : "settings ✗"}, ${has("users.save", "TEST-Admin") ? "users ✓" : "users ✗"}`, has("settings.save", "TEST-Admin") && has("users.save", "TEST-Admin"));
    const moveRef = rows.find((r) => r.action === "orders.move")?.ref ?? "";
    rec("Audit: reference stored for an order move", "the order number", moveRef || "(empty)", /^JW\d+$/.test(moveRef));
    check("Audit log recorded by the server", "entries for bookings, moves, settings, users, directory", kinds.map((k) => `${k.action} ${k.n}`).join(", ") + ` · /desk sends the latest ${audit.length}`, ["orders.book", "orders.move", "settings.save", "users.save", "directory.save"].every((k) => kinds.some((x) => x.action === k)));
    await page.goto(ctx.F + "/audit");
    await page.waitForTimeout(500);
    const text = await page.locator("main").innerText().catch(() => "");
    const nav = await page.locator('nav[aria-label="Main"]').innerText();
    check("Audit log screen", "Admin can view the audit log", /audit/i.test(nav) || !/not found/i.test(text) ? "found" : "no Audit Log screen (/audit → Page not found, no menu entry)", /audit/i.test(nav), await screenshot(page, "p10-audit"));
  }, page);

  rec("console errors during Part 10", "none", page.errors.slice(0, 3).join(" | ") || "none", !page.errors.length);
  await page.context().close();
}
