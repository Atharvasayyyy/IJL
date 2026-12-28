// Part 7 — Exceptions: hold/resume, rework, assign karigar, change promise, note, empty reasons,
// stale revision across two tabs. Browser first, then the API for the same rule.
import { check, rec, screenshot, step } from "../lib.mjs";
import { apiAs, drawerActions, loginAs, openDrawer, runDrawerAction, toastText } from "./ui.mjs";

export async function run(ctx) {
  const no = ctx.orders.byType.silver;
  const admin = await loginAs(ctx, "Admin");
  const ws = await loginAs(ctx, "Workshop");
  const counterApi = await apiAs(ctx, "Counter");
  const workshopApi = await apiAs(ctx, "Workshop");
  const get = () => ctx.adminApi.order(no);

  await step("hold", "only resume/note/promise while held", async () => {
    await openDrawer(admin, ctx, no);
    const empty = await runDrawerAction(admin, "Hold", { reason: "" });
    check("hold without reason is blocked (UI)", "error", empty.errors.join(" | ") || "(no message)", empty.errors.length > 0);
    await openDrawer(admin, ctx, no);
    await runDrawerAction(admin, "Hold", { reason: "TEST- waiting for stones" });
    let o = await get();
    check("hold saved", "hold reason set", `hold “${o.hold}”`, o.hold === "TEST- waiting for stones");
    await openDrawer(admin, ctx, no);
    const dtext = await admin.locator("aside[role=dialog]").innerText().catch(() => "");
    check("while held: order shows “On Hold” with the reason (UI)", "On Hold + reason", /on hold/i.test(dtext) ? "shown" : "not shown", /on hold/i.test(dtext) && dtext.includes("waiting for stones"), /on hold/i.test(dtext) ? "" : await screenshot(admin, "p7-onhold"));
    const acts = await drawerActions(admin);
    check("while held: only Resume, Change promise, Add note (UI)", "Resume, Change promise date, Add note", acts.join(", "), acts.join(",") === "Resume,Change promise date,Add note");
    const r = await ctx.adminApi.act("orders.move", { no, rev: o.rev, op: "issue" });
    check("while held: issue refused (API)", "400 “Resume this job first”", r.status + " " + r.data.error, r.status === 400 && /Resume this job/.test(r.data.error));
    const n = await ctx.adminApi.act("orders.move", { no, rev: o.rev, op: "note", reason: "TEST- note while held" });
    check("while held: note allowed (API)", "200", n.status, n.status === 200);
    await openDrawer(admin, ctx, no);
    await runDrawerAction(admin, "Resume", {});
    o = await get();
    check("resume", "hold cleared, history “resume”", `hold “${o.hold}”, last ${o.history.at(-1).action}`, !o.hold && o.history.at(-1).action === "resume");
  }, admin);

  await step("rework", "Casting → Wax", async () => {
    // Move to Casting first (API).
    let o = await get();
    while (o.stage !== "Casting") {
      await ctx.adminApi.act("orders.move", { no, rev: o.rev, op: o.sent ? "receive" : "issue" });
      o = await get();
    }
    if (o.sent) {
      await ctx.adminApi.act("orders.move", { no, rev: o.rev, op: "receive" });
      o = await get();
    }
    const c = await counterApi.act("orders.move", { no, rev: o.rev, op: "rework", to: 2, reason: "TEST- counter rework" });
    check("Counter cannot log rework (API)", "400", c.status + " " + c.data.error, c.status === 400);
    await openDrawer(ws, ctx, no);
    const empty = await runDrawerAction(ws, "Rework", { to: "Wax", reason: "" });
    check("rework without reason is blocked (UI)", "error", empty.errors.join(" | ") || "(no message)", empty.errors.length > 0);
    await openDrawer(ws, ctx, no);
    const r = await runDrawerAction(ws, "Rework", { to: "Wax", reason: "TEST- porosity in casting" });
    o = await get();
    check("rework Casting → Wax (Workshop, UI)", "stage Wax (in transit), history “rework”", `stage ${o.stage}, waiting ${o.waiting}, last “${o.history.at(-1).action}: ${o.history.at(-1).detail}” · ${r.toast}`, o.stage === "Wax" && o.history.at(-1).action === "rework");
    const visitsBefore = o.visits.length;
    check("rework keeps the order number and history", `same ${no}, Casting visit kept`, `${o.no}, visits ${o.visits.map((v) => v.label).join(" → ")}`, o.no === no && o.visits.some((v) => v.label === "Casting") && o.history.length > 5);
    await ws.goto(ctx.F + "/dashboard");
    await ws.selectOption("#my-department", "p2");
    await ws.getByRole("tab", { name: /To Receive/ }).click().catch(() => {});
    const inWax = await ws.getByRole("button", { name: "Open order " + no }).count();
    check("after rework: order in the Wax queue (To Receive)", "listed", inWax ? "listed" : "not listed", inWax > 0, inWax ? "" : await screenshot(ws, "p7-wax-queue"));
    await ctx.adminApi.act("orders.move", { no, rev: o.rev, op: "receive" });
    check("after rework receive: a new Wax visit is added", `${visitsBefore + 1} visits`, (await get()).visits.length, (await get()).visits.length === visitsBefore + 1);
    const fwd = await ctx.adminApi.act("orders.move", { no, rev: (await get()).rev, op: "rework", to: 4, reason: "TEST- forward" });
    check("rework to a later stage refused (API)", "400", fwd.status + " " + fwd.data.error, fwd.status === 400);
  }, ws);

  await step("assign karigar", "saved on the visit", async () => {
    await openDrawer(ws, ctx, no);
    const r = await runDrawerAction(ws, "Assign karigar", { karigar: "TEST-Karigar 1" });
    const o = await get();
    check("assign karigar (UI)", "TEST-Karigar 1 on the current visit", `“${o.visits.at(-1).artisan}” · ${r.toast}`, /TEST-Karigar 1/.test(o.visits.at(-1).artisan));
    const arch = await ctx.adminApi.act("orders.move", { no, rev: o.rev, op: "assign", artisan: ctx.ids.karigarSpare });
    check("assign an archived karigar refused (API)", "400 “Select a current karigar”", arch.status + " " + arch.data.error, arch.status === 400);
  }, ws);

  await step("change promise", "new date saved, original kept", async () => {
    const before = await get();
    const wsTry = await workshopApi.act("orders.move", { no, rev: before.rev, op: "promise", due: "2030-01-01T12:00", reason: "TEST-" });
    check("Workshop cannot change the promise (API)", "400", wsTry.status + " " + wsTry.data.error, wsTry.status === 400);
    const newDue = new Date(Date.parse(before.due + "Z") + 3 * 86400000).toISOString().slice(0, 16);
    await openDrawer(admin, ctx, no);
    const empty = await runDrawerAction(admin, "Change promise date", { due: newDue, reason: "" });
    check("change promise without reason is blocked (UI)", "error", empty.errors.join(" | ") || "(no message)", empty.errors.length > 0);
    await openDrawer(admin, ctx, no);
    await runDrawerAction(admin, "Change promise date", { due: newDue, reason: "TEST- customer asked for later" });
    const o = await get();
    check("change promise (UI)", `due ${newDue}, original ${before.original}`, `due ${o.due}, original ${o.original}`, o.due === newDue && o.original === before.original);
    await openDrawer(admin, ctx, no);
    const drawer = await admin.locator("aside[role=dialog]").first().innerText();
    check("Original promise still shown (UI)", "“Original: …”", /Original:/.test(drawer) ? "shown" : "not shown", /Original:/.test(drawer), /Original:/.test(drawer) ? "" : await screenshot(admin, "p7-original"));
    const past = await ctx.adminApi.act("orders.move", { no, rev: o.rev, op: "promise", due: "2024-01-01T12:00", reason: "TEST-" });
    check("promise in the past refused (API)", "400", past.status + " " + past.data.error, past.status === 400);
  }, admin);

  await step("note", "saved", async () => {
    await openDrawer(admin, ctx, no);
    const empty = await runDrawerAction(admin, "Add note", { reason: "" });
    check("empty note is blocked (UI)", "error", empty.errors.join(" | ") || "(no message)", empty.errors.length > 0);
    await openDrawer(admin, ctx, no);
    await runDrawerAction(admin, "Add note", { reason: "TEST- polish extra" });
    const o = await get();
    check("note saved (UI)", "history “note: TEST- polish extra”", `${o.history.at(-1).action}: ${o.history.at(-1).detail}`, o.history.at(-1).action === "note" && o.history.at(-1).detail === "TEST- polish extra");
    const blanks = [];
    for (const op of ["hold", "note", "rework"]) {
      const r = await ctx.adminApi.act("orders.move", { no, rev: o.rev, op, reason: "   ", to: 0 });
      blanks.push(`${op} ${r.status}`);
    }
    check("blank reasons refused (API: hold, note, rework)", "all 400", blanks.join(", "), blanks.every((x) => x.endsWith("400")));
  }, admin);

  await step("stale revision", "second tab gets a message", async () => {
    const tab2 = await admin.context().newPage();
    await openDrawer(admin, ctx, no);
    await openDrawer(tab2, ctx, no);
    await runDrawerAction(admin, "Add note", { reason: "TEST- tab one" });
    const before = (await get()).history.length;
    const r = await runDrawerAction(tab2, "Add note", { reason: "TEST- tab two" });
    const t = r.toast || (await toastText(tab2, 2000));
    const after = await get();
    check("stale revision in a second tab (UI)", "message “Updated by someone else…”, second note not saved", `toast “${t}”, history ${before} → ${after.history.length}`, /someone else/i.test(t) && after.history.length === before, /someone else/i.test(t) ? "" : await screenshot(tab2, "p7-stale"));
    const api = await ctx.adminApi.act("orders.move", { no, rev: after.rev - 1, op: "note", reason: "TEST- stale" });
    check("stale revision refused (API)", "400 “Another operator updated this order…”", api.status + " " + api.data.error, api.status === 400 && /Another operator/.test(api.data.error));
    await tab2.waitForTimeout(2500);
    await tab2.locator('aside[role=dialog] [role=tab]', { hasText: "History" }).click().catch(() => {});
    await tab2.waitForTimeout(300);
    const t2 = await tab2.locator("aside[role=dialog]").innerText().catch(() => "");
    check("stale tab refreshes to the latest order", "tab 2 shows the note from tab 1", t2.includes("TEST- tab one") ? "refreshed" : "still old", t2.includes("TEST- tab one"), t2.includes("TEST- tab one") ? "" : await screenshot(tab2, "p7-stale-refresh"));
    await tab2.close();
  }, admin);

  rec("console errors during Part 7", "none", [...admin.errors, ...ws.errors].slice(0, 3).join(" | ") || "none", ![...admin.errors, ...ws.errors].filter((e) => !/40[0-9]/.test(e)).length);
  await admin.context().close();
  await ws.context().close();
}
