// Part 12 — Robustness: long/special text, <script>, emoji, Hindi; missing headers; backend
// restart keeps data; network lost while saving.
import http from "node:http";
import { check, screenshot, step } from "../lib.mjs";
import { apiAs, loginAs, openDrawer, testPng, toastText } from "./ui.mjs";

function rawPost(url, headers, body) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const req = http.request({ host: u.hostname, port: u.port, path: u.pathname, method: "POST", headers }, (res) => {
      let d = "";
      res.on("data", (c) => (d += c));
      res.on("end", () => resolve({ status: res.statusCode, body: d }));
    });
    req.on("error", (e) => resolve({ status: 0, body: e.message }));
    req.end(body);
  });
}

export async function run(ctx) {
  let counterApi = await apiAs(ctx, "Counter");
  const name = `TEST-<script>alert(1)</script> राम कुमार 😀 "q" & 'a'`;
  const notes = "TEST- नोट्स ✨ <img src=x onerror=alert(2)> " + "लंबा ".repeat(40);

  await step("special text", "saved and shown as plain text", async () => {
    const d = await counterApi.desk();
    const r = await counterApi.act("orders.book", { version: d.version, type: "gold", kind: "New", name, mobile: "9000000370", weight: "1", touch: "75", owner: "Customer", notes: notes.slice(0, 400), image: testPng(100).dataUrl });
    const o = r.data.id && (await counterApi.order(r.data.id));
    ctx.orders.special = r.data.id;
    check("special characters, <script>, emoji, Hindi saved exactly", "same text back", o ? (o.name === name && o.notes === notes.slice(0, 400).trim() ? "identical" : `name “${o.name}”`) : r.data.error, o && o.name === name);
    const long = await counterApi.act("orders.book", { version: d.version, type: "gold", kind: "New", name: "TEST-" + "n".repeat(100), mobile: "9000000371", weight: "1", touch: "75", owner: "Customer", image: testPng(101).dataUrl });
    check("name over 100 characters refused (API)", "400", long.status + " " + long.data.error, long.status === 400);
    const page = await loginAs(ctx, "Counter");
    let dialogs = 0;
    page.on("dialog", (dlg) => (dialogs++, dlg.dismiss()));
    const dr = await openDrawer(page, ctx, r.data.id);
    const text = await dr.innerText();
    await page.goto(`${ctx.F}/orders/${r.data.id}/job-card`);
    await page.locator('article[aria-label^="Printable A5 Job Card"]').first().waitFor();
    const card = await page.locator('article[aria-label^="Printable A5 Job Card"]').first().innerText();
    const shot = await screenshot(page, "p12-special-text");
    check("<script> and HTML shown as text, never run (drawer + job card)", "literal text, no alert", `alerts ${dialogs}, drawer ${text.includes("<script>alert(1)</script>") ? "literal" : "missing"}, card ${card.includes("राम कुमार 😀") ? "Hindi+emoji ok" : "missing"}`, !dialogs && text.includes("<script>alert(1)</script>") && card.includes("राम कुमार 😀"), shot);
    await page.context().close();
  });

  await step("missing headers", "refused", async () => {
    const base = { origin: ctx.B, "content-type": "application/json", "x-workshop": "1", cookie: ctx.adminApi.cookie };
    const body = JSON.stringify({ type: "gold" });
    const cases = {
      "no X-Workshop": { ...base, "x-workshop": undefined },
      "wrong Origin": { ...base, origin: "http://evil.example" },
      "no Origin": { ...base, origin: undefined },
      "text/plain body": { ...base, "content-type": "text/plain" },
      "unknown Host": { ...base, host: "evil.example" },
    };
    for (const [k, h] of Object.entries(cases)) {
      for (const x of Object.keys(h)) if (h[x] === undefined) delete h[x];
      const r = await rawPost(ctx.B + "/plan", h, body);
      check("refused: " + k, "403", r.status + " " + r.body.slice(0, 60), r.status === 403);
    }
    const bad = await rawPost(ctx.B + "/plan", base, "{not json");
    check("broken JSON body", "400 with a plain message", bad.status + " " + bad.body.slice(0, 80), bad.status === 400 && !/SyntaxError|at /.test(bad.body));
  });

  await step("backend restart", "data kept", async () => {
    const before = await ctx.adminApi.desk();
    const log = await ctx.restartBackend();
    const old = await ctx.adminApi.get("/desk");
    check("after restart: old session ends (sessions are in memory)", "401, sign in again", old.status, old.status === 401);
    await ctx.adminApi.login(ctx.admin.mobile, ctx.admin.pass);
    counterApi = await apiAs(ctx, "Counter");
    const after = await ctx.adminApi.desk();
    const same = after.orders.length === before.orders.length && JSON.stringify(after.orders.find((o) => o.no === ctx.orders.special)?.history) === JSON.stringify(before.orders.find((o) => o.no === ctx.orders.special)?.history);
    check("backend restart keeps the data", `${before.orders.length} orders, same content`, `${after.orders.length} orders, ${same ? "same content" : "DIFFERENT"} · ${log.trim().split("\n").pop()}`, same);
  });

  await step("network lost while saving", "no duplicate", async () => {
    const page = await loginAs(ctx, "Counter");
    const fillForm = async (n) => {
      await page.goto(ctx.F + "/orders/new");
      await page.selectOption("#order-type", "beads");
      await page.getByText("Calculated by the server from shop hours").waitFor({ timeout: 15000 });
      await page.getByPlaceholder("Search existing customer...").fill("TEST-Net Customer");
      await page.fill("#mobile-number", "9000000380");
      await page.fill("#purity", "75");
      await page.fill("#approx-weight", "1");
      await page.fill("#order-notes", `TEST- network ${n} ${RUN}`);
      await page.locator("input[type=file]").setInputFiles(testPng(110 + n).file);
    };
    const RUN = Date.now().toString(36);
    const count = async (n = 1) => (await counterApi.desk()).orders.filter((o) => o.notes === `TEST- network ${n} ${RUN}`).length;
    // A user presses Save again only once the button is back to “Save”.
    const idle = async () => page.getByRole("button", { name: "Save", exact: true }).and(page.locator(":enabled")).waitFor({ timeout: 60000 }).catch(() => {});
    // 1) The request never reaches the server.
    const bookLog = [];
    page.on("requestfinished", async (r) => {
      if (!r.url().includes("/action/orders.book")) return;
      try {
        const res = await r.response();
        bookLog.push(`answered ${res?.status()} ${((await res?.text().catch(() => "")) || "").slice(0, 80)}`);
      } catch {}
    });
    const T0 = Date.now();
    page.on("request", (r) => r.url().includes("/action/orders.book") && bookLog.push(`sent@${Math.round((Date.now() - T0) / 1000)}s`));
    page.on("requestfailed", (r) => r.url().includes("/action/orders.book") && bookLog.push("failed " + r.failure()?.errorText));
    await fillForm(1);
    await page.route("**/action/orders.book", (r) => r.abort("internetdisconnected"));
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const t1 = await toastText(page, 10000);
    await page.unroute("**/action/orders.book");
    await idle();
    const c1 = await count();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const t1b = await toastText(page, 15000);
    await page.waitForTimeout(1500);
    for (let i = 0; i < 45 && (await count()) === c1; i++) await page.waitForTimeout(1000);
    bookLog.push(`button “${await page.getByRole("button", { name: /^(Save|Saving…)$/ }).first().innerText().catch(() => "?")}”@${Math.round((Date.now() - T0) / 1000)}s`);
    const c1b = await count();
    const errs = (await page.locator('[id$="-error"]').allInnerTexts().catch(() => [])).filter(Boolean).join(" | ");
    const ok1 = c1 === 0 && c1b === 1 && !!t1;
    check("network off before the server: error shown, retry saves once", "message, 0 then 1 order", `toast “${t1}”, orders ${c1} → ${c1b}; retry toast “${t1b}”; requests: ${bookLog.join(" / ")}${errs ? "; field errors: " + errs : ""}`, ok1, ok1 ? "" : await screenshot(page, "p12-network-retry"));
    // 2) The server saves, but the reply is lost; the user presses Save again.
    await fillForm(2);
    await page.route("**/action/orders.book", async (r) => {
      await r.fetch();
      await r.abort("internetdisconnected");
    });
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const t2 = await toastText(page, 15000);
    await page.unroute("**/action/orders.book");
    await idle();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    for (let i = 0; i < 45 && (await count(2)) < 2; i++) await page.waitForTimeout(1000);
    const c2 = await count(2);
    check("reply lost after the server saved, then Save again → still one order", "1 order (same request id reused)", `toast “${t2}”, orders with this form: ${c2}${c2 > 1 ? " (duplicate: the retry is sent with a new request id)" : ""}`, c2 === 1, c2 === 1 ? "" : await screenshot(page, "p12-network-duplicate"));
    await page.context().close();
  });
}
