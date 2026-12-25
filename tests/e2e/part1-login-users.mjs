// Part 1 — Login & users (browser + API). Passwords are generated here and kept in memory only.
import { randomBytes } from "node:crypto";
import { Api, check, rec, screenshot, step } from "../lib.mjs";
import { menu, newPage, uiLogin } from "./ui.mjs";

const ROLE_PAGES = {
  Admin: ["Dashboard", "Orders", "New Order", "Reports", "Settings"],
  Counter: ["Dashboard", "Orders", "New Order", "Reports"],
  Workshop: ["Dashboard", "Orders"],
  Viewer: ["Dashboard", "Orders", "Reports"],
};
const TITLES = { Admin: "Workshop Dashboard", Counter: "Counter Desk", Workshop: "Workshop Queue", Viewer: "Order Tracker" };

export async function run(ctx) {
  const page = await newPage(ctx);

  await step("wrong password shows an error", "error banner, stays on /login", async () => {
    await uiLogin(page, ctx, ctx.admin.mobile, "wrong-password-123", { expectOk: false });
    const alert = page.locator("[role=alert]").first();
    await alert.waitFor({ timeout: 10000 });
    const text = (await alert.innerText()).trim();
    const ok = /Check your Staff ID/.test(text) && page.url().includes("/login");
    check("wrong password shows an error", "“Check your Staff ID … Password / PIN.”", text, ok, ok ? "" : await screenshot(page, "p1-wrong-password"));
  }, page);

  await step("too many attempts are blocked", "9th try → 429 + message", async () => {
    const probe = new Api(ctx.B);
    const mob = "9000000999"; // no such user
    const codes = [];
    for (let i = 0; i < 8; i++) codes.push((await probe.login(mob, "nope-nope-nope")).status);
    const ninth = await probe.login(mob, "nope-nope-nope");
    check("too many attempts: API", "8×401 then 429 “Try again after ten minutes”", codes.join(",") + " → " + ninth.status + " " + ninth.data.error, codes.every((c) => c === 401) && ninth.status === 429);
    await uiLogin(page, ctx, mob, "nope-nope-nope", { expectOk: false });
    const alert = page.locator("[role=alert]").first();
    await alert.waitFor({ timeout: 10000 });
    const text = (await alert.innerText()).trim();
    check("too many attempts: UI message", "blocked message shown", text, /ten minutes/i.test(text), /ten minutes/i.test(text) ? "" : await screenshot(page, "p1-rate-limit"));
  }, page);

  // Admin signs in through the form.
  const admin = page;
  await step("admin signs in", "dashboard opens", async () => {
    await uiLogin(admin, ctx, ctx.admin.mobile, ctx.admin.pass);
    check("admin signs in (UI)", "/dashboard", admin.url(), admin.url().includes("/dashboard"));
  }, admin);

  // Create the three role users through Masters → Users.
  const mobiles = { Counter: "9000000901", Workshop: "9000000902", Viewer: "9000000903" };
  for (const role of ["Counter", "Workshop", "Viewer"]) {
    const name = "TEST-" + role;
    const pass = "T" + randomBytes(10).toString("hex");
    await step("create " + name, "user saved", async () => {
      await admin.goto(ctx.F + "/masters/users");
      await admin.getByRole("button", { name: "Add New" }).click();
      await admin.fill("#u-name", name);
      await admin.fill("#u-mobile", mobiles[role]);
      await admin.selectOption("#u-role", role);
      await admin.fill("#u-pass", pass);
      await admin.locator('[aria-labelledby=master-dialog-title] button[type=submit]').click();
      await admin.locator("[aria-labelledby=master-dialog-title]").waitFor({ state: "hidden", timeout: 15000 });
      const d = await ctx.adminApi.desk();
      const u = d.users.find((x) => x.mobile === mobiles[role]);
      ctx.users[role] = { id: u?.id, name, mobile: mobiles[role], pass };
      check("create " + name + " (UI)", "saved with role " + role, u ? `${u.name} · ${u.role} · active ${u.active}` : "not found", u && u.role === role && u.active);
    }, admin);
  }

  // Duplicate mobile for a user is refused.
  await step("duplicate user mobile refused", "error", async () => {
    const r = await ctx.adminApi.act("users.save", { name: "TEST-Dup", mobile: mobiles.Counter, role: "Viewer", active: 1, pass: "TEST-password-123" });
    check("duplicate user mobile refused (API)", "400 “This record already exists”", r.status + " " + r.data.error, r.status === 400);
  });
  await step("short password refused", "error", async () => {
    const r = await ctx.adminApi.act("users.save", { name: "TEST-Short", mobile: "9000000998", role: "Viewer", active: 1, pass: "short" });
    check("password under 12 characters refused (API)", "400", r.status + " " + r.data.error, r.status === 400);
  });

  // Each role: dashboard title, menu, blocked pages.
  for (const role of ["Admin", "Counter", "Workshop", "Viewer"]) {
    const u = role === "Admin" ? ctx.admin : ctx.users[role];
    if (!u?.pass) continue;
    const p = role === "Admin" ? admin : await newPage(ctx);
    await step(role + " dashboard + menu", "right title and menu", async () => {
      if (role !== "Admin") await uiLogin(p, ctx, u.mobile, u.pass);
      else await p.goto(ctx.F + "/dashboard");
      await p.locator("h1", { hasText: TITLES[role] }).first().waitFor({ timeout: 15000 }).catch(() => {});
      const h1 = (await p.locator("h1").first().innerText()).trim();
      const items = await menu(p);
      const want = ROLE_PAGES[role];
      const okMenu = want.every((w) => items.includes(w)) && (role === "Admin" || !items.includes("Settings"));
      const shot = h1 === TITLES[role] && okMenu ? "" : await screenshot(p, "p1-menu-" + role);
      check(role + ": dashboard title", TITLES[role], h1, h1 === TITLES[role], shot);
      check(role + ": menu", want.join(", "), items.join(", "), okMenu, shot);
      if (role !== "Admin") {
        const blocked = [];
        for (const path of ["/masters/users", "/settings", ...(role === "Workshop" || role === "Viewer" ? ["/orders/new"] : []), ...(role === "Workshop" ? ["/reports"] : [])]) {
          await p.goto(ctx.F + path);
          await p.waitForURL(/\/dashboard$/, { timeout: 15000 }).catch(() => {});
          if (!p.url().endsWith("/dashboard")) blocked.push(path + " → " + new URL(p.url()).pathname);
        }
        check(role + ": blocked pages redirect", "all redirect to /dashboard", blocked.length ? blocked.join("; ") : "all redirected", !blocked.length, blocked.length ? await screenshot(p, "p1-blocked-" + role) : "");
      }
    }, p);
    if (role !== "Admin") await p.context().close();
  }

  // Logout + protected page redirect.
  await step("logout works", "back on /login; protected page redirects", async () => {
    const p = await newPage(ctx);
    await uiLogin(p, ctx, ctx.users.Viewer.mobile, ctx.users.Viewer.pass);
    await p.getByRole("button", { name: /^Account:/ }).first().click();
    await p.getByRole("menuitem", { name: "Sign out" }).click();
    await p.waitForURL(/\/login/, { timeout: 10000 });
    await p.goto(ctx.F + "/orders");
    await p.waitForURL(/\/login/, { timeout: 10000 });
    check("logout + protected page redirects to /login", "/login", new URL(p.url()).pathname, p.url().includes("/login"));
    const api = new Api(ctx.B);
    await api.login(ctx.users.Viewer.mobile, ctx.users.Viewer.pass);
    await api.logout();
    const r = await api.get("/desk");
    check("after logout the session is gone (API)", "GET /desk 401", r.status, r.status === 401);
    await p.context().close();
  });

  // The Admin cannot disable or demote themselves.
  await step("admin self-protection", "refused", async () => {
    const me = (await ctx.adminApi.desk()).me;
    ctx.ids.adminId = me.id;
    const demote = await ctx.adminApi.act("users.save", { id: me.id, name: me.name, mobile: me.mobile, role: "Counter", active: 1 });
    const disable = await ctx.adminApi.act("users.save", { id: me.id, name: me.name, mobile: me.mobile, role: "Admin", active: 0 });
    check("admin cannot demote self (API)", "400 “Keep your own admin account active”", demote.status + " " + demote.data.error, demote.status === 400 && /Keep your own admin/.test(demote.data.error));
    check("admin cannot disable self (API)", "400 “Keep your own admin account active”", disable.status + " " + disable.data.error, disable.status === 400 && /Keep your own admin/.test(disable.data.error));
    await admin.goto(ctx.F + "/masters/users");
    const del = admin.getByRole("button", { name: "Delete " + me.name });
    const disabled = await del.isDisabled();
    check("admin cannot delete self (UI)", "delete button disabled", disabled ? "disabled" : "enabled", disabled);
    await admin.getByRole("button", { name: "Edit " + me.name }).click();
    await admin.selectOption("#u-role", "Viewer");
    await admin.locator('[aria-labelledby=master-dialog-title] button[type=submit]').click();
    const err = admin.locator("#u-role-note");
    await admin.waitForTimeout(500);
    const text = (await err.innerText().catch(() => "")).trim();
    check("admin cannot demote self (UI)", "“Keep your own admin account”", text, /Keep your own admin/.test(text), /Keep your own admin/.test(text) ? "" : await screenshot(admin, "p1-self-demote"));
    await admin.keyboard.press("Escape");
    const after = (await ctx.adminApi.desk()).me;
    check("admin still Admin and active", "Admin, active", after.role + ", active " + after.active, after.role === "Admin" && after.active);
  }, admin);

  rec("console errors during Part 1", "none", admin.errors.length ? admin.errors.slice(0, 3).join(" | ") : "none", !admin.errors.filter((e) => !/401|429|400|Check login details|ten minutes/.test(e)).length);
  await admin.context().close();
}
