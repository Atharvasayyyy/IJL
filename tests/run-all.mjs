// Runs every test part in order and records results in tests/results/results.json.
//   node --env-file=../backend/.env run-all.mjs [part numbers…]
// The user's running stack (backend 4178 demo, frontend 5173) is used for the pre-flight and
// read-only checks. Role/login tests need real sign-in, so a second backend is started in
// PASSWORD mode on the same Supabase project but in an isolated schema "e2e" (photos under e2e/),
// with its own frontend. Both are stopped at the end.
import { spawn, execSync } from "node:child_process";
import { randomBytes, scryptSync } from "node:crypto";
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { Api, ROOT, bucket, results, setPart, rec, sleep, supabaseDb } from "./lib.mjs";

const REPO = join(ROOT, "..");
const STATE = join(ROOT, "results", "state.json");
/** Same format as the backend ("salt:scrypt-hash"); only used on the TEST schema. */
async function setPassword(db, mobile, pass) {
  const salt = randomBytes(16).toString("hex");
  await db.query("update users set digest=$1 where mobile=$2", [salt + ":" + scryptSync(pass, salt, 64).toString("hex"), mobile]);
}
/** Saves non-secret state (order numbers, user ids and mobiles; never passwords). */
export function saveState() {
  const users = Object.fromEntries(Object.entries(ctx.users).map(([k, u]) => [k, { id: u.id, mobile: u.mobile, name: u.name }]));
  writeFileSync(STATE, JSON.stringify({ orders: ctx.orders, users, ids: ctx.ids }, null, 2));
}
const only = process.argv.slice(2).map(Number);
const want = (n) => !only.length || only.includes(n);

export const ctx = {
  running: { backend: "http://127.0.0.1:4178", frontend: "http://localhost:5173" },
  B: "http://127.0.0.1:4193",
  F: "http://localhost:5193",
  schema: "e2e",
  // Passwords live only in this process's memory.
  admin: { name: "TEST-Admin", mobile: "9000000900", pass: "T" + randomBytes(12).toString("hex") },
  users: {},
  orders: {},
  ids: {},
  procs: [],
};

function start(name, cmd, args, opts, ready) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { ...opts, shell: process.platform === "win32" && cmd === "npx" });
    ctx.procs.push(p);
    let out = "";
    const timer = setTimeout(() => reject(Error(name + " did not start: " + out.slice(-500))), 120000);
    const on = (d) => {
      out += d;
      if (ready.test(out)) {
        clearTimeout(timer);
        resolve({ p, log: () => out });
      }
    };
    p.stdout.on("data", on);
    p.stderr.on("data", on);
    p.on("exit", (c) => reject(Error(name + " exited " + c + ": " + out.slice(-500))));
  });
}

export async function startTestBackend() {
  const env = {
    ...process.env,
    PORT: "4193",
    DB_SCHEMA: ctx.schema,
    ADMIN_NAME: ctx.admin.name,
    ADMIN_MOBILE: ctx.admin.mobile,
    ADMIN_PASSWORD: ctx.admin.pass,
  };
  ctx.backend = await start(
    "backend",
    process.execPath,
    ["--env-file-if-exists=.env", "--experimental-strip-types", "src/server.ts"],
    { cwd: join(REPO, "backend"), env },
    /IJPL CRM API|Could not|attention|Error/,
  );
  if (!/IJPL CRM API/.test(ctx.backend.log())) throw Error("backend: " + ctx.backend.log());
  return ctx.backend.log();
}
export function stopTestBackend() {
  ctx.backend?.p.kill();
}
/** Stops the TEST backend (port 4193) and starts it again; returns its start log. */
ctx.restartBackend = async () => {
  const old = ctx.backend.p;
  old.removeAllListeners("exit");
  const gone = new Promise((r) => (old.exitCode !== null ? r() : old.once("exit", r)));
  if (process.platform === "win32") execSync(`taskkill /pid ${old.pid} /T /F`, { stdio: "ignore" });
  else old.kill();
  await gone;
  await sleep(1000);
  return startTestBackend();
};

async function main() {
  // ── Part 0 needs nothing started ──
  if (want(0)) await (await import("./api/part0-preflight.mjs")).run(ctx);

  if (only.length && only.every((n) => n === 0)) return;

  // ── Fresh isolated schema "e2e" on Supabase (test data only) ──
  setPart("setup");
  const fresh = !only.length || process.env.E2E_FRESH === "1";
  if (fresh) {
    const db = supabaseDb("public");
    await db.query('drop schema if exists "e2e" cascade');
    await db.end();
    const files = await bucket().list("e2e");
    if (files.length) await bucket().remove(files);
    execSync("npm run db:migrate -- e2e", { cwd: join(REPO, "backend"), stdio: "ignore", env: process.env });
  } else {
    // Partial re-run against the existing test schema: give the test accounts new passwords
    // (kept in memory only) and reload the non-secret state (order numbers, ids).
    const db = supabaseDb(ctx.schema);
    await setPassword(db, ctx.admin.mobile, ctx.admin.pass);
    const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {};
    Object.assign(ctx.orders, state.orders ?? {});
    for (const [role, u] of Object.entries(state.users ?? {})) {
      ctx.users[role] = { ...u, pass: "T" + randomBytes(12).toString("hex") };
      await setPassword(db, u.mobile, ctx.users[role].pass);
    }
    ctx.ids = state.ids ?? {};
    await db.end();
  }
  const log = await startTestBackend();
  rec("test backend starts (password mode, schema e2e)", "starts, no errors", log.trim().split("\n").pop(), /Supabase/.test(log));
  ctx.vite = await start(
    "frontend",
    "npx",
    ["vite", "--port", "5193", "--strictPort", "--bypass-lock"],
    { cwd: join(REPO, "client"), env: { ...process.env, BACKEND: ctx.B } },
    /ready in|Local:/,
  );
  ctx.browser = await chromium.launch({ channel: "msedge", headless: true });
  ctx.adminApi = new Api(ctx.B);
  const login = await ctx.adminApi.login(ctx.admin.mobile, ctx.admin.pass);
  if (login.status !== 200) throw Error("admin login failed: " + login.status);

  const parts = [
    [1, "./e2e/part1-login-users.mjs"],
    [2, "./e2e/part2-masters-settings.mjs"],
    [3, "./e2e/part3-booking.mjs"],
    [4, "./api/part4-supabase.mjs"],
    [5, "./e2e/part5-jobcard-qr.mjs"],
    [6, "./e2e/part6-production.mjs"],
    [7, "./e2e/part7-exceptions.mjs"],
    [9, "./e2e/part9-dashboards.mjs"],
    [10, "./e2e/part10-lists-reports.mjs"],
    [11, "./api/part11-permissions.mjs"],
    [12, "./e2e/part12-robustness.mjs"],
    [13, "./e2e/part13-mobile.mjs"],
    [8, "./e2e/part8-delays.mjs"],
    [14, "./api/part14-cleanup.mjs"],
  ];
  for (const [n, file] of parts) {
    if (!want(n)) continue;
    if (!existsSync(join(ROOT, file))) continue;
    setPart("Part " + n);
    try {
      await (await import(file)).run(ctx);
    } catch (e) {
      rec("part crashed", "part completes", e?.stack ?? e, false);
    }
    saveState();
  }
}

try {
  await main();
} catch (e) {
  setPart("setup");
  rec("test run", "runs", e?.stack ?? e, false);
} finally {
  // Keep the test backend's console (server errors are logged there, never secrets) for diagnosis.
  try {
    if (ctx.backend?.log) writeFileSync(join(ROOT, "results", "backend.log"), ctx.backend.log().split("\n").filter((l) => !/password|secret|key=/i.test(l)).join("\n"));
  } catch {}
  // Settings are restored even when tests fail (backup written by Part 2 before any change).
  const backup = join(ROOT, "settings-backup.json");
  if (ctx.adminApi && existsSync(backup)) {
    setPart("restore");
    try {
      const b = JSON.parse(readFileSync(backup, "utf8"));
      const d = await ctx.adminApi.desk();
      const same = JSON.stringify(d.settings) === JSON.stringify(b.settings);
      const r = same ? { status: 200 } : await ctx.adminApi.act("settings.save", { settings: b.settings, version: d.version });
      const after = (await ctx.adminApi.desk()).settings;
      rec("settings restored from tests/settings-backup.json", "identical to the backup", r.status + (r.data?.error ? " " + r.data.error : "") + (JSON.stringify(after) === JSON.stringify(b.settings) ? ", identical" : ", DIFFERENT"), JSON.stringify(after) === JSON.stringify(b.settings));
    } catch (e) {
      rec("settings restored from tests/settings-backup.json", "identical to the backup", "ERROR " + e.message, false);
    }
  }
  await ctx.browser?.close().catch(() => {});
  for (const p of ctx.procs) {
    try {
      if (process.platform === "win32") execSync(`taskkill /pid ${p.pid} /T /F`, { stdio: "ignore" });
      else p.kill();
    } catch {}
  }
  const s = { pass: 0, fail: 0, skip: 0 };
  for (const r of results) s[r.status === true ? "pass" : r.status === false ? "fail" : "skip"]++;
  console.log(`\nTotal ${results.length}: ${s.pass} passed, ${s.fail} failed, ${s.skip} not tested`);
  process.exit(0);
}
