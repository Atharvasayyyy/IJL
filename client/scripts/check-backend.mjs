#!/usr/bin/env node
/**
 * Backend contract check — run it before and after wiring a new page:
 *
 *   npm run check:backend                       # through the Vite proxy (npm run dev must be running)
 *   npm run check:backend -- --base http://127.0.0.1:4178   # straight to the old backend
 *
 * Confirms that every endpoint the frontend uses answers, and that /desk still has the
 * fields and types declared in src/api/types.ts. It NEVER saves anything: the write test
 * sends a deliberately stale `rev`, which the server rejects before writing.
 *
 * Needs demo mode (npm run demo), because /desk requires a session otherwise.
 */

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const BASE = arg("--base", "https://localhost:5173").replace(/\/$/, "");
// The Vite dev server uses a self-signed certificate (@vitejs/plugin-basic-ssl): trust it on this PC only.
if (/^https:\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASE + "/")) process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
// The old server only accepts POSTs whose Origin is its own address. Through the proxy, the
// proxy rewrites it; when calling the backend directly we must send it ourselves.
const ORIGIN = BASE;

let failures = 0;
const ok = (msg) => console.log("  \x1b[32m✓\x1b[0m " + msg);
const bad = (msg) => {
  failures++;
  console.log("  \x1b[31m✗\x1b[0m " + msg);
};

async function call(path, body) {
  const res = await fetch(BASE + path, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined
        ? { Accept: "application/json" }
        : { "Content-Type": "application/json", "X-Workshop": "1", Origin: ORIGIN },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const type = res.headers.get("content-type") || "";
  return { res, data: type.includes("json") ? await res.json() : null, type };
}

/* ---- Shape helpers: key → "string" | "number" | "boolean" | "array" | "object" | "string|number" … ---- */
function typeOf(v) {
  return v === null ? "null" : Array.isArray(v) ? "array" : typeof v;
}
function shape(label, value, spec, { optional = [] } = {}) {
  if (!value || typeof value !== "object") return bad(`${label}: missing`);
  const problems = [];
  for (const [key, want] of Object.entries(spec)) {
    if (!(key in value)) {
      if (!optional.includes(key)) problems.push(`missing "${key}"`);
      continue;
    }
    const got = typeOf(value[key]);
    if (!want.split("|").includes(got)) problems.push(`"${key}" is ${got}, expected ${want}`);
  }
  const extra = Object.keys(value).filter((k) => !(k in spec));
  if (problems.length) bad(`${label}: ${problems.join("; ")}`);
  else ok(`${label} matches types.ts`);
  if (extra.length) console.log(`    note: new fields not in types.ts yet: ${extra.join(", ")}`);
}

const DESK = { at: "string", demo: "boolean", me: "object", settings: "object", version: "number", orders: "array", people: "array", users: "array", audit: "array" };
const USER = { id: "string", name: "string", mobile: "string", role: "string", active: "number" };
const SETTINGS = { header: "string", footer: "string", format: "string", reports: "array", horizon: "number", handoff: "number", calendar: "object", processes: "array", types: "array" };
const CALENDAR = { open: "number", close: "number", off: "array", holidays: "array" };
const PROCESS = { id: "string", label: "string", mins: "number" };
const TYPE = { id: "string", label: "string", active: "boolean", wholesale: "boolean", target: "number", route: "array" };
const REPORT = { id: "string", label: "string", metric: "string", type: "string", stage: "string", measure: "string", placement: "string" };
const PERSON = { id: "string", name: "string", mobile: "string", company: "string", city: "string", kind: "string", active: "number" };
const ORDER = {
  no: "string", customer: "string", name: "string", mobile: "string", type: "string", typeName: "string",
  grams: "number", touch: "number", owner: "string", kind: "string", photo: "string", metal: "string",
  advance: "number|null", charges: "number|null", item: "string", itemName: "string", notes: "string",
  repeat: "string", reason: "string", handler: "string", legacy: "string", steps: "array", wholesale: "boolean",
  handoff: "number", at: "string", original: "string", due: "string", scheduled: "string", calendar: "object",
  index: "number", sent: "string", hold: "string", delivered: "string", proof: "string", rev: "number",
  visits: "array", history: "array",
  open: "boolean", stage: "string", elapsed: "number", limit: "number", late: "boolean", stageLate: "boolean",
  waiting: "boolean", checks: "array", prediction: "object|null",
};
const STEP = { id: "string", label: "string", mins: "number", planned: "string" };
const VISIT = {
  id: "string", label: "string", mins: "number", entered: "string", by: "string", artisan: "string", wait: "number",
  bench: "number", exit: "string", outBy: "string", gramsIn: "number", gramsOut: "number", reason: "string", receivedFrom: "string",
};
const VISIT_OPTIONAL = ["bench", "exit", "outBy", "gramsIn", "gramsOut", "reason", "receivedFrom"];
const HISTORY = { at: "string", actor: "string", action: "string", detail: "string" };
const PREDICTION = { eta: "string", learned: "number", evidence: "array", total: "number", samples: "array", risk: "boolean" };
const PLAN = { steps: "array", type: "string", typeName: "string", wholesale: "boolean", handoff: "number", due: "string" };
const STAMP = /^20\d\d-\d\d-\d\dT\d\d:\d\d$/;

async function main() {
  console.log(`\nChecking the backend through ${BASE}\n`);

  /* 1. /desk */
  let desk;
  try {
    const { res, data, type } = await call("/desk");
    if (res.status === 401) {
      bad("/desk → 401 Sign in. Start the backend with `npm run demo` (normal mode needs a login).");
      return;
    }
    if (!type.includes("json")) {
      bad(`/desk returned ${type || "no content type"} — the proxy is not forwarding to the backend.`);
      return;
    }
    if (!res.ok) return bad(`/desk → ${res.status} ${data?.error ?? ""}`);
    desk = data;
    ok(`/desk → 200 · ${desk.orders.length} orders · role ${desk.me?.role} · demo ${desk.demo}`);
  } catch (e) {
    bad(`Cannot reach ${BASE} (${e.cause?.code ?? e.message}). Is ${BASE.includes("5173") ? "`npm run dev`" : "the backend"} running?`);
    return;
  }

  /* 2. Shapes */
  shape("Desk", desk, DESK);
  shape("Desk.me (User)", desk.me, USER);
  shape("Settings", desk.settings, SETTINGS);
  shape("Settings.calendar", desk.settings.calendar, CALENDAR);
  shape("Process", desk.settings.processes[0], PROCESS);
  shape("OrderType", desk.settings.types[0], TYPE, { optional: ["active", "wholesale"] });
  shape("ReportTab", desk.settings.reports[0], REPORT);
  if (desk.people.length) shape("Person", desk.people[0], PERSON);
  if (desk.users.length) shape("User", desk.users[0], USER);

  const order = desk.orders.find((o) => o.open && o.visits.length > 1) ?? desk.orders[0];
  if (!order) bad("No orders to check (book one first)");
  else {
    shape(`Order ${order.no}`, order, ORDER);
    shape("Step", order.steps[0], STEP);
    const closed = order.visits.find((v) => v.exit) ?? order.visits[0];
    shape("Visit", closed, VISIT, { optional: VISIT_OPTIONAL });
    shape("History", order.history[0], HISTORY);
    if (order.prediction) shape("Prediction", order.prediction, PREDICTION);

    /* 3. Units used by src/lib/format.ts */
    const units = [];
    if (!Number.isInteger(order.grams)) units.push("grams is not an integer (expected milligrams)");
    if (!(order.touch > 0 && order.touch <= 10000)) units.push("touch is not 1–10000 (expected % × 100)");
    if (order.advance != null && !Number.isInteger(order.advance)) units.push("advance is not integer paise");
    for (const k of ["at", "due", "original", "scheduled"]) if (!STAMP.test(order[k])) units.push(`${k} is not YYYY-MM-DDTHH:mm`);
    if (!STAMP.test(desk.at)) units.push("desk.at is not YYYY-MM-DDTHH:mm");
    units.length ? bad("Units: " + units.join("; ")) : ok("Units: mg weights, touch ×100, paise, IST stamps");
  }

  /* 4. Reads that are POSTs */
  const type = desk.settings.types.find((t) => t.active !== false);
  try {
    const { res, data } = await call("/plan", { type: type.id });
    res.ok ? shape(`/plan (${type.id})`, data, PLAN) : bad(`/plan → ${res.status} ${data?.error}`);
    if (res.ok) shape("Plan step", data.steps[0], STEP);
  } catch (e) {
    bad("/plan failed: " + e.message);
  }
  try {
    const body = { type: type.id, kind: "New", touch: "91.60", weight: "12.500", metal: "Yellow gold" };
    const { res, data } = await call("/estimate", body);
    if (res.ok) shape("/estimate", data, { ...PREDICTION, target: "string", planEnd: "string", scheduled: "string", at: "string", queue: "array" });
    else bad(`/estimate → ${res.status} ${data?.error}`);
  } catch (e) {
    bad("/estimate failed: " + e.message);
  }

  /* 5. Write path (rejected on purpose → nothing saved) */
  if (order) {
    const { res, data } = await call("/action/orders.move", {
      no: order.no, rev: -1, op: "note", reason: "contract check", request: crypto.randomUUID(),
    });
    if (data?.error === "Invalid request origin") bad("/action → 403 Invalid request origin: Origin/headers are wrong (check the proxy configure()).");
    else if (res.status === 400 && /Another operator/.test(data?.error ?? "")) ok("/action/orders.move reaches the server (stale rev rejected, nothing saved)");
    else bad(`/action/orders.move → ${res.status} ${JSON.stringify(data)}`);
  }

  /* 6. Images */
  if (order) {
    const photo = await fetch(`${BASE}/photo/${order.photo}`);
    photo.ok && photo.headers.get("content-type") === "image/jpeg" ? ok("/photo/<id> → JPEG") : bad(`/photo → ${photo.status}`);
    const qr = await fetch(`${BASE}/qr/${order.no}`);
    qr.ok && qr.headers.get("content-type") === "image/png" ? ok("/qr/<no> → PNG") : bad(`/qr → ${qr.status}`);
  }

  /* 7. Role preview (demo) */
  if (desk.demo) {
    const res = await fetch(BASE + "/desk", { headers: { "X-Preview-Role": "Workshop" } });
    const w = await res.json();
    w.me?.role === "Workshop" && w.orders.every((o) => o.mobile === "" && o.advance === null)
      ? ok("X-Preview-Role: Workshop hides customer details")
      : bad("X-Preview-Role preview did not hide customer details");
  }
}

main()
  .catch((e) => bad("Unexpected error: " + e.message))
  .finally(() => {
    console.log(failures ? `\n\x1b[31m${failures} problem(s)\x1b[0m — fix src/api/ (types.ts / client.ts) before building pages.\n` : "\n\x1b[32mAll good: the frontend's API contract matches the backend.\x1b[0m\n");
    process.exit(failures ? 1 : 0);
  });
