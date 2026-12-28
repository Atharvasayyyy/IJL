// Part 2 — Masters & settings (Admin, browser + API checks against the server's data).
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, check, notTested, rec, screenshot, step } from "../lib.mjs";
import { loginAs, saveSettingsUI, toastText } from "./ui.mjs";

const DIALOG = "[aria-labelledby=master-dialog-title]";
const BACKUP = join(ROOT, "settings-backup.json");

/** Saves the current settings once, before anything changes them. */
export async function backupSettings(ctx) {
  if (existsSync(BACKUP)) return;
  const d = await ctx.adminApi.desk();
  writeFileSync(BACKUP, JSON.stringify({ schema: ctx.schema, version: d.version, settings: d.settings }, null, 2));
}

async function saveContact(page, kind, { name, mobile, company = "", city = "" }) {
  await page.getByRole("button", { name: "Add New" }).click();
  await page.fill("#m-name", name);
  if (company) await page.fill("#m-company", company);
  await page.fill("#m-mobile", mobile);
  if (city) await page.fill("#m-city", city);
  await page.locator(DIALOG + " button[type=submit]").click();
}
const person = async (ctx, kind, name) => (await ctx.adminApi.desk()).people.find((p) => p.kind === kind && p.name === name);

export async function run(ctx) {
  await backupSettings(ctx);
  rec("settings backed up first", "tests/settings-backup.json written", existsSync(BACKUP) ? "written" : "missing", existsSync(BACKUP));
  const page = await loginAs(ctx, "Admin");

  // ── Customers ──
  await step("customer add/edit/archive/search", "works", async () => {
    await page.goto(ctx.F + "/masters/customers");
    await saveContact(page, "Customer", { name: "TEST-Cust Asha", mobile: "9000000101", company: "TEST-Co", city: "TestCity" });
    await page.locator(DIALOG).waitFor({ state: "hidden" });
    let c = await person(ctx, "Customer", "TEST-Cust Asha");
    check("customer add (UI)", "saved in database", c ? `${c.name} · ${c.mobile} · ${c.city}` : "not found", c?.mobile === "9000000101");
    ctx.ids.cust1 = c?.id;

    await page.getByRole("button", { name: "Edit TEST-Cust Asha" }).click();
    await page.fill("#m-name", "TEST-Cust Asha Edited");
    await page.fill("#m-city", "TestTown");
    await page.locator(DIALOG + " button[type=submit]").click();
    await page.locator(DIALOG).waitFor({ state: "hidden" });
    c = await person(ctx, "Customer", "TEST-Cust Asha Edited");
    check("customer edit (UI)", "name + city updated", c ? `${c.name} · ${c.city}` : "not found", c?.city === "TestTown");

    await page.getByPlaceholder(/Search customers/).fill("Asha Edited");
    const rows = await page.locator("tbody tr").count();
    const visible = await page.getByText("TEST-Cust Asha Edited").count();
    check("customer search (UI)", "matching row shown", `${rows} row(s), match ${visible ? "shown" : "missing"}`, visible > 0);
    await page.getByPlaceholder(/Search customers/).fill("");

    // Duplicate mobile.
    await saveContact(page, "Customer", { name: "TEST-Cust Dup", mobile: "9000000101" });
    const err = (await page.locator("#m-mobile-error").innerText().catch(() => "")).trim();
    check("duplicate customer mobile rejected (UI)", "error under mobile", err || "(no error)", /already belongs/.test(err), err ? "" : await screenshot(page, "p2-dup-mobile"));
    await page.keyboard.press("Escape");
    const api = await ctx.adminApi.act("directory.save", { kind: "Customer", name: "TEST-Cust Dup", mobile: "9000000101", active: 1 });
    check("duplicate customer mobile rejected (API)", "400 “This record already exists”", api.status + " " + api.data.error, api.status === 400);

    // Archive.
    await page.getByRole("button", { name: "Delete TEST-Cust Asha Edited" }).click();
    await page.locator(DIALOG + " button[type=submit]").click();
    await page.waitForTimeout(1500);
    c = await person(ctx, "Customer", "TEST-Cust Asha Edited");
    const gone = !(await page.locator("tbody").getByText("TEST-Cust Asha Edited").count());
    check("customer archive (UI)", "active 0, hidden from list", `active ${c?.active}, ${gone ? "hidden" : "still listed"}`, c && !c.active && gone);

    // Restore: no restore button in the UI — check the screen, then the API.
    const restoreBtn = await page.getByRole("button", { name: /Restore/i }).count();
    check("customer restore (UI)", "a way to restore archived customers", restoreBtn ? "restore control found" : "no restore button / archived view", restoreBtn > 0, restoreBtn ? "" : await screenshot(page, "p2-no-restore"));
    const r = await ctx.adminApi.act("directory.save", { id: c.id, kind: "Customer", name: c.name, mobile: c.mobile, city: c.city, company: c.company, active: 1 });
    c = await person(ctx, "Customer", "TEST-Cust Asha Edited");
    check("customer restore (API)", "active 1", r.status + ", active " + c?.active, r.status === 200 && c?.active === 1);
  }, page);

  // ── Karigars ──
  await step("karigars", "2 added, edited, archived", async () => {
    await page.goto(ctx.F + "/masters/karigars");
    for (const [i, mob] of [["1", "9000000201"], ["2", "9000000202"]]) {
      await saveContact(page, "Karigar", { name: "TEST-Karigar " + i, mobile: mob, company: "TEST-Bench" });
      await page.locator(DIALOG).waitFor({ state: "hidden" });
    }
    const k1 = await person(ctx, "Karigar", "TEST-Karigar 1"),
      k2 = await person(ctx, "Karigar", "TEST-Karigar 2");
    check("2 karigars added (UI)", "both saved", [k1?.name, k2?.name].join(", "), k1 && k2);
    ctx.ids.karigar1 = k1?.id;
    ctx.ids.karigar2 = k2?.id;
    await page.getByRole("button", { name: "Edit TEST-Karigar 2" }).click();
    await page.fill("#m-city", "TEST-Zaveri");
    await page.locator(DIALOG + " button[type=submit]").click();
    await page.locator(DIALOG).waitFor({ state: "hidden" });
    check("karigar edit (UI)", "city saved", (await person(ctx, "Karigar", "TEST-Karigar 2"))?.city, (await person(ctx, "Karigar", "TEST-Karigar 2"))?.city === "TEST-Zaveri");
    // Archive a third one (the two above are used in production tests).
    await saveContact(page, "Karigar", { name: "TEST-Karigar Spare", mobile: "9000000203" });
    await page.locator(DIALOG).waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "Delete TEST-Karigar Spare" }).click();
    await page.locator(DIALOG + " button[type=submit]").click();
    await page.waitForTimeout(1500);
    const sp = await person(ctx, "Karigar", "TEST-Karigar Spare");
    check("karigar archive (UI)", "active 0", "active " + sp?.active, sp && !sp.active);
    ctx.ids.karigarSpare = sp?.id;
  }, page);

  // ── Items ──
  await step("items", "2 added, edited, archived", async () => {
    await page.goto(ctx.F + "/masters/items");
    const cats = await page.locator("#item-category option").allInnerTexts().catch(() => []);
    for (const n of ["TEST-Item Ring", "TEST-Item Chain"]) {
      await page.getByRole("button", { name: "Add New" }).click();
      await page.fill("#item-name", n);
      await page.selectOption("#item-category", { index: 1 });
      await page.locator(DIALOG + " button[type=submit]").click();
      await page.locator(DIALOG).waitFor({ state: "hidden" });
    }
    const i1 = await person(ctx, "Item", "TEST-Item Ring"),
      i2 = await person(ctx, "Item", "TEST-Item Chain");
    check("2 items added (UI)", "both saved with a category", [i1, i2].map((i) => i && i.name + " (" + i.category + ")").join(", "), i1?.category && i2?.category);
    ctx.ids.item1 = i1?.id;
    ctx.ids.item2 = i2?.id;
    await page.getByRole("button", { name: "Edit TEST-Item Chain" }).click();
    await page.fill("#item-name", "TEST-Item Chain Edited");
    await page.locator(DIALOG + " button[type=submit]").click();
    await page.locator(DIALOG).waitFor({ state: "hidden" });
    check("item edit (UI)", "renamed", (await person(ctx, "Item", "TEST-Item Chain Edited"))?.name ?? "not found", !!(await person(ctx, "Item", "TEST-Item Chain Edited")));
    await page.getByRole("button", { name: "Delete TEST-Item Chain Edited" }).click();
    await page.locator(DIALOG + " button[type=submit]").click();
    let a = await person(ctx, "Item", "TEST-Item Chain Edited");
    for (let i = 0; i < 20 && a?.active; i++) {
      await page.waitForTimeout(1000);
      a = await person(ctx, "Item", "TEST-Item Chain Edited");
    }
    check("item archive (UI)", "active 0", "active " + a?.active, a && !a.active);
    const dup = await ctx.adminApi.act("directory.save", { kind: "Item", name: "test-item ring", category: "Rings", active: 1 });
    check("duplicate item name (any case) rejected (API)", "400", dup.status + " " + dup.data.error, dup.status === 400);
  }, page);

  // ── Processes ──
  await step("processes", "add, rename, delete rules", async () => {
    await page.goto(ctx.F + "/masters/processes");
    await page.getByRole("button", { name: "Add stage" }).click();
    const n = await page.locator('input[aria-label^="Stage "][aria-label$=" name"]').count();
    await page.locator(`input[aria-label="Stage ${n} name"]`).fill("TEST-Stage");
    let t = await saveSettingsUI(page);
    let s = (await ctx.adminApi.desk()).settings;
    const added = s.processes.find((p) => p.label === "TEST-Stage");
    check("process add (UI)", "saved", added ? `${added.id} · ${added.mins} min · toast “${t}”` : "not saved · " + t, !!added);
    ctx.ids.testStage = added?.id;

    await page.locator(`input[aria-label="Stage ${n} name"]`).fill("TEST-Stage Renamed");
    await saveSettingsUI(page);
    s = (await ctx.adminApi.desk()).settings;
    check("process rename (UI)", "label changed, id kept", s.processes.find((p) => p.id === added?.id)?.label, s.processes.find((p) => p.id === added?.id)?.label === "TEST-Stage Renamed");

    await page.getByRole("button", { name: "Delete stage CAD" }).click();
    const alert = (await page.locator('[role=alert]').first().innerText().catch(() => "")).trim();
    check("delete a stage in use is blocked (UI)", "message: used by order types", alert, /can't be deleted/.test(alert), /can't be deleted/.test(alert) ? "" : await screenshot(page, "p2-delete-used"));
    const d = await ctx.adminApi.desk();
    const bad = structuredClone(d.settings);
    bad.processes = bad.processes.filter((p) => p.id !== "p0");
    const r = await ctx.adminApi.act("settings.save", { settings: bad, version: d.version });
    check("delete a stage in use is blocked (API)", "400", r.status + " " + r.data.error, r.status === 400);

    await page.getByRole("button", { name: "Delete stage TEST-Stage Renamed" }).click();
    await page.locator(DIALOG + " button[type=submit]").click();
    await saveSettingsUI(page);
    s = (await ctx.adminApi.desk()).settings;
    check("delete the unused test stage (UI)", "removed", s.processes.some((p) => p.id === added?.id) ? "still there" : "removed", !s.processes.some((p) => p.id === added?.id));
  }, page);

  // ── Order types ──
  await step("order types", "duplicate, wholesale, reorder, override, total, archive", async () => {
    await page.goto(ctx.F + "/masters/order-types");
    await page.getByRole("button", { name: "Duplicate Gold Ready Retail", exact: true }).click();
    await page.fill("#type-name", "TEST-Type");
    const editor = page.locator('section[aria-label="Edit TEST-Type"]');
    await editor.waitFor();
    // Wholesale toggle on.
    await editor.getByRole("switch", { name: "Wholesale (needs item)" }).click();
    // Live total before/after an override.
    const total = page.getByTestId("route-total");
    const before = (await total.innerText()).trim();
    const firstInput = editor.locator('input[aria-label$="time for this type in days"], input[aria-label$="time for this type in hours"]').first();
    await firstInput.fill("5");
    await page.waitForTimeout(300);
    const after = (await total.innerText()).trim();
    check("order type: live total updates (UI)", "total changes when a stage time is overridden", `${before} → ${after}`, before !== after);
    // Reorder with the keyboard (dnd-kit): move the first stage down one place.
    const stagesBefore = await editor.locator("li[data-stage]").evaluateAll((els) => els.map((e) => e.dataset.stage));
    const handle = editor.getByRole("button", { name: "Drag to reorder " + stagesBefore[0] });
    await handle.focus();
    await page.keyboard.press("Space");
    await page.waitForTimeout(200);
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(200);
    await page.keyboard.press("Space");
    await page.waitForTimeout(400);
    const stagesAfter = await editor.locator("li[data-stage]").evaluateAll((els) => els.map((e) => e.dataset.stage));
    check("order type: reorder stages (UI)", "first stage moved down", `${stagesBefore.join(">")} → ${stagesAfter.join(">")}`, stagesAfter[1] === stagesBefore[0], stagesAfter[1] === stagesBefore[0] ? "" : await screenshot(page, "p2-reorder"));
    await saveSettingsUI(page);
    const s = (await ctx.adminApi.desk()).settings;
    const t = s.types.find((x) => x.label === "TEST-Type");
    ctx.ids.testType = t?.id;
    check(
      "order type: duplicate + wholesale + override + order saved",
      "TEST-Type saved, wholesale, override 5 days, new order",
      t ? `id ${t.id}, wholesale ${t.wholesale}, route ${t.route.map((r) => r.id + ":" + r.mins).join(" ")}` : "not saved",
      t && t.wholesale === true && t.route.some((r) => r.mins === 5 * 660) && t.route[1]?.id === s.types.find((x) => x.id === "retail").route[0].id,
    );

    // Archive the test type.
    await page.getByRole("button", { name: "Archive TEST-Type" }).click();
    await saveSettingsUI(page);
    const t2 = (await ctx.adminApi.desk()).settings.types.find((x) => x.id === ctx.ids.testType);
    check("order type: archive test type (UI)", "active false", "active " + t2?.active, t2?.active === false);

    // Archiving the last active type is blocked.
    const actives = (await ctx.adminApi.desk()).settings.types.filter((x) => x.active !== false);
    for (const a of actives) await page.getByRole("button", { name: "Archive " + a.label, exact: true }).click().catch(() => {});
    const note = (await page.locator('[role=alert]').first().innerText().catch(() => "")).trim();
    check("archiving the last active type is blocked (UI)", "“Keep at least one order type active.”", note, /Keep at least one/.test(note), /Keep at least one/.test(note) ? "" : await screenshot(page, "p2-last-type"));
    await page.getByRole("button", { name: "Discard" }).click();
    const d = await ctx.adminApi.desk();
    const none = structuredClone(d.settings);
    none.types.forEach((x) => (x.active = false));
    const r = await ctx.adminApi.act("settings.save", { settings: none, version: d.version });
    check("archiving the last active type is blocked (API)", "400 “Keep one active order type”", r.status + " " + r.data.error, r.status === 400 && /Keep one active/.test(r.data.error));
  }, page);

  // ── Settings page ──
  await step("settings persist / invalid / conflict", "works", async () => {
    await page.goto(ctx.F + "/settings");
    const day = (n) => new Date(Date.now() + 330 * 60000 + n * 86400000).toISOString().slice(0, 10);
    // Every setting on the page: hours, closed days, holiday, window, transfer limit, job card.
    await page.selectOption("#open", "9");
    await page.selectOption("#close", "20");
    await page.getByRole("button", { name: "Sat", exact: true }).click();
    await page.fill("#holiday", day(2));
    await page.getByRole("button", { name: "Add holiday" }).click();
    await page.fill("#horizon", "3");
    await page.fill("#handoff", "90");
    await page.fill("#header", "TEST-Header Workshop");
    await page.fill("#footer", "TEST-Footer text");
    await page.locator('input[name=format][value="Compact"]').check();
    const toast = await saveSettingsUI(page);
    await page.reload();
    await page.locator("#header").waitFor();
    const shown = {
      open: await page.inputValue("#open"),
      close: await page.inputValue("#close"),
      sat: await page.getByRole("button", { name: "Sat", exact: true }).getAttribute("aria-pressed"),
      holiday: (await page.locator('ul[aria-label="Holidays"]').innerText().catch(() => "")).includes(day(2).split("-").reverse().join("-")),
      horizon: await page.inputValue("#horizon"),
      handoff: await page.inputValue("#handoff"),
      header: await page.inputValue("#header"),
      footer: await page.inputValue("#footer"),
      compact: await page.locator('input[name=format][value="Compact"]').isChecked(),
    };
    const s1 = (await ctx.adminApi.desk()).settings;
    const okAll = shown.open === "9" && shown.close === "20" && shown.sat === "true" && shown.holiday && shown.horizon === "3" && shown.handoff === "90" && shown.header === "TEST-Header Workshop" && shown.footer === "TEST-Footer text" && shown.compact;
    check("all settings persist after reload (UI)", "09–20, Sat closed, holiday, 3 days, 90 min, header, footer, Compact", JSON.stringify(shown) + " · toast “" + toast + "”", okAll, okAll ? "" : await screenshot(page, "p2-settings-persist"));
    check("settings saved on the server", "same values", `open ${s1.calendar.open}, close ${s1.calendar.close}, off [${s1.calendar.off}], holidays [${s1.calendar.holidays}], horizon ${s1.horizon}, handoff ${s1.handoff}, format ${s1.format}`, s1.calendar.open === 9 && s1.calendar.close === 20 && s1.calendar.off.includes(6) && s1.calendar.holidays.includes(day(2)) && s1.horizon === 3 && s1.handoff === 90 && s1.format === "Compact");
    const v = shown.header;

    // Closing before opening.
    await page.selectOption("#open", "15");
    await page.selectOption("#close", "12");
    const calErr = await saveSettingsUI(page);
    const serverCal = (await ctx.adminApi.desk()).settings.calendar;
    check("closing before opening rejected (UI)", "error, not saved", `toast “${calErr}”, server ${serverCal.open}–${serverCal.close}`, serverCal.open === 9 && serverCal.close === 20 && !!calErr && !/saved/i.test(calErr), await screenshot(page, "p2-close-before-open"));
    await page.getByRole("button", { name: "Discard" }).click();

    await page.fill("#handoff", "0");
    const err = await saveSettingsUI(page);
    const invalid = await page.locator("#handoff").getAttribute("aria-invalid");
    const server = (await ctx.adminApi.desk()).settings.handoff;
    check("invalid transfer limit (0) rejected (UI)", "error shown, not saved", `toast “${err}”, aria-invalid ${invalid}, server handoff ${server}`, invalid === "true" && server !== 0, await screenshot(page, "p2-invalid-handoff"));
    await page.getByRole("button", { name: "Discard" }).click();
    const d = await ctx.adminApi.desk();
    const bad = structuredClone(d.settings);
    bad.calendar.close = bad.calendar.open;
    const r = await ctx.adminApi.act("settings.save", { settings: bad, version: d.version });
    check("invalid calendar (close = open) rejected (API)", "400", r.status + " " + r.data.error, r.status === 400);

    // Two tabs: both load, A saves, B saves → conflict message.
    const b = await page.context().newPage();
    await b.goto(ctx.F + "/settings");
    await b.locator("#footer").waitFor();
    await page.fill("#footer", "TEST-Footer A");
    await saveSettingsUI(page);
    await b.fill("#footer", "TEST-Footer B");
    const msg = await saveSettingsUI(b);
    const now = (await ctx.adminApi.desk()).settings.footer;
    check("settings version conflict in two tabs (UI)", "message “Someone else changed the settings…”, A's value kept", `toast “${msg}”, saved footer “${now}”`, /Someone else changed/.test(msg) && now === "TEST-Footer A", /Someone else changed/.test(msg) ? "" : await screenshot(b, "p2-conflict"));
    await b.close();
    // Settings for the booking tests: original values + two holidays in the next week + TEST header/footer.
    const bk = JSON.parse(readFileSync(BACKUP, "utf8")).settings;
    const dd = await ctx.adminApi.desk();
    const next = structuredClone(bk);
    next.types = dd.settings.types; // keep TEST-Type (archived)
    next.calendar.holidays = [...new Set([...next.calendar.holidays, day(1), day(3)])].sort();
    next.header = "TEST-Header Workshop";
    next.footer = "TEST-Footer text";
    next.format = "Full";
    const rr = await ctx.adminApi.act("settings.save", { settings: next, version: dd.version });
    rec("settings for the booking tests", "original hours + holidays " + day(1) + ", " + day(3), rr.status === 200 ? "saved" : rr.data.error, rr.status === 200);
  }, page);

  await page.context().close();
}
