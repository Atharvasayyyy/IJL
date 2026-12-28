// Browser helpers shared by the e2e parts (test code only).
import { Api } from "../lib.mjs";

/** A new browser context + page with console errors collected. */
export async function newPage(ctx, opts = {}) {
  const context = await ctx.browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, ...opts });
  const page = await context.newPage();
  page.errors = [];
  page.on("console", (m) => m.type() === "error" && page.errors.push(m.text()));
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.setDefaultTimeout(15000);
  // Every navigation waits until the app has loaded /desk ("Opening workshop…" gone).
  const ready = () => page.waitForFunction(() => document.body && !document.body.innerText.includes("Opening workshop"), null, { timeout: 45000 }).catch(() => {});
  for (const m of ["goto", "reload"]) {
    const orig = page[m].bind(page);
    page[m] = async (...a) => {
      const r = await orig(...a);
      await ready();
      return r;
    };
  }
  return page;
}

/** Signs in through the login form and waits for the dashboard. */
export async function uiLogin(page, ctx, mobile, pass, { expectOk = true } = {}) {
  await page.goto(ctx.F + "/login");
  await page.fill("#staff-id", mobile);
  await page.fill("#staff-password", pass);
  await page.click("button[type=submit]");
  if (expectOk) await page.waitForURL(/\/dashboard/, { timeout: 20000 });
}

/** Signs in as a role user created in Part 1 (admin = ctx.admin). */
export async function loginAs(ctx, role, opts) {
  const u = role === "Admin" ? ctx.admin : ctx.users[role];
  if (!u) throw Error("No " + role + " test user (Part 1 must run first)");
  const page = await newPage(ctx, opts);
  await uiLogin(page, ctx, u.mobile, u.pass);
  return page;
}

/** API session for a role user. */
export async function apiAs(ctx, role) {
  const u = role === "Admin" ? ctx.admin : ctx.users[role];
  const api = new Api(ctx.B);
  const r = await api.login(u.mobile, u.pass);
  if (r.status !== 200) throw Error(role + " login " + r.status);
  return api;
}

/** Link texts in the sidebar's main navigation. */
export async function menu(page) {
  const nav = page.locator('nav[aria-label="Main"]').first();
  await nav.waitFor();
  return (await nav.locator("a").allInnerTexts()).map((t) => t.replace(/\s*\d+\s*$/, "").trim()).filter(Boolean);
}

/** Text of the newest toast (or ""). */
export async function toastText(page, timeout = 8000) {
  const t = page.locator('div[aria-live=polite] > [role=alert], div[aria-live=polite] > [role=status]').last();
  try {
    await t.waitFor({ timeout });
    return (await t.innerText()).trim();
  } catch {
    return "";
  }
}

/** Waits until the predicate on /desk holds (server-side truth). */
export async function waitDesk(api, pred, ms = 10000) {
  const end = Date.now() + ms;
  let d;
  while (Date.now() < end) {
    d = await api.desk();
    if (pred(d)) return d;
    await new Promise((r) => setTimeout(r, 400));
  }
  return d;
}

/** A small valid PNG (solid colour) as a data URL and a file payload for <input type=file>. */
import { PNG } from "pngjs";
export function testPng(seed = 1, size = 64) {
  const png = new PNG({ width: size, height: size });
  for (let i = 0; i < size * size; i++) {
    png.data[i * 4] = (seed * 53 + i) % 256;
    png.data[i * 4 + 1] = (seed * 97) % 256;
    png.data[i * 4 + 2] = (i * 7) % 256;
    png.data[i * 4 + 3] = 255;
  }
  const buf = PNG.sync.write(png);
  return { buffer: buf, dataUrl: "data:image/png;base64," + buf.toString("base64"), file: { name: `TEST-design-${seed}.png`, mimeType: "image/png", buffer: buf } };
}

/** Clicks "Save changes" on a settings screen and returns the toast text. */
export async function saveSettingsUI(page) {
  const before = await page.locator("div[aria-live=polite] > [role]").count();
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.waitForFunction((n) => document.querySelectorAll("div[aria-live=polite] > [role]").length > n, before, { timeout: 15000 }).catch(() => {});
  return toastText(page, 1000);
}

/** Opens the order drawer (?order=NO) on a page. */
export async function openDrawer(page, ctx, no, path = "/dashboard") {
  await page.goto(`${ctx.F}${path}?order=${no}`);
  await page.locator("aside[role=dialog]").first().waitFor({ timeout: 15000 });
  return page.locator("aside[role=dialog]").first();
}
/** Names of the action buttons in the open drawer. */
export async function drawerActions(page) {
  const s = page.locator('section[aria-label="Order actions"]');
  if (!(await s.count())) return [];
  return (await s.locator("button").allInnerTexts()).map((t) => t.trim());
}
/**
 * Clicks an action in the drawer, fills the dialog and submits.
 * Returns { toast, errors } (errors = field error texts shown in the dialog).
 */
export async function runDrawerAction(page, label, f = {}) {
  await page.locator('section[aria-label="Order actions"]').getByRole("button", { name: label }).first().click();
  const dlg = page.locator("[aria-labelledby=master-dialog-title]");
  await dlg.waitFor();
  if (f.weight !== undefined) await dlg.locator("#act-weight").fill(f.weight);
  if (f.karigar) await dlg.locator("#act-karigar").selectOption({ label: f.karigar });
  if (f.to !== undefined) await dlg.locator("#act-to").selectOption({ label: f.to });
  if (f.due !== undefined) await dlg.locator("#act-due").fill(f.due);
  if (f.reason !== undefined) await dlg.locator("#act-reason").fill(f.reason);
  const before = await page.locator("div[aria-live=polite] > [role]").count();
  await dlg.locator("button[type=submit]").click();
  await page.waitForFunction((n) => document.querySelectorAll("div[aria-live=polite] > [role]").length > n || document.querySelector("[aria-labelledby=master-dialog-title] [aria-invalid=true]"), before, { timeout: 15000 }).catch(() => {});
  const errors = (await dlg.locator('[role=alert], [id$="-error"]').allInnerTexts().catch(() => [])).map((t) => t.trim()).filter(Boolean);
  const open = await dlg.count();
  const toast = await toastText(page, 500);
  if (open && errors.length) await dlg.getByRole("button", { name: "Cancel" }).click().catch(() => {});
  return { toast, errors };
}
