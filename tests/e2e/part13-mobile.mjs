// Part 13 — Mobile: 375×812 screenshots of the main screens; flags sideways scrolling.
import { check, screenshot, step } from "../lib.mjs";
import { loginAs } from "./ui.mjs";

const PHONE = { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

export async function run(ctx) {
  const screens = {
    Admin: ["/dashboard", "/orders", "/orders/new", "/scan", "/reports", "/masters/customers", "/masters/order-types", "/settings", `/orders/${ctx.orders.byType.wholesale}/job-card`, `/dashboard?order=${ctx.orders.byType.wholesale}`],
    Counter: ["/dashboard"],
    Workshop: ["/dashboard"],
    Viewer: ["/dashboard"],
  };
  for (const [role, paths] of Object.entries(screens)) {
    const page = await loginAs(ctx, role, PHONE);
    for (const path of paths) {
      await step(`mobile ${role} ${path}`, "fits 375 px", async () => {
        await page.goto(ctx.F + path);
        await page.waitForTimeout(1500);
        const width = await page.evaluate(() => document.documentElement.scrollWidth);
        const shot = await screenshot(page, `p13-mobile-${role}-${path.replace(/[/?=]+/g, "-")}`);
        check(`mobile 375×812 · ${role} ${path}`, "no sideways scrolling (page width ≤ 375 px)", `page width ${width} px`, width <= 376, shot);
      }, page);
    }
    await page.context().close();
  }
}
