// Part 3 — Booking as Counter (browser), with server and independent date checks.
import { addWorkingMinutes, check, nowIst, rec, screenshot, step, uid } from "../lib.mjs";
import { apiAs, loginAs, testPng, toastText } from "./ui.mjs";

const TYPES = ["gold", "beads", "silver", "retail", "wholesale"];
const dmyToIso = (s) => s.split("-").reverse().join("-");
const errText = async (page, id) => (await page.locator("#" + id).innerText({ timeout: 1500 }).catch(() => "")).trim();

/** Fills the New Order form. */
async function fill(page, o) {
  if (o.type) await page.selectOption("#order-type", o.type);
  if (o.kind) await page.selectOption("#order-status", o.kind);
  if (o.name !== undefined) await page.getByPlaceholder("Search existing customer...").fill(o.name);
  if (o.mobile !== undefined) await page.fill("#mobile-number", o.mobile);
  if (o.touch !== undefined) await page.fill("#purity", o.touch);
  if (o.weight !== undefined) await page.fill("#approx-weight", o.weight);
  if (o.advance !== undefined) await page.fill("#advance-amount", o.advance);
  if (o.charges !== undefined) await page.fill("#charges-amount", o.charges);
  if (o.notes !== undefined) await page.fill("#order-notes", o.notes);
  if (o.metal) await page.getByRole("radiogroup", { name: "Metal Colour" }).getByRole("radio", { name: o.metal }).click();
  if (o.owner) await page.getByRole("radiogroup", { name: "Whose Metal" }).getByRole("radio", { name: o.owner }).click();
  if (o.item) await page.selectOption("#wholesale-item", o.item);
  if (o.photo) await page.locator("input[type=file]").setInputFiles(o.photo);
}
/** Clicks Save and returns the new order number from the toast (or "" + the toast text). */
async function save(page, { dbl = false } = {}) {
  const btn = page.getByRole("button", { name: "Save", exact: true });
  if (dbl) await btn.dblclick();
  else await btn.click();
  const t = await toastText(page, 20000);
  return { no: /Order (JW\d+) saved/.exec(t)?.[1] ?? "", toast: t };
}
async function openForm(page, ctx, type) {
  await page.goto(ctx.F + "/orders/new");
  await page.locator("#order-type").waitFor();
  if (type) await page.selectOption("#order-type", type);
  await page.getByText("Calculated by the server from shop hours").waitFor({ timeout: 15000 });
}

export async function run(ctx) {
  const page = await loginAs(ctx, "Counter");
  const counter = await apiAs(ctx, "Counter");
  const numbers = [];
  ctx.orders.byType = {};

  for (const [i, type] of TYPES.entries()) {
    await step("book " + type, "booked", async () => {
      await openForm(page, ctx, type);
      const d0 = await counter.desk();
      const t = d0.settings.types.find((x) => x.id === type);
      const shown = dmyToIso(await page.inputValue("#delivery-date"));
      const plan = (await counter.post("/plan", { type })).data;
      const mins = t.route.reduce((s, r) => s + (r.mins || d0.settings.processes.find((p) => p.id === r.id).mins), 0);
      const independent = addWorkingMinutes(nowIst(), t.target || mins, d0.settings.calendar).slice(0, 10);
      check(`${type}: delivery date before saving`, "UI = server /plan = independent calculation", `UI ${shown}, server ${plan.due.slice(0, 10)}, independent ${independent}`, shown === plan.due.slice(0, 10) && shown === independent);

      const timeline = await page.locator('[aria-label="Process Timeline Preview"]').innerText();
      const hasFactory = /Factory/.test(timeline);
      if (type === "gold") check("Gold Casting has no Factory stage (UI timeline)", "no Factory", hasFactory ? "Factory shown" : "no Factory", !hasFactory);
      const itemVisible = await page.locator("#wholesale-item").count();
      check(`${type}: item field only for wholesale`, type === "wholesale" ? "visible" : "hidden", itemVisible ? "visible" : "hidden", !!itemVisible === (type === "wholesale"));

      const name = `TEST-Cust ${type}`;
      const mobile = "90000003" + String(10 + i);
      await fill(page, {
        name,
        mobile,
        touch: "91.60",
        weight: "12.345",
        advance: "1500.50",
        charges: "250",
        notes: `TEST- booking ${type}`,
        metal: type === "silver" ? undefined : "Rose Gold",
        owner: "IJPL Metal",
        item: type === "wholesale" ? { label: "TEST-Item Ring" } : undefined,
        photo: testPng(i + 1).file,
      });
      await page.waitForTimeout(1500);
      const risk = (await page.locator('[aria-label="Delivery Risk Check"]').innerText().catch(() => "")).trim();
      check(`${type}: risk check appears`, "Delivery Risk Check card with an estimate", risk.replace(/\s+/g, " ").slice(0, 140), risk.length > 25 && !/Enter the purity and weight/.test(risk));
      if (i === 0) {
        await page.fill("#approx-weight", "950");
        await page.waitForTimeout(2000);
        const risk2 = (await page.locator('[aria-label="Delivery Risk Check"]').innerText().catch(() => "")).trim();
        // The estimate learns only from ≥3 similar delivered orders; without them it shows the plan,
        // so a weight change cannot alter it on a fresh test schema.
        rec("risk check updates when the form changes", "different estimate for 950 g (needs ≥3 similar delivered orders)", (risk2 === risk ? "unchanged (no delivered history to learn from): " : "updated: ") + risk2.replace(/\s+/g, " ").slice(0, 100), risk2 !== risk ? true : null);
        await page.fill("#approx-weight", "12.345");
      }
      const { no, toast } = await save(page);
      numbers.push(no);
      ctx.orders.byType[type] = no;
      const o = no && (await counter.order(no));
      const ok =
        o &&
        o.name === name &&
        o.mobile === mobile &&
        o.grams === 12345 &&
        o.touch === 9160 &&
        o.advance === 150050 &&
        o.charges === 25000 &&
        o.notes === `TEST- booking ${type}` &&
        o.owner === "IJPL" &&
        o.metal === (type === "silver" ? "Silver" : "Rose gold") &&
        !!o.photo &&
        (type !== "wholesale" || o.itemName === "TEST-Item Ring");
      check(
        `${type}: booked with all fields saved`,
        "name, mobile, 12.345 g, 91.60, advance 1500.50, charges 250, notes, metal, IJPL, photo",
        o ? `${no}: ${o.name}, ${o.mobile}, ${o.grams} mg, ${o.touch}, adv ${o.advance}, chg ${o.charges}, ${o.metal}, ${o.owner}, photo ${o.photo ? "yes" : "no"}, item “${o.itemName}”` : "not saved · " + toast,
        ok,
        ok ? "" : await screenshot(page, "p3-book-" + type),
      );
      if (o) {
        check(`${type}: saved delivery date = date shown`, shown, o.due, o.due.slice(0, 10) === shown);
        if (i === 0) check("unedited date is the server's own calculation", "due = scheduled (route plan at booking time)", `due ${o.due}, scheduled ${o.scheduled}`, o.due === o.scheduled);
        if (type !== "gold") check(`${type}: route includes Factory`, "Factory in the stages", o.steps.map((s) => s.label).join(", "), o.steps.some((s) => s.label === "Factory"));
        if (type === "gold") check("Gold Casting has no Factory stage (saved order)", "CAD, CAM, Wax, Casting", o.steps.map((s) => s.label).join(", "), !o.steps.some((s) => s.label === "Factory"));
        const c = (await counter.desk()).people.find((p) => p.kind === "Customer" && p.mobile === mobile);
        if (i === 0) check("new customer is auto-created", "in customer master", c ? c.name + " · " + c.mobile : "missing", c?.name === name);
      }
    }, page);
  }

  // Wholesale without an item: the type says "needs item".
  await step("wholesale without item", "blocked", async () => {
    await openForm(page, ctx, "wholesale");
    await fill(page, { name: "TEST-Cust wholesale", mobile: "9000000314", touch: "91.60", weight: "5", photo: testPng(20).file });
    const { no, toast } = await save(page);
    if (no) numbers.push(no);
    check("wholesale order without an item is blocked", "error (type is “Wholesale (needs item)”)", no ? `saved as ${no} with no item` : toast || "blocked", !no, no ? await screenshot(page, "p3-wholesale-no-item") : "");
    const itemErr = await page.locator("#wholesale-item-error").innerText().catch(() => "");
    rec("wholesale without item: message on the Item field (UI)", "“Select a wholesale item”", itemErr || "(no field message)", !!itemErr);
    const dW = await counter.desk();
    const rW = await counter.act("orders.book", { version: dW.version, type: "wholesale", kind: "New", name: "TEST-Cust wholesale", mobile: "9000000314", weight: "5", touch: "91.6", owner: "Customer", image: testPng(21).dataUrl });
    check("wholesale order without an item is refused (API)", "400", rW.status + " " + (rW.data.error ?? rW.data.id), rW.status === 400);
    if (no) ctx.orders.wholesaleNoItem = no;
  }, page);

  // Required fields and invalid values (UI).
  await step("required fields", "each one blocked", async () => {
    await openForm(page, ctx, "retail");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.waitForTimeout(500);
    const errs = {};
    for (const id of ["customer-name-error", "mobile-error", "purity-error", "weight-error", "photo-error"]) errs[id] = await errText(page, id);
    const name = (await page.locator('[aria-invalid=true]').count()) > 0;
    const allText = await page.locator("form[novalidate]").innerText();
    const want = ["Enter the customer name", "Enter the mobile number", "Enter the purity", "Enter the approximate weight", "Add a design photo"];
    for (const w of want) check("required: " + w, "error shown, nothing saved", allText.includes(w) ? "shown" : "missing", allText.includes(w), allText.includes(w) ? "" : await screenshot(page, "p3-required"));
    check("required fields: page stays on New Order", "/orders/new", new URL(page.url()).pathname, page.url().includes("/orders/new") && name);
  }, page);

  const invalid = [
    ["mobile 5 digits", { mobile: "90000" }, "Enter a 10-digit mobile number"],
    ["purity above 100", { touch: "101" }, "Purity must be between"],
    ["purity 3 decimals", { touch: "83.555" }, "Use up to 2 decimals"],
    ["weight 0", { weight: "0" }, "Weight must be more than 0"],
    ["weight 4 decimals", { weight: "1.2345" }, "Use up to 3 decimals"],
    ["advance text", { advance: "abc" }, ""],
    ["notes over 400 characters", { notes: "TEST-" + "x".repeat(420) }, "under 400"],
    ["weight negative", { weight: "-5" }, "Use up to 3 decimals"],
    ["purity 0", { touch: "0" }, "Purity must be between"],
    ["non-image file", { photo: { name: "TEST-notes.txt", mimeType: "text/plain", buffer: Buffer.from("TEST- not an image") } }, "Use a JPEG, PNG or WebP photo"],
    ["photo over 6 MB", { photo: { name: "TEST-big.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(6.5 * 1024 * 1024, 1) } }, "below 6 MB"],
  ];
  for (const [label, values, msg] of invalid) {
    await step("invalid: " + label, "blocked", async () => {
      await openForm(page, ctx, "retail");
      await fill(page, { name: "TEST-Invalid", mobile: "9000000399", touch: "91.6", weight: "10", photo: testPng(30).file, ...values });
      const before = (await counter.desk()).orders.length;
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await page.waitForTimeout(1200);
      const after = (await counter.desk()).orders.length;
      const text = await page.locator("form[novalidate]").innerText();
      const notesLen = label.startsWith("notes") ? (await page.inputValue("#order-notes")).length : 0;
      const blocked = after === before;
      check("invalid value blocked: " + label, msg ? "error “" + msg + "…”, not saved" : "error, not saved", (blocked ? "not saved" : "SAVED") + (msg && text.includes(msg) ? ", message shown" : notesLen ? `, field holds ${notesLen} chars` : ", no message"), blocked, blocked ? "" : await screenshot(page, "p3-invalid-" + label));
    }, page);
  }

  // Invalid values straight to the API (server-side validation).
  await step("API validation", "400s", async () => {
    const d = await counter.desk();
    const base = { version: d.version, type: "retail", kind: "New", name: "TEST-API", mobile: "9000000398", weight: "1", touch: "91.6", owner: "Customer", image: testPng(31).dataUrl };
    const cases = [
      ["no photo", { image: undefined }],
      ["touch 0", { touch: "0" }],
      ["touch 100.01", { touch: "100.01" }],
      ["weight 0", { weight: "0" }],
      ["mobile 9 digits", { mobile: "900000039" }],
      ["notes 401 chars", { notes: "x".repeat(401) }],
      ["metal unknown", { metal: "Platinum" }],
      ["owner missing", { owner: undefined }],
      ["archived type", { type: ctx.ids.testType ?? "nope" }],
      ["item on a non-wholesale type", { item: ctx.ids.item1 }],
      ["old settings version", { version: d.version - 1 }],
      ["past delivery date", { due: "2024-01-01T12:00" }],
      ["fake photo bytes", { image: "data:image/png;base64," + Buffer.from("not a png").toString("base64") }],
      ["type missing", { type: undefined }],
      ["New/Repeat missing", { kind: undefined }],
      ["name missing", { name: undefined }],
      ["weight negative", { weight: "-5" }],
      ["weight 4 decimals", { weight: "1.2345" }],
    ];
    for (const [label, change] of cases) {
      const body = { ...base, ...change };
      for (const k of Object.keys(body)) if (body[k] === undefined) delete body[k];
      const r = await counter.act("orders.book", body);
      check("API rejects booking: " + label, "400", r.status + " " + (r.data.error ?? r.data.id), r.status === 400);
    }
    ctx.orders.afterRejects = (await counter.desk()).orders.length;
  });

  // Manual delivery date and a past date.
  await step("manual date", "saved exactly", async () => {
    await openForm(page, ctx, "gold");
    const calc = dmyToIso(await page.inputValue("#delivery-date"));
    await page.getByRole("button", { name: "Edit delivery date" }).click();
    const target = new Date(Date.parse(calc) + 5 * 86400000).toISOString().slice(0, 10);
    await page.fill("#delivery-date", target);
    await fill(page, { name: "TEST-Cust manual", mobile: "9000000320", touch: "75", weight: "3.5", photo: testPng(40).file });
    const { no, toast } = await save(page);
    numbers.push(no);
    ctx.orders.manual = no;
    const o = no && (await counter.order(no));
    const close = String((await counter.desk()).settings.calendar.close).padStart(2, "0");
    check("manual delivery date saved exactly", `${target}T${close}:00 (date picked, shop closing time)`, o ? `due ${o.due}, original ${o.original}, scheduled ${o.scheduled}` : toast, o?.due === `${target}T${close}:00`);

    await openForm(page, ctx, "gold");
    await page.getByRole("button", { name: "Edit delivery date" }).click();
    const yesterday = new Date(Date.parse(nowIst() + "Z") - 86400000).toISOString().slice(0, 10);
    await page.fill("#delivery-date", yesterday);
    await fill(page, { name: "TEST-Cust manual", mobile: "9000000320", touch: "75", weight: "3.5", photo: testPng(41).file });
    const before = (await counter.desk()).orders.length;
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.waitForTimeout(1200);
    const msg = await errText(page, "delivery-note");
    const after = (await counter.desk()).orders.length;
    check("past delivery date rejected (UI)", "“Delivery cannot be before the order date”, not saved", `${msg || "(no message)"}, ${after === before ? "not saved" : "SAVED"}`, after === before && /cannot be before/.test(msg), after === before ? "" : await screenshot(page, "p3-past-date"));
  }, page);

  // Customer search, same mobile with another name.
  await step("customer search", "fills fields", async () => {
    await openForm(page, ctx, "beads");
    await page.getByPlaceholder("Search existing customer...").fill("TEST-Cust gold");
    await page.waitForTimeout(500);
    const exactList = await page.getByRole("listbox").getByRole("option").count();
    const exactMobile = await page.inputValue("#mobile-number");
    check("customer search: typing the full exact name", "suggestion offered or mobile filled", `${exactList} suggestions, mobile “${exactMobile}” (badge says “Existing customer”)`, exactList > 0 || !!exactMobile, exactList || exactMobile ? "" : await screenshot(page, "p3-exact-name"));
    await page.getByPlaceholder("Search existing customer...").fill("TEST-Cust gol");
    await page.getByRole("listbox").getByRole("option").first().waitFor();
    await page.getByPlaceholder("Search existing customer...").press("Enter");
    const mobile = await page.inputValue("#mobile-number");
    const status = await page.getByText("Existing customer").count();
    check("customer search fills name + mobile", "mobile 9000000310, “Existing customer”", `${mobile}, ${status ? "Existing customer" : "no badge"}`, mobile.replace(/\D/g, "").endsWith("9000000310") && status > 0);
    await page.getByPlaceholder("Search existing customer...").fill("TEST-Someone Else");
    await page.keyboard.press("Escape");
    await fill(page, { touch: "75", weight: "2", photo: testPng(42).file });
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.waitForTimeout(800);
    const err = await errText(page, "mobile-error");
    check("same mobile, different name → message (UI)", "“This mobile belongs to TEST-Cust gold…”", err || "(no message)", /belongs to/.test(err), /belongs to/.test(err) ? "" : await screenshot(page, "p3-same-mobile"));
    const d = await counter.desk();
    const r = await counter.act("orders.book", { version: d.version, type: "beads", kind: "New", name: "TEST-Someone Else", mobile: "9000000310", weight: "1", touch: "75", owner: "Customer", image: testPng(43).dataUrl });
    check("same mobile, different name → refused (API)", "400 “Mobile already in the customer master…”", r.status + " " + r.data.error, r.status === 400);
  }, page);

  // Repeat order: reuse the photo; reason required.
  await step("repeat order", "photo reused, reason required", async () => {
    const original = ctx.orders.byType.gold;
    await openForm(page, ctx, "gold");
    await page.getByPlaceholder("Search existing customer...").fill("TEST-Cust gol");
    await page.getByRole("listbox").getByRole("option").first().waitFor();
    await page.getByPlaceholder("Search existing customer...").press("Enter");
    await page.selectOption("#order-status", "Repeat");
    await page.waitForTimeout(300);
    const opts = await page.locator("#repeat-of option").allInnerTexts();
    await page.selectOption("#repeat-of", { value: original }).catch(() => {});
    await fill(page, { touch: "91.6", weight: "4" });
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.waitForTimeout(800);
    const reasonErr = await errText(page, "repeat-reason-error");
    check("repeat order: reason required (UI)", "“Record why this work is repeated”", reasonErr || "(no message)", /Record why/.test(reasonErr));
    const reused = await page.getByText("Reusing the design photo of " + original).count();
    check("repeat order: old photo offered for reuse (UI)", "“Reusing the design photo of …”", reused ? "shown" : `not shown (options: ${opts.join(" | ")})`, reused > 0);
    await page.fill("#repeat-reason", "TEST- customer wants a second piece");
    const { no, toast } = await save(page);
    numbers.push(no);
    ctx.orders.repeat = no;
    const o = no && (await counter.order(no));
    const orig = await counter.order(original);
    check("repeat order: saved with the original photo (no new upload)", "same photo id as " + original, o ? `${no}: kind ${o.kind}, repeat ${o.repeat}, photo ${o.photo === orig.photo ? "same" : "different"}, reason “${o.reason}”` : toast, o && o.photo === orig.photo && o.kind === "Repeat" && o.repeat === original);
    const r = await counter.act("orders.book", { version: (await counter.desk()).version, type: "gold", kind: "Repeat", repeat: original, name: orig.name, mobile: orig.mobile, weight: "1", touch: "75", owner: "Customer" });
    check("repeat order without reason refused (API)", "400 “Record why this work is repeated”", r.status + " " + r.data.error, r.status === 400);
  }, page);

  // Double-click on Save creates one order.
  await step("double-click save", "one order", async () => {
    await openForm(page, ctx, "silver");
    await fill(page, { name: "TEST-Cust double", mobile: "9000000330", touch: "92.5", weight: "8", photo: testPng(50).file });
    const before = (await counter.desk()).orders.length;
    const { no } = await save(page, { dbl: true });
    await page.waitForTimeout(3000);
    const after = (await counter.desk()).orders.filter((o) => o.name === "TEST-Cust double").length;
    numbers.push(no);
    ctx.orders.double = no;
    check("double-click on Save creates one order (UI)", "exactly 1 order", `${after} order(s), total ${before} → ${(await counter.desk()).orders.length}`, after === 1);
    const d = await counter.desk();
    const req = uid();
    const body = { version: d.version, type: "silver", kind: "New", name: "TEST-Cust double", mobile: "9000000330", weight: "1", touch: "92.5", owner: "Customer", image: testPng(51).dataUrl };
    const [a, b] = await Promise.all([counter.act("orders.book", body, req), counter.act("orders.book", body, req)]);
    const again = await counter.act("orders.book", body, req);
    const n = (await counter.desk()).orders.filter((o) => o.name === "TEST-Cust double").length;
    check("same request id sent twice → one order (API)", "same number, +1 order", `${a.status}/${b.status}/${again.status}: ${a.data.id ?? a.data.error} / ${b.data.id ?? b.data.error} / ${again.data.id}, orders now ${n}`, n === 2 && again.data.id && (a.data.id === again.data.id || b.data.id === again.data.id));
    ctx.orders.apiDouble = again.data.id;
  }, page);

  // Order numbers in sequence.
  await step("order numbers", "in sequence", async () => {
    const all = (await counter.desk()).orders.map((o) => Number(o.no.slice(2))).sort((a, b) => a - b);
    const gaps = all.filter((n, i) => i && n !== all[i - 1] + 1).map((n, i) => n);
    check("order numbers stay in sequence (no gaps)", "JW24001, JW24002, … with no gaps", `${all.length} orders, JW${all[0]}…JW${all.at(-1)}${gaps.length ? ", gaps before: " + gaps.map((g) => "JW" + g).join(", ") : ""}`, !gaps.length);
  });

  rec("console errors during Part 3", "none", page.errors.length ? page.errors.slice(0, 3).join(" | ") : "none", !page.errors.filter((e) => !/40[0-9]/.test(e)).length);
  await page.context().close();
}
