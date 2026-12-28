// Part 11 — Permissions: role × action table through the direct API and the UI (drawer buttons),
// and signed-out access.
import { Api, check, step } from "../lib.mjs";
import { apiAs, drawerActions, loginAs, openDrawer, testPng } from "../e2e/ui.mjs";

const ROLES = ["Admin", "Counter", "Workshop", "Viewer"];
/** Expected: true = allowed. From backend actions.service.ts / orders.service.ts and the brief. */
const EXPECT = {
  "book order": { Admin: true, Counter: true, Workshop: false, Viewer: false },
  "issue / receive / hold / note": { Admin: true, Counter: true, Workshop: true, Viewer: false },
  "change promise": { Admin: true, Counter: true, Workshop: false, Viewer: false },
  rework: { Admin: true, Counter: false, Workshop: true, Viewer: false },
  deliver: { Admin: true, Counter: true, Workshop: false, Viewer: false },
  "save settings": { Admin: true, Counter: false, Workshop: false, Viewer: false },
  "save masters": { Admin: true, Counter: false, Workshop: false, Viewer: false },
  "save users": { Admin: true, Counter: false, Workshop: false, Viewer: false },
  "delivery estimate": { Admin: true, Counter: true, Workshop: false, Viewer: false },
  "see customer mobile": { Admin: true, Counter: true, Workshop: false, Viewer: false },
  "see users + audit": { Admin: true, Counter: false, Workshop: false, Viewer: false },
};

export async function run(ctx) {
  const table = [];
  for (const role of ROLES) {
    const api = role === "Admin" ? ctx.adminApi : await apiAs(ctx, role);
    const d0 = await ctx.adminApi.desk();
    // A fresh order for this role's move tests (booked by Admin).
    const no = (await ctx.adminApi.act("orders.book", { version: d0.version, type: "beads", kind: "New", name: "TEST-Perm " + role, mobile: "90000004" + String(10 + ROLES.indexOf(role)), weight: "1", touch: "75", owner: "Customer", notes: "TEST- permissions", image: testPng(90 + ROLES.indexOf(role)).dataUrl })).data.id;
    const rev = async () => (await ctx.adminApi.order(no)).rev;
    const ok = (r) => r.status === 200;
    const got = {};
    const d = await ctx.adminApi.desk();
    got["book order"] = ok(await api.act("orders.book", { version: d.version, type: "beads", kind: "New", name: "TEST-Perm " + role, mobile: "90000004" + String(10 + ROLES.indexOf(role)), weight: "1", touch: "75", owner: "Customer", notes: "TEST- permissions", image: testPng(95).dataUrl }));
    got["issue / receive / hold / note"] = ok(await api.act("orders.move", { no, rev: await rev(), op: "note", reason: "TEST- " + role }));
    got["change promise"] = ok(await api.act("orders.move", { no, rev: await rev(), op: "promise", due: "2030-01-01T12:00", reason: "TEST- " + role }));
    got.rework = ok(await api.act("orders.move", { no, rev: await rev(), op: "rework", to: 0, reason: "TEST- " + role }));
    // Deliver: move the order to Delivery first (Admin), then try.
    let o = await ctx.adminApi.order(no);
    while (o.index < o.steps.length || o.sent) {
      await ctx.adminApi.act("orders.move", { no, rev: o.rev, op: o.sent ? "receive" : "issue" });
      o = await ctx.adminApi.order(no);
    }
    got.deliver = ok(await api.act("orders.move", { no, rev: o.rev, op: "deliver", reason: "TEST- proof " + role }));
    got["save settings"] = ok(await api.act("settings.save", { settings: d.settings, version: d.version }));
    got["save masters"] = ok(await api.act("directory.save", { kind: "Item", name: "TEST-Perm item " + role, category: "Rings", active: 0 }));
    got["save users"] = ok(await api.act("users.save", { name: "TEST-Perm user " + role, mobile: "90000005" + String(10 + ROLES.indexOf(role)), role: "Viewer", active: 0, pass: "TEST-perm-password-1" }));
    got["delivery estimate"] = ok(await api.post("/estimate", { type: "gold", kind: "New", weight: "1", touch: "75" }));
    const desk = await api.desk();
    got["see customer mobile"] = desk.orders.some((x) => x.mobile);
    if (role === "Workshop" || role === "Viewer") {
      const leaks = desk.orders.filter((x) => x.mobile || x.advance !== null || x.charges !== null || x.proof || !/^Customer JW/.test(x.name)).length + desk.people.filter((p) => p.mobile || p.kind === "Customer").length;
      check(`API ${role} · /desk hides customer name, mobile, charges, advance, proof`, "nothing private in the response", leaks ? leaks + " records with private fields" : "hidden", !leaks);
    }
    got["see users + audit"] = desk.users.length > 0 && desk.audit.length > 0;
    for (const [action, exp] of Object.entries(EXPECT)) {
      const g = got[action];
      table.push({ role, action, expected: exp[role], got: g });
      check(`API ${role} · ${action}`, exp[role] ? "allowed" : "refused", g ? "allowed" : "refused", g === exp[role]);
    }
  }
  ctx.permissionTable = table;

  // UI: drawer buttons per role on an open order at a stage (not at Delivery).
  await step("UI buttons per role", "match the role rules", async () => {
    const no = ctx.orders.byType.beads;
    const want = {
      Admin: ["Issue to", "Hold", "Assign karigar", "Rework", "Change promise date", "Add note"],
      Counter: ["Issue to", "Hold", "Assign karigar", "Change promise date", "Add note"],
      Workshop: ["Issue to", "Hold", "Assign karigar", "Rework", "Add note"],
      Viewer: [],
    };
    for (const role of ROLES) {
      const p = await loginAs(ctx, role);
      await openDrawer(p, ctx, no);
      const acts = (await drawerActions(p)).map((a) => a.replace(/ to .*/, " to"));
      const okUi = want[role].every((w) => acts.includes(w)) && acts.length === want[role].length;
      check(`UI ${role} · drawer buttons`, want[role].join(", ") || "none", acts.join(", ") || "none", okUi);
      const text = await p.locator("aside[role=dialog]").first().innerText();
      const o = await ctx.adminApi.order(no);
      if (role === "Workshop" || role === "Viewer") check(`UI ${role} · customer name/mobile hidden in drawer`, "hidden", text.includes(o.mobile) || text.includes(o.name) ? "SHOWN" : "hidden", !text.includes(o.mobile) && !text.includes(o.name));
      await p.context().close();
    }
  });

  // Signed out.
  await step("signed out", "401", async () => {
    const anon = new Api(ctx.B);
    const photo = (await ctx.adminApi.order(ctx.orders.byType.beads)).photo;
    const out = {
      "GET /desk": (await anon.get("/desk")).status,
      "GET /photo": (await anon.get("/photo/" + photo)).status,
      "GET /qr": (await anon.get("/qr/" + ctx.orders.byType.beads)).status,
      "POST /plan": (await anon.post("/plan", { type: "gold" })).status,
      "POST /action/orders.move": (await anon.act("orders.move", { no: ctx.orders.byType.beads, rev: 1, op: "note", reason: "x" })).status,
    };
    for (const [k, v] of Object.entries(out)) check(`signed out · ${k}`, "401", v, v === 401);
  });
}
