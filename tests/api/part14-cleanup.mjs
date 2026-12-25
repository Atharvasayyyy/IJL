// Part 14 — Cleanup: restore settings, archive TEST- users / karigars / items / types,
// list the TEST- orders. (The test servers are stopped by run-all.mjs; the user's stay running.)
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, check, rec, step } from "../lib.mjs";

export async function run(ctx) {
  const api = ctx.adminApi;
  await step("restore settings", "identical to the backup", async () => {
    const file = join(ROOT, "settings-backup.json");
    if (!existsSync(file)) return rec("settings restored", "backup exists", "no backup (settings never changed)", null);
    const b = JSON.parse(readFileSync(file, "utf8"));
    const d = await api.desk();
    const r = JSON.stringify(d.settings) === JSON.stringify(b.settings) ? { status: 200 } : await api.act("settings.save", { settings: b.settings, version: d.version });
    const same = JSON.stringify((await api.desk()).settings) === JSON.stringify(b.settings);
    check("settings restored from tests/settings-backup.json", "identical", r.status + (same ? ", identical" : ", DIFFERENT"), same);
  });

  await step("archive TEST- records", "all inactive", async () => {
    const d = await api.desk();
    const out = [];
    for (const u of d.users.filter((u) => u.name.startsWith("TEST-") && u.id !== d.me.id && u.active)) {
      const r = await api.act("users.save", { id: u.id, name: u.name, mobile: u.mobile, role: u.role, active: 0 });
      out.push(`${u.name} ${r.status}`);
    }
    for (const p of d.people.filter((p) => p.name.includes("TEST-") && p.active && p.kind !== "Customer")) {
      const r = await api.act("directory.save", { id: p.id, kind: p.kind, name: p.name, mobile: p.mobile, company: p.company, city: p.city, category: p.category, active: 0 });
      out.push(`${p.kind} ${p.name} ${r.status}`);
    }
    const after = await api.desk();
    const left = [...after.users.filter((u) => u.name.startsWith("TEST-") && u.id !== after.me.id && u.active), ...after.people.filter((p) => p.name.includes("TEST-") && p.active && p.kind !== "Customer")];
    check("TEST- users, karigars and items archived", "none left active", `${out.length} archived, ${left.length} still active`, !left.length);
    const types = after.settings.types.filter((t) => /TEST-/.test(t.label));
    check("TEST- order types archived", "no active TEST- type", types.length ? types.map((t) => `${t.label} active=${t.active !== false}`).join(", ") : "none left (the settings restore removed TEST-Type and TEST-FAST)", !types.some((t) => t.active !== false));
    rec("TEST- admin account", "kept (needed to sign in)", "TEST-Admin stays active in the e2e schema; the whole schema can be dropped", null);
  });

  await step("list TEST- orders", "listed", async () => {
    const d = await api.desk();
    const test = d.orders.filter((o) => /TEST-/.test(o.name) || /TEST-/.test(o.notes ?? "") || /TEST-/.test(o.reason ?? ""));
    const untagged = d.orders.filter((o) => !test.includes(o));
    ctx.testOrders = test.map((o) => `${o.no} ${o.typeName} · ${o.name} · ${o.stage}`);
    check("every order created by the tests is marked TEST-", `${d.orders.length} marked`, `${test.length} marked, ${untagged.length} not marked${untagged.length ? ": " + untagged.map((o) => o.no + " " + o.name).join(", ") : ""}`, !untagged.length);
  });
  writeFileSync(join(ROOT, "results", "extra.json"), JSON.stringify({ mismatches: ctx.mismatches ?? [], permissionTable: ctx.permissionTable ?? [], testOrders: ctx.testOrders ?? [] }, null, 2));
}
