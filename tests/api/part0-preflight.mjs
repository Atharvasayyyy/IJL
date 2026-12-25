// PART 0 – pre-flight checks on the RUNNING stack (backend 4178, frontend 5173). Read-only.
import { execSync } from "node:child_process";
import { join } from "node:path";
import { chromium } from "playwright";
import { Api, ROOT, check, rec, screenshot, setPart, step } from "../lib.mjs";

const REPO = join(ROOT, "..");
const sh = (cmd, cwd, timeout = 600000) => {
  try {
    return { ok: true, out: execSync(cmd, { cwd, timeout, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: process.env }) };
  } catch (e) {
    return { ok: false, out: (e.stdout ?? "") + (e.stderr ?? "") };
  }
};

export async function run(ctx) {
  setPart("Part 0");
  const api = new Api(ctx.running.backend);

  await step("running backend answers", "GET /desk 200", async () => {
    const r = await api.get("/desk");
    check("running backend answers", "GET /desk 200 (demo mode)", `${r.status}, ${r.data.orders?.length} orders, demo=${r.data.demo}`, r.status === 200);
  });

  // check:supabase prints only OK/FAIL lines (never values).
  const cs = sh("npm run check:supabase", join(REPO, "backend"), 180000);
  const lines = cs.out.split("\n").filter((l) => /^(OK|FAIL|INFO)\b|✗/.test(l.trim()));
  check("env validation passes", "no ✗ lines", lines.filter((l) => l.includes("✗")).length + " problems", !lines.some((l) => l.includes("✗")));
  for (const l of lines.filter((l) => /^(OK|FAIL)/.test(l.trim()))) {
    const name = l.replace(/^(OK|FAIL)\s+/, "").replace(/\(.*?\)/g, "").trim().slice(0, 70);
    check("check:supabase · " + name, "OK", l.trim().split(/\s+/)[0], l.trim().startsWith("OK"));
  }

  const build = sh("npm run build", join(REPO, "client"));
  const tsErrors = (build.out.match(/error TS\d+/g) || []).length;
  check("frontend npm run build", "builds, 0 TypeScript errors", build.ok ? `built, ${tsErrors} TS errors` : build.out.slice(-300), build.ok && !tsErrors);

  const tests = sh("npm test", join(REPO, "backend"), 900000);
  const pass = /ℹ pass (\d+)/.exec(tests.out)?.[1],
    fail = /ℹ fail (\d+)/.exec(tests.out)?.[1];
  check("backend tests", "all pass", `${pass} passed, ${fail} failed`, tests.ok && fail === "0");

  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await step("frontend loads (running stack)", "no console errors", async () => {
    for (const p of ["/dashboard", "/orders", "/orders/new", "/reports", "/masters", "/settings", "/scan"]) {
      await page.goto(ctx.running.frontend + p, { waitUntil: "networkidle" });
      await page.waitForTimeout(800);
    }
    const shot = errors.length ? await screenshot(page, "part0-console-errors") : "";
    check("frontend loads (running stack)", "7 pages, no console errors", errors.length ? errors.slice(0, 3).join(" | ") : "no errors", !errors.length, shot);
  }, page);
  await browser.close();
  rec("note: which backend the role tests use", "—", "Login/role/permission tests need real sign-in; the running backend is in sample (demo) mode where everyone is the Admin. Parts 1–14 therefore run against a second backend in PASSWORD mode on the same Supabase project, isolated schema \"e2e\".", null);
}
