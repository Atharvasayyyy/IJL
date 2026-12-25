// Shared helpers for the end-to-end and API tests. Test code only; never prints .env values.
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, existsSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";

export const ROOT = dirname(fileURLToPath(import.meta.url));
export const SHOTS = join(ROOT, "screenshots");
mkdirSync(SHOTS, { recursive: true });
mkdirSync(join(ROOT, "results"), { recursive: true });

// ── Results ────────────────────────────────────────────────────────────────
const RESULTS = join(ROOT, "results", "results.json");
export const results = (() => {
  try {
    return existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, "utf8")) : [];
  } catch {
    return [];
  }
})();
let part = "?";
export const setPart = (p) => (part = p);
const save = () => {
  try {
    writeFileSync(RESULTS + ".tmp", JSON.stringify(results, null, 2));
    renameSync(RESULTS + ".tmp", RESULTS);
  } catch (e) {
    console.error("Could not save results: " + e.message);
  }
};
/** status: true = pass, false = fail, null = not tested */
export function rec(test, expected, actual, status, shot = "") {
  const row = { part, test, expected: String(expected), actual: String(actual).slice(0, 400), status, shot };
  const i = results.findIndex((r) => r.part === part && r.test === test);
  if (i >= 0) results[i] = row;
  else results.push(row);
  save();
  console.log(`${status === true ? "PASS" : status === false ? "FAIL" : "SKIP"} [${part}] ${test}${status === true ? "" : " · " + row.actual}`);
  return status;
}
export const check = (test, expected, actual, ok, shot) => rec(test, expected, actual, !!ok, shot);
export const notTested = (test, expected, why) => rec(test, expected, why, null);
/** Runs a block; an exception becomes a failed test instead of stopping the run. */
export async function step(test, expected, fn, page) {
  try {
    const r = await fn();
    if (r === undefined) return true;
    return r;
  } catch (e) {
    let shot = "";
    if (page) shot = await screenshot(page, test).catch(() => "");
    rec(test, expected, "ERROR: " + (e?.message ?? e), false, shot);
    return false;
  }
}
export async function screenshot(page, name) {
  const file = name.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 80) + ".png";
  await page.screenshot({ path: join(SHOTS, file), fullPage: true });
  return "tests/screenshots/" + file;
}

// ── API client (one cookie session per user) ────────────────────────────────
export class Api {
  constructor(base, role = "") {
    this.base = base;
    this.cookie = "";
    this.role = role; // demo backend only: X-Preview-Role
  }
  headers(json = true) {
    const h = { "x-workshop": "1", origin: this.base };
    if (json) h["content-type"] = "application/json";
    if (this.cookie) h.cookie = this.cookie;
    if (this.role) h["x-preview-role"] = this.role;
    return h;
  }
  async raw(path, { method = "GET", body, headers } = {}) {
    const r = await fetch(this.base + path, {
      method,
      headers: headers ?? this.headers(method === "POST"),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = r.headers.get("set-cookie");
    if (set) {
      const m = /sid=([^;]*)/.exec(set);
      if (m) this.cookie = m[1] ? "sid=" + m[1] : "";
    }
    const type = r.headers.get("content-type") || "";
    const data = type.includes("json") ? await r.json() : Buffer.from(await r.arrayBuffer());
    return { status: r.status, data, headers: r.headers };
  }
  get = (path) => this.raw(path);
  post = (path, body) => this.raw(path, { method: "POST", body });
  login = (mobile, pass) => this.post("/login", { mobile, pass });
  logout = () => this.post("/logout", {});
  desk = async () => {
    const r = await this.get("/desk");
    if (r.status !== 200) throw Error("desk " + r.status + " " + JSON.stringify(r.data));
    return r.data;
  };
  /** POST /action/<name> with a new request id. */
  act = (name, body, request = randomUUID()) => this.post("/action/" + name, { request, ...body });
  order = async (no) => (await this.desk()).orders.find((o) => o.no === no);
}

// ── Supabase (read-only database queries + bucket listing) ──────────────────
export function supabaseDb(schema) {
  const u = new URL(process.env.DATABASE_URL);
  for (const k of ["sslmode", "ssl"]) u.searchParams.delete(k);
  const pool = new pg.Pool({ connectionString: u.toString(), ssl: { rejectUnauthorized: false }, max: 3 });
  // Every query runs on a client whose search_path is the test schema (read-only use, except setup).
  return {
    async query(sql, params) {
      const c = await pool.connect();
      try {
        await c.query(`set search_path to "${schema}"`);
        return await c.query(sql, params);
      } finally {
        c.release();
      }
    },
    end: () => pool.end(),
  };
}
export function projectUrl() {
  if (process.env.SUPABASE_URL) return process.env.SUPABASE_URL.replace(/\/+$/, "");
  const user = decodeURIComponent(new URL(process.env.DATABASE_URL).username);
  return "https://" + user.split(".")[1] + ".supabase.co";
}
export function bucket() {
  const client = createClient(projectUrl(), process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const name = process.env.SUPABASE_STORAGE_BUCKET || "order-photos";
  const b = client.storage.from(name);
  return {
    name,
    async list(prefix) {
      const out = [];
      const walk = async (folder) => {
        for (let offset = 0; ; offset += 1000) {
          const { data, error } = await b.list(folder, { limit: 1000, offset });
          if (error) throw error;
          for (const f of data) (f.id ? out.push(folder + "/" + f.name) : await walk(folder + "/" + f.name));
          if (data.length < 1000) break;
        }
      };
      await walk(prefix.replace(/\/+$/, ""));
      return out;
    },
    async exists(path) {
      const dir = path.split("/").slice(0, -1).join("/");
      const { data } = await b.list(dir, { limit: 1000, search: path.split("/").pop() });
      return !!data?.some((f) => dir + "/" + f.name === path);
    },
    remove: (paths) => b.remove(paths),
  };
}

// ── Time helpers (independent from the backend code) ────────────────────────
export const nowIst = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 16);
/** Adds working minutes by stepping minute by minute (deliberately simple, unlike the backend). */
export function addWorkingMinutes(start, mins, cal) {
  let t = Date.parse(start + "Z");
  const isOpen = (ms) => {
    const d = new Date(ms);
    const day = d.toISOString().slice(0, 10);
    const minute = d.getUTCHours() * 60 + d.getUTCMinutes();
    return !cal.off.includes(d.getUTCDay()) && !cal.holidays.includes(day) && minute >= cal.open * 60 && minute < cal.close * 60;
  };
  let left = mins;
  while (left > 0) {
    if (isOpen(t)) left--;
    t += 60000;
  }
  return new Date(t).toISOString().slice(0, 16);
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const uid = () => randomUUID();
