// Part 5 — Job card & QR (browser), QR decoded in the test, Scan page.
import { readFileSync } from "node:fs";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { Api, check, rec, screenshot, step } from "../lib.mjs";
import { loginAs } from "./ui.mjs";

const decode = (buf) => {
  const png = PNG.sync.read(buf);
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data ?? null;
};
const SHEET = 'article[aria-label^="Printable A5 Job Card"]';

export async function run(ctx) {
  const page = await loginAs(ctx, "Admin");
  // Count window.print() calls instead of opening a print dialog.
  await page.context().addInitScript(() => {
    window.__prints = [];
    window.print = () => window.__prints.push(document.querySelectorAll('article[aria-label^="Printable A5 Job Card"]').length);
  });
  const no = ctx.orders.byType.retail;
  const o = await ctx.adminApi.order(no);
  const settings = (await ctx.adminApi.desk()).settings;

  await step("job card fields", "all fields, photo, QR", async () => {
    await page.goto(`${ctx.F}/orders/${no}/job-card`);
    const sheet = page.locator(SHEET).first();
    await sheet.waitFor();
    await page.waitForTimeout(1200);
    const text = await sheet.innerText();
    const want = {
      "order no": no,
      "order type": "Gold Ready Retail",
      customer: o.name,
      mobile: o.mobile.slice(5),
      touch: "91.6",
      weight: "12.345",
      "metal colour": "Rose Gold",
      charges: "250",
      advance: "1,500.5",
      notes: o.notes,
      "delivery date": o.due.slice(0, 10).split("-").reverse().join("-"),
    };
    const missing = Object.entries(want).filter(([, v]) => !text.includes(v)).map(([k, v]) => `${k} (“${v}”)`);
    check("job card shows all fields", Object.keys(want).join(", "), missing.length ? "missing: " + missing.join(", ") : "all present", !missing.length, missing.length ? await screenshot(page, "p5-jobcard-fields") : "");
    const img = sheet.locator("img").first();
    const loaded = await img.evaluate((i) => new Promise((r) => { const ok = () => r(i.complete && i.naturalWidth > 0); if (i.complete) ok(); else { i.onload = ok; i.onerror = () => r(false); setTimeout(ok, 15000); } })).catch(() => false);
    check("job card shows the design photo", "image loaded", loaded ? "loaded" : "not loaded", loaded);
    const qr = sheet.locator('svg[aria-label^="QR code for order"]');
    const qrText = decode(await qr.screenshot());
    check("job card QR decodes to the order", "JW:" + no, qrText ?? "could not decode", qrText === "JW:" + no);
    const server = await ctx.adminApi.get("/qr/" + no);
    const serverText = server.status === 200 ? decode(server.data) : null;
    check("GET /qr/<no> decodes to the order", "JW:" + no, `${server.status} ${serverText}`, serverText === "JW:" + no);
    const hasHeader = text.includes(settings.header);
    check("job card uses the header/footer from Settings", `“${settings.header}” / “${settings.footer}”`, hasHeader ? "shown" : `not shown (card says “IJPL WORKSHOP JOB CARD” and a fixed shop label)`, hasHeader && text.includes(settings.footer), hasHeader ? "" : await screenshot(page, "p5-jobcard-header"));
    const lines = await sheet.locator('section[aria-label="Design Photo and Notes"] ol li').count();
    check("Full card: 9 writing lines (order with typed notes)", "9", lines, lines === 9, lines === 9 ? "" : await screenshot(page, "p5-lines-with-notes"));
  }, page);

  await step("9 lines without notes", "9", async () => {
    const plain = ctx.orders.repeat;
    await page.goto(`${ctx.F}/orders/${plain}/job-card`);
    await page.locator(SHEET).first().waitFor();
    const lines = await page.locator(SHEET).first().locator('section[aria-label="Design Photo and Notes"] ol li').count();
    check("Full card: 9 writing lines (order without notes)", "9", lines, lines === 9);
  }, page);

  await step("three copies", "right fields hidden", async () => {
    await page.goto(`${ctx.F}/orders/${no}/job-card`);
    const rows = [];
    for (const tab of ["Workshop", "Customer", "Karigar"]) {
      await page.getByRole("tab", { name: tab, exact: true }).click();
      await page.waitForTimeout(300);
      const text = await page.locator(SHEET).filter({ hasText: `A5 ${tab} Copy` }).first().innerText();
      const has = (s) => text.includes(s);
      rows.push({ tab, name: has(o.name), mobile: has(o.mobile.slice(5)), money: /Charges|Advance/i.test(text) });
    }
    const k = rows.find((r) => r.tab === "Karigar"),
      c = rows.find((r) => r.tab === "Customer"),
      w = rows.find((r) => r.tab === "Workshop");
    check("Karigar copy hides customer name, mobile and money", "hidden", JSON.stringify(k), !k.name && !k.mobile && !k.money);
    check("Customer copy shows customer details", "name, mobile, money shown", JSON.stringify(c), c.name && c.mobile && c.money);
    check("Workshop copy: customer contact and money", "hidden from the shop floor (the Workshop role cannot see them in the app)", JSON.stringify(w), !w.mobile && !w.money, await screenshot(page, "p5-workshop-copy"));
  }, page);

  await step("compact / full", "layout follows settings", async () => {
    const d = await ctx.adminApi.desk();
    const s = structuredClone(d.settings);
    s.format = "Compact";
    const r = await ctx.adminApi.act("settings.save", { settings: s, version: d.version });
    await page.goto(`${ctx.F}/orders/${no}/job-card`);
    await page.locator(SHEET).first().waitFor();
    const lines = await page.locator(SHEET).first().locator("ol li").count();
    const photoH = await page.locator(SHEET).first().locator("img").first().evaluate((i) => i.getBoundingClientRect().height).catch(() => 0);
    check("Compact format: no writing lines, small photo", "0 lines", `${r.status}, ${lines} lines, photo ${Math.round(photoH)} px`, r.status === 200 && lines === 0, await screenshot(page, "p5-compact"));
    const d2 = await ctx.adminApi.desk();
    const back = structuredClone(d2.settings);
    back.format = "Full";
    await ctx.adminApi.act("settings.save", { settings: back, version: d2.version });
  }, page);

  await step("download + print", "PNG + print dialog", async () => {
    await page.goto(`${ctx.F}/orders/${no}/job-card`);
    await page.locator(SHEET).first().waitFor();
    await page.waitForTimeout(1500);
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }), page.getByRole("button", { name: "Download" }).click()]);
    const path = await dl.path();
    const buf = readFileSync(path);
    const isPng = buf.slice(1, 4).toString() === "PNG";
    check("job card Download gives a PNG", `${no}-workshop-copy-job-card.png`, `${dl.suggestedFilename()}, ${buf.length} bytes, PNG: ${isPng}`, isPng && dl.suggestedFilename() === `${no}-workshop-copy-job-card.png`);
    const decoded = isPng ? decode(buf) : null;
    check("downloaded card's QR decodes", "JW:" + no, decoded ?? "could not decode", decoded === "JW:" + no);
    await page.getByRole("button", { name: "Print", exact: true }).click();
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Print all 3" }).click();
    await page.waitForTimeout(800);
    const prints = await page.evaluate(() => window.__prints);
    check("Print and Print all 3 open the print dialog", "[1 sheet, 3 sheets]", JSON.stringify(prints), JSON.stringify(prints) === "[1,3]");
    await page.goto(`${ctx.F}/orders/${no}/job-card?print=1`);
    await page.waitForTimeout(2000);
    const auto = await page.evaluate(() => window.__prints);
    check("“Save & Print Job Card” link (?print=1) prints once", "[1]", JSON.stringify(auto), JSON.stringify(auto) === "[1]");
  }, page);

  await step("scan page", "typed, image, unknown, no change", async () => {
    const rev = (await ctx.adminApi.order(no)).rev;
    await page.goto(ctx.F + "/scan");
    await page.fill("#scan-code", no);
    await page.getByRole("button", { name: "Find" }).click();
    const summary = page.locator('[aria-label="Scanned Order Summary"]');
    await page.waitForTimeout(800);
    const t1 = await summary.innerText();
    check("Scan by typed number shows the order", no + " + current stage", t1.replace(/\s+/g, " ").slice(0, 140), t1.includes(no) && t1.includes("CAD"));

    await page.fill("#scan-code", "JW99999");
    await page.getByRole("button", { name: "Find" }).click();
    await page.waitForTimeout(600);
    const t2 = await summary.innerText();
    check("Scan unknown number → not found", "“Order JW99999 not found”", t2.replace(/\s+/g, " ").slice(0, 100), /JW99999 not found/.test(t2));

    const qrPng = (await ctx.adminApi.get("/qr/" + ctx.orders.byType.silver)).data;
    await page.locator('input[aria-label="QR photo"]').setInputFiles({ name: "TEST-qr.png", mimeType: "image/png", buffer: qrPng });
    await page.waitForTimeout(2500);
    const t3 = await summary.innerText();
    check("Scan by image (photo of the QR)", ctx.orders.byType.silver, t3.replace(/\s+/g, " ").slice(0, 100), t3.includes(ctx.orders.byType.silver), t3.includes(ctx.orders.byType.silver) ? "" : await screenshot(page, "p5-scan-image"));
    const after = (await ctx.adminApi.order(no)).rev;
    check("a scan alone changes nothing", `rev ${rev}`, `rev ${after}`, after === rev);
  }, page);

  await step("/qr signed out", "401", async () => {
    const r = await new Api(ctx.B).get("/qr/" + no);
    check("/qr refused when signed out", "401", r.status, r.status === 401);
  });

  rec("console errors during Part 5", "none", page.errors.length ? page.errors.slice(0, 3).join(" | ") : "none", !page.errors.length);
  await page.context().close();
}
