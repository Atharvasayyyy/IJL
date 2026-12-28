// Part 13 — Mobile: 375×812 screenshots of the main screens; flags sideways scrolling.
import { check, rec, screenshot, step } from "../lib.mjs";
import { loginAs, newPage } from "./ui.mjs";

const PHONE = { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

export async function run(ctx) {
  const screens = {
    Admin: ["/dashboard", "/orders", "/orders/new", "/scan", "/reports", "/masters/customers", "/masters/order-types", "/settings", `/orders/${ctx.orders.byType.wholesale}/job-card`, `/dashboard?order=${ctx.orders.byType.wholesale}`],
    Counter: ["/dashboard", "/orders/new"],
    Workshop: ["/dashboard", "/scan", `/dashboard?order=${ctx.orders.byType.wholesale}`, `/orders/${ctx.orders.byType.wholesale}/job-card`],
    Viewer: ["/dashboard"],
  };
  // Tap targets: visible buttons/links/inputs smaller than 40 × 40 px are hard to hit on a phone.
  const tapCheck = async (page, label) => {
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("button, a[href], [role=tab], select, input:not([type=hidden])")]
        .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden" && (r.height < 40 || r.width < 40) && e.type !== "checkbox" && e.type !== "radio" && e.type !== "file"; })
        .map((e) => { const r = e.getBoundingClientRect(); return `${(e.getAttribute("aria-label") || e.textContent || e.id || e.tagName).trim().slice(0, 24)} ${Math.round(r.width)}×${Math.round(r.height)}`; }),
    );
    rec(`tap targets · ${label}`, "buttons at least 40 × 40 px", small.length ? `${small.length} small: ${small.slice(0, 4).join("; ")}` : "all ≥ 40 px", !small.length);
  };
  await step("mobile login page", "fits 375 px", async () => {
    const page = await newPage(ctx, PHONE);
    await page.goto(ctx.F + "/login");
    await page.waitForTimeout(1000);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    const shot = await screenshot(page, "p13-mobile-login");
    check("mobile 375×812 · login page", "no sideways scrolling (page width ≤ 375 px)", `page width ${width} px`, width <= 376, shot);
    await tapCheck(page, "login page");
    await page.context().close();
  });
  for (const [role, paths] of Object.entries(screens)) {
    const page = await loginAs(ctx, role, PHONE);
    for (const path of paths) {
      await step(`mobile ${role} ${path}`, "fits 375 px", async () => {
        await page.goto(ctx.F + path);
        await page.waitForTimeout(1500);
        const width = await page.evaluate(() => document.documentElement.scrollWidth);
        const shot = await screenshot(page, `p13-mobile-${role}-${path.replace(/[/?=]+/g, "-")}`);
        check(`mobile 375×812 · ${role} ${path}`, "no sideways scrolling (page width ≤ 375 px)", `page width ${width} px`, width <= 376, shot);
        await tapCheck(page, `${role} ${path}`);
      }, page);
    }
    await page.context().close();
  }
}
