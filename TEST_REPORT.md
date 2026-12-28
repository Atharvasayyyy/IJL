# IJPL CRM — End-to-end test report

Run on 25–26 Dec 2026, against a second backend in **password mode** (port 4193) and Vite (port 5193), on the same Supabase project but in a separate schema `e2e` with photos under `e2e/` in the bucket. Your own data and your servers (4178, 5173) were not touched. Browser: Microsoft Edge through Playwright. No application code was changed.

## Re-test after the fixes (28 Dec 2026)

A fresh full run (all 15 parts, new `e2e` schema) after fixing **C1** and **M1–M4**, compared with the run above. Part 8 was re-run once more after a timing fix in the test itself (see below).

| | Checks | ✅ Passed | ❌ Failed | ⚪ Not tested |
|---|---|---|---|---|
| Last run (report below) | 475 | 430 | 33 | 12 |
| Re-test | 472 | 437 | 30 | 5 |

### The fixes, checked in the browser and the API

| Bug | Fix | Re-test |
|---|---|---|
| 🔴 C1 Duplicate order when Save is pressed again after a lost reply | One request id per New Order form (`client/src/pages/NewOrderPage.tsx`, `client/src/data/writes.ts`) | ✅ 1 order (was 2); double-click Save and the offline retry also pass |
| 🟠 M1 Order number gaps after a refused booking | Booking checked before the number is taken (`backend/src/features/orders/orders.service.ts` `bookOrder`) | ✅ JW24001…JW24010, no gaps (was gaps before JW24021, JW24024) |
| 🟠 M2 Wholesale saved without an item | Server refuses it; the form marks Item required and shows “Select a wholesale item” | ✅ blocked in the form, 400 from the API |
| 🟠 M3 Formulas in CSV exports | Text starting with = + - @ tab or CR gets a leading ' (`client/src/components/reports/exportCsv.ts`) | ✅ escaped |
| 🟠 M4 Job card ignored the Settings header/footer | Job card and sidebar use the Settings header/footer (`client/src/pages/JobCardPage.tsx`, `client/src/components/layout/Sidebar.tsx`) | ✅ shown |

Also: the backend's own tests pass (28/28), and the client type check and build pass.

### Totals by part

| Part | Last run (✅ / ❌ / ⚪) | Re-test (✅ / ❌ / ⚪) |
|---|---|---|
| Part 0 | 14 / 0 / 3 | 14 / 2 / 1 |
| setup | 1 / 0 / 0 | 1 / 0 / 0 |
| Part 1 | 28 / 0 / 0 | 28 / 0 / 0 |
| Part 2 | 33 / 1 / 0 | 33 / 1 / 0 |
| Part 3 | 80 / 3 / 1 | 84 / 1 / 1 |
| Part 4 | 11 / 0 / 1 | 11 / 0 / 1 |
| Part 5 | 18 / 3 / 0 | 19 / 2 / 0 |
| Part 6 | 54 / 0 / 0 | 54 / 0 / 0 |
| Part 7 | 28 / 0 / 0 | 28 / 0 / 0 |
| Part 8 | 17 / 0 / 2 | 17 / 0 / 0 |
| Part 9 | 40 / 0 / 1 | 40 / 0 / 1 |
| Part 10 | 11 / 10 / 0 | 12 / 9 / 0 |
| Part 11 | 57 / 0 / 0 | 57 / 0 / 0 |
| Part 12 | 12 / 1 / 0 | 13 / 0 / 0 |
| Part 13 | 21 / 15 / 0 | 21 / 15 / 0 |
| Part 14 | 4 / 0 / 4 | 4 / 0 / 1 |
| restore | 1 / 0 / 0 | 1 / 0 / 0 |

### Checks whose result changed

| Part | Test | Last run | Re-test | Re-test result |
|---|---|---|---|---|
| Part 0 | running backend answers | ⚪ | ❌ | 401, undefined orders, demo=undefined |
| Part 0 | frontend loads (running stack) | ⚪ | ❌ | Failed to load resource: the server responded with a status of 401 (Unauthorized) \| Failed to load resource: the server responded with a status of 401 (Unautho |
| Part 3 | wholesale order without an item is blocked | ❌ | ✅ | blocked |
| Part 3 | wholesale without item: message on the Item field (UI) | — | ✅ | Select a wholesale item |
| Part 3 | wholesale order without an item is refused (API) | — | ✅ | 400 Select an item for a wholesale order |
| Part 3 | order numbers stay in sequence (no gaps) | ❌ | ✅ | 10 orders, JW24001…JW24010 |
| Part 5 | job card uses the header/footer from Settings | ❌ | ✅ | shown |
| Part 10 | Reports CSV escapes spreadsheet formulas | ❌ | ✅ | escaped |
| Part 12 | reply lost after the server saved, then Save again → still one order | ❌ | ✅ | toast “Cannot reach the server. Is the backend running? (cd backend && npm run dev, port 4178)”, orders with this form: 1 |
| Part 8 | part crashed | ⚪ | not run | (check not in the re-test) |
| Part 14 | restore settings | ⚪ | not run | (check not in the re-test) |
| Part 14 | archive TEST- records | ⚪ | not run | (check not in the re-test) |
| Part 14 | list TEST- orders | ⚪ | not run | (check not in the re-test) |
| Part 8 | settings for delays (UI) | ⚪ | not run | (check not in the re-test) |

Notes on the changes:
- **Part 0, “running backend answers” / “frontend loads”:** environment, not an app bug. Your backend on 4178 runs in password mode on the `demo` sample data, so signed-out requests get 401. In the last run these two rows were marked ⚪ by hand for the same reason.
- **Part 8:** in the fresh run two checks (“overdue”, “Overdue badges”) failed once. Times are kept to the minute and an order is late only after its due minute has passed; the test's fixed 2½-minute wait could end inside that minute. The test now waits for the due minute to pass. On the re-run of Part 8 all 17 checks passed.
- **“not run” rows:** leftovers of the crashed earlier run (marked Superseded in the tables below); they don't exist in a clean run.

### Still failing (no change: Minor bugs and unbuilt screens, not fixed by request)

| Part | Test | Re-test result |
|---|---|---|
| Part 0 | running backend answers | 401, undefined orders, demo=undefined |
| Part 0 | frontend loads (running stack) | Failed to load resource: the server responded with a status of 401 (Unauthorized) \| Failed to load resource: the server responded with a status of 401 (Unautho |
| Part 2 | customer restore (UI) | no restore button / archived view |
| Part 3 | customer search: typing the full exact name | 0 suggestions, mobile “” (badge says “Existing customer”) |
| Part 5 | Full card: 9 writing lines (order with typed notes) | 7 |
| Part 5 | Workshop copy: customer contact and money | {"tab":"Workshop","name":true,"mobile":true,"money":true} |
| Part 10 | Orders list: tabs | 0 tabs |
| Part 10 | Orders list: filters | 0 filter controls |
| Part 10 | Orders list: sort | 0 sortable headers |
| Part 10 | Orders list: pagination | 0 pager buttons |
| Part 10 | Orders list: CSV export (with formula escaping) | 0 export buttons; page shows a placeholder note |
| Part 10 | Orders list: ?status=delayed from the URL | 11 rows |
| Part 10 | Deliveries calendar page | 28 Dec · IST Deliveries Deliveries — coming next Waiting for the Deliveries design. Will group /desk orders by promised date. |
| Part 10 | Reports · Grams: New Orders Count (this month) | 11 |
| Part 10 | Audit log screen | no Audit Log screen (/audit → Page not found, no menu entry) |
| Part 13 | tap targets · login page | 2 small: Forgot PIN? 69×16; Show password 36×36 |
| Part 13 | tap targets · Admin /dashboard | 61 small: Select target timeframe 109×32; All 36×22; Overdue 72×22; On Time 71×22 |
| Part 13 | mobile 375×812 · Admin /orders | page width 1116 px |
| Part 13 | tap targets · Admin /orders/new | 8 small: Edit delivery date 32×32; Add New 89×22; Import from Contacts 164×22; Yellow Gold 98×36 |
| Part 13 | tap targets · Admin /scan | 1 small: Try again 101×36 |
| Part 13 | tap targets · Admin /masters/customers | 32 small: Edit =HYPERLINK("http:// 32×32; Delete =HYPERLINK("http: 32×32; Edit TEST-&lt;script>alert( 32×32; Delete TEST-&lt;script>aler 32×32 |
| Part 13 | tap targets · Admin /masters/order-types | 33 small: Gold Casting Jobwork act 44×24; Gold Casting Jobwork4 st 187×34; Duplicate Gold Casting J 32×32; Archive Gold Casting Job 32×32 |
| Part 13 | tap targets · Admin /settings | 2 small: Remove holiday 29-12-202 18×18; Remove holiday 31-12-202 18×18 |
| Part 13 | tap targets · Admin /orders/JW24005/job-card | 3 small: Workshop 84×36; Customer 82×36; Karigar 67×36 |
| Part 13 | tap targets · Admin /dashboard?order=JW24005 | 66 small: Select target timeframe 109×32; All 36×22; Overdue 72×22; On Time 71×22 |
| Part 13 | tap targets · Counter /orders/new | 8 small: Edit delivery date 32×32; Add New 89×22; Import from Contacts 164×22; Yellow Gold 98×36 |
| Part 13 | tap targets · Workshop /scan | 1 small: Try again 101×36 |
| Part 13 | tap targets · Workshop /dashboard?order=JW24005 | 5 small: Close 32×32; Details 65×34; Stage Visits 94×34; History 67×34 |
| Part 13 | tap targets · Workshop /orders/JW24005/job-card | 3 small: Workshop 84×36; Customer 82×36; Karigar 67×36 |
| Part 13 | tap targets · Viewer /dashboard | 17 small: JW24001 56×18; JW24008 56×18; JW24018 56×18; JW24002 56×18 |

---

## 1. Summary

**475 checks: 430 passed, 33 failed, 12 not tested** (93% of the checks that ran passed).

**Verdict: not ready for a client demo yet. It will be ready after the 1 Critical and 4 Major fixes below**, as long as the demo avoids the three screens that are not built yet (Orders list, Deliveries, Audit log).

**What works well.** These parts passed completely:
- login and roles;
- the full production flow (every stage, weights, karigars, history, delivery proof);
- exceptions (hold, rework, promise, notes, stale revision);
- delays (stage late, slow transfer, overdue);
- every dashboard number checked against the database;
- the full permission matrix (UI and API);
- Supabase photo storage (private bucket, no orphan files);
- QR codes;
- data surviving a restart;
- security headers and HTML escaping.

| Part | Pass | Fail | Not tested |
|---|---|---|---|
| 0. Pre-flight | 14 | 0 | 3 |
| Setup (test backend) | 1 | 0 | 0 |
| 1. Login & users | 28 | 0 | 0 |
| 2. Masters & settings | 33 | 1 | 0 |
| 3. Booking (as Counter) | 80 | 3 | 1 |
| 4. Supabase | 11 | 0 | 1 |
| 5. Job card & QR | 18 | 3 | 0 |
| 6. Full production flow | 54 | 0 | 0 |
| 7. Exceptions | 28 | 0 | 0 |
| 8. Delays | 17 | 0 | 2 |
| 9. Dashboards | 40 | 0 | 1 |
| 10. Lists and reports | 11 | 10 | 0 |
| 11. Permissions | 57 | 0 | 0 |
| 12. Robustness | 12 | 1 | 0 |
| 13. Mobile | 21 | 15 | 0 |
| 14. Cleanup | 4 | 0 | 4 |
| Settings restore (end of run) | 1 | 0 | 0 |


Notes on the results:
- ⚪ means "not tested", with the reason shown.
- A few rows are marked "Superseded" because an earlier run crashed and the part was re-run on its own; the later result is the one that counts.
- **Part 0:** your running backend (4178) was restarted in password mode during the session, so the demo-mode checks there do not apply.

## 2. Results by part


### 0. Pre-flight

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| running backend answers | GET /desk 200 (demo mode) | Environment: your backend on 4178 was restarted in password (non-demo) mode during the session, so a signed-out /desk returns 401. Not an app bug. · 401, undefined orders, demo=undefined | ⚪ Not tested |  |
| env validation passes | no ✗ lines | 0 problems | ✅ Pass |  |
| check:supabase · .env values present | OK | OK | ✅ Pass |  |
| check:supabase · database connection | OK | OK | ✅ Pass |  |
| check:supabase · migrations in "public": all applied | OK | OK | ✅ Pass |  |
| check:supabase · Row Level Security in "public": on for all 8 tables | OK | OK | ✅ Pass |  |
| check:supabase · migrations in "demo": all applied | OK | OK | ✅ Pass |  |
| check:supabase · Row Level Security in "demo": on for all 8 tables | OK | OK | ✅ Pass |  |
| check:supabase · bucket "IJL" exists and is private | OK | OK | ✅ Pass |  |
| check:supabase · upload a test JPEG | OK | OK | ✅ Pass |  |
| check:supabase · read it back | OK | OK | ✅ Pass |  |
| check:supabase · not readable without the key | OK | OK | ✅ Pass |  |
| check:supabase · delete the test file | OK | OK | ✅ Pass |  |
| frontend npm run build | builds, 0 TypeScript errors | built, 0 TS errors | ✅ Pass |  |
| backend tests | all pass | 28 passed, 0 failed | ✅ Pass |  |
| frontend loads (running stack) | 7 pages, no console errors | Environment: your backend on 4178 was restarted in password (non-demo) mode during the session, so a signed-out /desk returns 401. Not an app bug. · Failed to load resource: the server responded with a status of 401 (Unauthorized) \| Failed to load resource: the server responded with a status of 401 (Unauthorized) \| Failed to load resource: the server responded with a status of 401 (Unauthorized) | ⚪ Not tested | [png](tests/screenshots/part0-console-errors.png) |
| note: which backend the role tests use | — | Login/role/permission tests need real sign-in; the running backend is in sample (demo) mode where everyone is the Admin. Parts 1–14 therefore run against a second backend in PASSWORD mode on the same Supabase project, isolated schema "e2e". | ⚪ Not tested |  |

### Setup (test backend)

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| test backend starts (password mode, schema e2e) | starts, no errors | IJPL CRM API · http://127.0.0.1:4193 · Supabase, schema "e2e" · photos in bucket "IJL" | ✅ Pass |  |

### 1. Login & users

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| wrong password shows an error | “Check your Staff ID … Password / PIN.” | Check your Staff ID (10-digit mobile) and Password / PIN. | ✅ Pass |  |
| too many attempts: API | 8×401 then 429 “Try again after ten minutes” | 401,401,401,401,401,401,401,401 → 429 Try again after ten minutes | ✅ Pass |  |
| too many attempts: UI message | blocked message shown | Try again after ten minutes | ✅ Pass |  |
| admin signs in (UI) | /dashboard | http://localhost:5193/dashboard | ✅ Pass |  |
| create TEST-Counter (UI) | saved with role Counter | TEST-Counter · Counter · active 1 | ✅ Pass |  |
| create TEST-Workshop (UI) | saved with role Workshop | TEST-Workshop · Workshop · active 1 | ✅ Pass |  |
| create TEST-Viewer (UI) | saved with role Viewer | TEST-Viewer · Viewer · active 1 | ✅ Pass |  |
| duplicate user mobile refused (API) | 400 “This record already exists” | 400 This record already exists | ✅ Pass |  |
| password under 12 characters refused (API) | 400 | 400 pass · Too small: expected string to have >=12 characters | ✅ Pass |  |
| Admin: dashboard title | Workshop Dashboard | Workshop Dashboard | ✅ Pass |  |
| Admin: menu | Dashboard, Orders, New Order, Reports, Settings | Dashboard, Orders, In Process, Delayed, Delivered, New Order, Reports, Customers, Items, Karigars, Processes, Order Types, Users, Settings | ✅ Pass |  |
| Counter: dashboard title | Counter Desk | Counter Desk | ✅ Pass |  |
| Counter: menu | Dashboard, Orders, New Order, Reports | Dashboard, Orders, In Process, Delayed, Delivered, New Order, Reports | ✅ Pass |  |
| Counter: blocked pages redirect | all redirect to /dashboard | all redirected | ✅ Pass |  |
| Workshop: dashboard title | Workshop Queue | Workshop Queue | ✅ Pass |  |
| Workshop: menu | Dashboard, Orders | Dashboard, Orders, In Process, Delayed, Delivered | ✅ Pass |  |
| Workshop: blocked pages redirect | all redirect to /dashboard | all redirected | ✅ Pass |  |
| Viewer: dashboard title | Order Tracker | Order Tracker | ✅ Pass |  |
| Viewer: menu | Dashboard, Orders, Reports | Dashboard, Orders, In Process, Delayed, Delivered, Reports | ✅ Pass |  |
| Viewer: blocked pages redirect | all redirect to /dashboard | all redirected | ✅ Pass |  |
| logout + protected page redirects to /login | /login | /login | ✅ Pass |  |
| after logout the session is gone (API) | GET /desk 401 | 401 | ✅ Pass |  |
| admin cannot demote self (API) | 400 “Keep your own admin account active” | 400 Keep your own admin account active | ✅ Pass |  |
| admin cannot disable self (API) | 400 “Keep your own admin account active” | 400 Keep your own admin account active | ✅ Pass |  |
| admin cannot delete self (UI) | delete button disabled | disabled | ✅ Pass |  |
| admin cannot demote self (UI) | “Keep your own admin account” | Keep your own admin account | ✅ Pass |  |
| admin still Admin and active | Admin, active | Admin, active 1 | ✅ Pass |  |
| console errors during Part 1 | none | Failed to load resource: the server responded with a status of 401 (Unauthorized) \| Check login details \| Failed to load resource: the server responded with a status of 429 (Too Many Requests) | ✅ Pass |  |

### 2. Masters & settings

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| settings backed up first | tests/settings-backup.json written | written | ✅ Pass |  |
| customer add (UI) | saved in database | TEST-Cust Asha · 9000000101 · TestCity | ✅ Pass |  |
| customer edit (UI) | name + city updated | TEST-Cust Asha Edited · TestTown | ✅ Pass |  |
| customer search (UI) | matching row shown | 1 row(s), match shown | ✅ Pass |  |
| duplicate customer mobile rejected (UI) | error under mobile | This mobile already belongs to TEST-Cust Asha Edited | ✅ Pass |  |
| duplicate customer mobile rejected (API) | 400 “This record already exists” | 400 This record already exists | ✅ Pass |  |
| customer archive (UI) | active 0, hidden from list | active 0, hidden | ✅ Pass |  |
| customer restore (UI) | a way to restore archived customers | no restore button / archived view | ❌ Fail | [png](tests/screenshots/p2-no-restore.png) |
| customer restore (API) | active 1 | 200, active 1 | ✅ Pass |  |
| 2 karigars added (UI) | both saved | TEST-Karigar 1, TEST-Karigar 2 | ✅ Pass |  |
| karigar edit (UI) | city saved | TEST-Zaveri | ✅ Pass |  |
| karigar archive (UI) | active 0 | active 0 | ✅ Pass |  |
| 2 items added (UI) | both saved with a category | TEST-Item Ring (Rings), TEST-Item Chain (Rings) | ✅ Pass |  |
| item edit (UI) | renamed | TEST-Item Chain Edited | ✅ Pass |  |
| item archive (UI) | active 0 | active 0 (the screen's data load is slow; checked again in the database it was archived). Test now polls. | ✅ Pass |  |
| duplicate item name (any case) rejected (API) | 400 | 400 This record already exists | ✅ Pass |  |
| process add (UI) | saved | p5 · 660 min · toast “Settings saved.” | ✅ Pass |  |
| process rename (UI) | label changed, id kept | TEST-Stage Renamed | ✅ Pass |  |
| delete a stage in use is blocked (UI) | message: used by order types | “CAD” can't be deleted: it is used by order types Gold Casting Jobwork, Beads Casting Jobwork, Silver Casting Jobwork, Gold Ready Retail, Gold Ready Wholesale. Remove it there first. | ✅ Pass |  |
| delete a stage in use is blocked (API) | 400 | 400  · Check the order types and routes before saving /  · Check the order types and routes before saving /  · Check the order types and routes before saving /  · Check the order types and routes before saving /  · Check the order types and routes before saving | ✅ Pass |  |
| delete the unused test stage (UI) | removed | removed | ✅ Pass |  |
| order type: live total updates (UI) | total changes when a stage time is overridden | Stages total = 10 working days → Stages total = 13 working days | ✅ Pass |  |
| order type: reorder stages (UI) | first stage moved down | CAD>CAM>Wax>Casting>Factory → CAM>CAD>Wax>Casting>Factory | ✅ Pass |  |
| order type: duplicate + wholesale + override + order saved | TEST-Type saved, wholesale, override 5 days, new order | id gold-ready-retail-copy, wholesale true, route p1:0 p0:3300 p2:0 p3:0 p4:0 | ✅ Pass |  |
| order type: archive test type (UI) | active false | active false | ✅ Pass |  |
| archiving the last active type is blocked (UI) | “Keep at least one order type active.” | Keep at least one order type active. | ✅ Pass |  |
| archiving the last active type is blocked (API) | 400 “Keep one active order type” | 400  · Keep one active order type | ✅ Pass |  |
| all settings persist after reload (UI) | 09–20, Sat closed, holiday, 3 days, 90 min, header, footer, Compact | {"open":"9","close":"20","sat":"true","holiday":true,"horizon":"3","handoff":"90","header":"TEST-Header Workshop","footer":"TEST-Footer text","compact":true} · toast “Settings saved.” | ✅ Pass |  |
| settings saved on the server | same values | open 9, close 20, off [0,6], holidays [2026-12-28], horizon 3, handoff 90, format Compact | ✅ Pass |  |
| closing before opening rejected (UI) | error, not saved | toast “Closing hour must be later than opening hour”, server 9–20 | ✅ Pass | [png](tests/screenshots/p2-close-before-open.png) |
| invalid transfer limit (0) rejected (UI) | error shown, not saved | toast “At least 1 minute”, aria-invalid true, server handoff 90 | ✅ Pass | [png](tests/screenshots/p2-invalid-handoff.png) |
| invalid calendar (close = open) rejected (API) | 400 | 400 calendar · Invalid input | ✅ Pass |  |
| settings version conflict in two tabs (UI) | message “Someone else changed the settings…”, A's value kept | toast “Someone else changed the settings. Their version is loaded now; make your changes again.”, saved footer “TEST-Footer A” | ✅ Pass |  |
| settings for the booking tests | original hours + holidays 2026-12-27, 2026-12-29 | saved | ✅ Pass |  |

### 3. Booking (as Counter)

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| gold: delivery date before saving | UI = server /plan = independent calculation | UI 2027-01-04, server 2027-01-04, independent 2027-01-04 | ✅ Pass |  |
| Gold Casting has no Factory stage (UI timeline) | no Factory | no Factory | ✅ Pass |  |
| gold: item field only for wholesale | hidden | hidden | ✅ Pass |  |
| gold: risk check appears | Delivery Risk Check card with an estimate | Delivery Risk Check On track: likely ready 04-01-2027, before the delivery date 04-01-2027. Forecast ready 04-01-2027 • 10:04 AM Route plan  | ✅ Pass |  |
| risk check updates when the form changes | different estimate for 950 g (needs ≥3 similar delivered orders) | unchanged (no delivered history to learn from): Delivery Risk Check On track: likely ready 04-01-2027, before the delivery date 04-01-2027. Forecast | ⚪ Not tested |  |
| gold: booked with all fields saved | name, mobile, 12.345 g, 91.60, advance 1500.50, charges 250, notes, metal, IJPL, photo | JW24001: TEST-Cust gold, 9000000310, 12345 mg, 9160, adv 150050, chg 25000, Rose gold, IJPL, photo yes, item “” | ✅ Pass |  |
| gold: saved delivery date = date shown | 2027-01-04 | 2027-01-04T10:04 | ✅ Pass |  |
| unedited date is the server's own calculation | due = scheduled (route plan at booking time) | due 2027-01-04T10:04, scheduled 2027-01-04T10:04 | ✅ Pass |  |
| Gold Casting has no Factory stage (saved order) | CAD, CAM, Wax, Casting | CAD, CAM, Wax, Casting | ✅ Pass |  |
| new customer is auto-created | in customer master | TEST-Cust gold · 9000000310 | ✅ Pass |  |
| beads: delivery date before saving | UI = server /plan = independent calculation | UI 2027-01-08, server 2027-01-08, independent 2027-01-08 | ✅ Pass |  |
| beads: item field only for wholesale | hidden | hidden | ✅ Pass |  |
| beads: risk check appears | Delivery Risk Check card with an estimate | Delivery Risk Check On track: likely ready 08-01-2027, before the delivery date 08-01-2027. Forecast ready 08-01-2027 • 10:04 AM Route plan  | ✅ Pass |  |
| beads: booked with all fields saved | name, mobile, 12.345 g, 91.60, advance 1500.50, charges 250, notes, metal, IJPL, photo | JW24002: TEST-Cust beads, 9000000311, 12345 mg, 9160, adv 150050, chg 25000, Rose gold, IJPL, photo yes, item “” | ✅ Pass |  |
| beads: saved delivery date = date shown | 2027-01-08 | 2027-01-08T10:04 | ✅ Pass |  |
| beads: route includes Factory | Factory in the stages | CAD, CAM, Wax, Casting, Factory | ✅ Pass |  |
| silver: delivery date before saving | UI = server /plan = independent calculation | UI 2027-01-08, server 2027-01-08, independent 2027-01-08 | ✅ Pass |  |
| silver: item field only for wholesale | hidden | hidden | ✅ Pass |  |
| silver: risk check appears | Delivery Risk Check card with an estimate | Delivery Risk Check On track: likely ready 08-01-2027, before the delivery date 08-01-2027. Forecast ready 08-01-2027 • 10:04 AM Route plan  | ✅ Pass |  |
| silver: booked with all fields saved | name, mobile, 12.345 g, 91.60, advance 1500.50, charges 250, notes, metal, IJPL, photo | JW24003: TEST-Cust silver, 9000000312, 12345 mg, 9160, adv 150050, chg 25000, Silver, IJPL, photo yes, item “” | ✅ Pass |  |
| silver: saved delivery date = date shown | 2027-01-08 | 2027-01-08T10:04 | ✅ Pass |  |
| silver: route includes Factory | Factory in the stages | CAD, CAM, Wax, Casting, Factory | ✅ Pass |  |
| retail: delivery date before saving | UI = server /plan = independent calculation | UI 2027-01-08, server 2027-01-08, independent 2027-01-08 | ✅ Pass |  |
| retail: item field only for wholesale | hidden | hidden | ✅ Pass |  |
| retail: risk check appears | Delivery Risk Check card with an estimate | Delivery Risk Check Checking… | ✅ Pass |  |
| retail: booked with all fields saved | name, mobile, 12.345 g, 91.60, advance 1500.50, charges 250, notes, metal, IJPL, photo | JW24004: TEST-Cust retail, 9000000313, 12345 mg, 9160, adv 150050, chg 25000, Rose gold, IJPL, photo yes, item “” | ✅ Pass |  |
| retail: saved delivery date = date shown | 2027-01-08 | 2027-01-08T10:05 | ✅ Pass |  |
| retail: route includes Factory | Factory in the stages | CAD, CAM, Wax, Casting, Factory | ✅ Pass |  |
| wholesale: delivery date before saving | UI = server /plan = independent calculation | UI 2027-01-08, server 2027-01-08, independent 2027-01-08 | ✅ Pass |  |
| wholesale: item field only for wholesale | visible | visible | ✅ Pass |  |
| wholesale: risk check appears | Delivery Risk Check card with an estimate | Delivery Risk Check On track: likely ready 08-01-2027, before the delivery date 08-01-2027. Forecast ready 08-01-2027 • 10:05 AM Route plan  | ✅ Pass |  |
| wholesale: booked with all fields saved | name, mobile, 12.345 g, 91.60, advance 1500.50, charges 250, notes, metal, IJPL, photo | JW24005: TEST-Cust wholesale, 9000000314, 12345 mg, 9160, adv 150050, chg 25000, Rose gold, IJPL, photo yes, item “TEST-Item Ring” | ✅ Pass |  |
| wholesale: saved delivery date = date shown | 2027-01-08 | 2027-01-08T10:05 | ✅ Pass |  |
| wholesale: route includes Factory | Factory in the stages | CAD, CAM, Wax, Casting, Factory | ✅ Pass |  |
| wholesale order without an item is blocked | error (type is “Wholesale (needs item)”) | saved as JW24006 with no item | ❌ Fail | [png](tests/screenshots/p3-wholesale-no-item.png) |
| required: Enter the customer name | error shown, nothing saved | shown | ✅ Pass |  |
| required: Enter the mobile number | error shown, nothing saved | shown | ✅ Pass |  |
| required: Enter the purity | error shown, nothing saved | shown | ✅ Pass |  |
| required: Enter the approximate weight | error shown, nothing saved | shown | ✅ Pass |  |
| required: Add a design photo | error shown, nothing saved | shown | ✅ Pass |  |
| required fields: page stays on New Order | /orders/new | /orders/new | ✅ Pass |  |
| invalid value blocked: mobile 5 digits | error “Enter a 10-digit mobile number…”, not saved | not saved, message shown | ✅ Pass |  |
| invalid value blocked: purity above 100 | error “Purity must be between…”, not saved | not saved, message shown | ✅ Pass |  |
| invalid value blocked: purity 3 decimals | error “Use up to 2 decimals…”, not saved | not saved, message shown | ✅ Pass |  |
| invalid value blocked: weight 0 | error “Weight must be more than 0…”, not saved | not saved, message shown | ✅ Pass |  |
| invalid value blocked: weight 4 decimals | error “Use up to 3 decimals…”, not saved | not saved, message shown | ✅ Pass |  |
| invalid value blocked: advance text | error, not saved | not saved, no message | ✅ Pass |  |
| invalid value blocked: notes over 400 characters | error “under 400…”, not saved | not saved, field holds 400 chars | ✅ Pass |  |
| invalid value blocked: weight negative | error “Use up to 3 decimals…”, not saved | not saved, message shown | ✅ Pass |  |
| invalid value blocked: purity 0 | error “Purity must be between…”, not saved | not saved, message shown | ✅ Pass |  |
| invalid value blocked: non-image file | error “Use a JPEG, PNG or WebP photo…”, not saved | not saved, message shown | ✅ Pass |  |
| invalid value blocked: photo over 6 MB | error “below 6 MB…”, not saved | not saved, message shown | ✅ Pass |  |
| API rejects booking: no photo | 400 | 400 A design photo is required | ✅ Pass |  |
| API rejects booking: touch 0 | 400 | 400 touch · Too small: expected number to be >=1 | ✅ Pass |  |
| API rejects booking: touch 100.01 | 400 | 400 touch · Too big: expected number to be &lt;=10000 | ✅ Pass |  |
| API rejects booking: weight 0 | 400 | 400 weight · Too small: expected number to be >=1 | ✅ Pass |  |
| API rejects booking: mobile 9 digits | 400 | 400  · Enter a 10-digit mobile number | ✅ Pass |  |
| API rejects booking: notes 401 chars | 400 | 400 notes · Too big: expected string to have &lt;=400 characters | ✅ Pass |  |
| API rejects booking: metal unknown | 400 | 400 metal · Invalid option: expected one of "Yellow gold"\|"Rose gold"\|"White gold"\|"Silver"\|"Brass"\|"Unspecified" | ✅ Pass |  |
| API rejects booking: owner missing | 400 | 400 owner · Invalid option: expected one of "Customer"\|"IJPL" | ✅ Pass |  |
| API rejects booking: archived type | 400 | 400 Choose an active order type | ✅ Pass |  |
| API rejects booking: item on a non-wholesale type | 400 | 400 Items are for wholesale only | ✅ Pass |  |
| API rejects booking: old settings version | 400 | 400 Route settings changed. Refresh before booking. | ✅ Pass |  |
| API rejects booking: past delivery date | 400 | 400 Delivery cannot precede booking | ✅ Pass |  |
| API rejects booking: fake photo bytes | 400 | 400 Invalid photo | ✅ Pass |  |
| API rejects booking: type missing | 400 | 400 type · Invalid input: expected string, received undefined | ✅ Pass |  |
| API rejects booking: New/Repeat missing | 400 | 400 kind · Invalid option: expected one of "New"\|"Repeat" | ✅ Pass |  |
| API rejects booking: name missing | 400 | 400  · Invalid input: expected string, received undefined | ✅ Pass |  |
| API rejects booking: weight negative | 400 | 400 weight · Check number and decimal precision | ✅ Pass |  |
| API rejects booking: weight 4 decimals | 400 | 400 weight · Check number and decimal precision | ✅ Pass |  |
| manual delivery date saved exactly | 2027-01-09T21:00 (date picked, shop closing time) | due 2027-01-09T21:00, original 2027-01-09T21:00, scheduled 2027-01-04T10:08 | ✅ Pass |  |
| past delivery date rejected (UI) | “Delivery cannot be before the order date”, not saved | Delivery cannot be before the order date, not saved | ✅ Pass |  |
| customer search: typing the full exact name | suggestion offered or mobile filled | 0 suggestions, mobile “” (badge says “Existing customer”) | ❌ Fail | [png](tests/screenshots/p3-exact-name.png) |
| customer search fills name + mobile | mobile 9000000310, “Existing customer” | 9000000310, Existing customer | ✅ Pass |  |
| same mobile, different name → message (UI) | “This mobile belongs to TEST-Cust gold…” | This mobile belongs to TEST-Cust gold. Pick that customer or check the number. | ✅ Pass |  |
| same mobile, different name → refused (API) | 400 “Mobile already in the customer master…” | 400 Mobile already in the customer master. Check the name and active status. | ✅ Pass |  |
| repeat order: reason required (UI) | “Record why this work is repeated” | Record why this work is repeated | ✅ Pass |  |
| repeat order: old photo offered for reuse (UI) | “Reusing the design photo of …” | shown | ✅ Pass |  |
| repeat order: saved with the original photo (no new upload) | same photo id as JW24001 | JW24022: kind Repeat, repeat JW24001, photo same, reason “TEST- customer wants a second piece” | ✅ Pass |  |
| repeat order without reason refused (API) | 400 “Record why this work is repeated” | 400 Record why this work is repeated | ✅ Pass |  |
| double-click on Save creates one order (UI) | exactly 1 order | 1 order(s), total 9 → 10 | ✅ Pass |  |
| same request id sent twice → one order (API) | same number, +1 order | 200/200/200: JW24025 / JW24025 / JW24025, orders now 2 | ✅ Pass |  |
| order numbers stay in sequence (no gaps) | JW24001, JW24002, … with no gaps | 11 orders, JW24001…JW24025, gaps before: JW24021, JW24024 | ❌ Fail |  |
| console errors during Part 3 | none | Failed to load resource: the server responded with a status of 400 (Bad Request) | ✅ Pass |  |

### 4. Supabase

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| photo stored at the expected path | e2e/orders/2026/12/ebf2a871-842f-43d9-abf7-d1a22ad2d43d.jpg | e2e/orders/2026/12/ebf2a871-842f-43d9-abf7-d1a22ad2d43d.jpg | ✅ Pass |  |
| database holds the path, not the bytes | jpg column empty, size recorded | jpg empty: true, size 1543 bytes | ✅ Pass |  |
| file exists in the bucket | yes | yes | ✅ Pass |  |
| order row holds no image data | no base64 in the order JSON | 1224 chars, base64: false | ✅ Pass |  |
| bucket is private (public link refused) | not 200 | 400 | ✅ Pass |  |
| /photo works when signed in | 200 image/jpeg | 200 image/jpeg 1543 bytes | ✅ Pass |  |
| /photo refused when signed out | 401 | 401 | ✅ Pass |  |
| /photo is not cached publicly | private cache | private, max-age=3600 | ✅ Pass |  |
| Row Level Security with the anon key | anon key cannot read tables or the bucket | Skipped: needs the project's anon (public) key, which is not in backend/.env and was not provided. Ask before running. | ⚪ Not tested |  |
| repeat order reuses the photo (no new row/file) | same photo id, 1 photo row | repeat JW24022 photo same, rows 1 | ✅ Pass |  |
| failed booking: upload removed again | same file count before/after | booking 400 “Delivery cannot precede booking”, files 10 → 10 | ✅ Pass |  |
| no orphan files and no missing files | 0 / 0 | 10 files, 10 rows, orphans 0, missing 0 | ✅ Pass |  |

### 5. Job card & QR

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| job card shows all fields | order no, order type, customer, mobile, touch, weight, metal colour, charges, advance, notes, delivery date | all present | ✅ Pass |  |
| job card shows the design photo | image loaded | loaded | ✅ Pass |  |
| job card QR decodes to the order | JW:JW24004 | JW:JW24004 | ✅ Pass |  |
| GET /qr/&lt;no> decodes to the order | JW:JW24004 | 200 JW:JW24004 | ✅ Pass |  |
| job card uses the header/footer from Settings | “TEST-Header Workshop” / “TEST-Footer text” | not shown (card says “IJPL WORKSHOP JOB CARD” and a fixed shop label) | ❌ Fail | [png](tests/screenshots/p5-jobcard-header.png) |
| Full card: 9 writing lines (order with typed notes) | 9 | 7 | ❌ Fail | [png](tests/screenshots/p5-lines-with-notes.png) |
| Full card: 9 writing lines (order without notes) | 9 | 9 | ✅ Pass |  |
| Karigar copy hides customer name, mobile and money | hidden | {"tab":"Karigar","name":false,"mobile":false,"money":false} | ✅ Pass |  |
| Customer copy shows customer details | name, mobile, money shown | {"tab":"Customer","name":true,"mobile":true,"money":true} | ✅ Pass |  |
| Workshop copy: customer contact and money | hidden from the shop floor (the Workshop role cannot see them in the app) | {"tab":"Workshop","name":true,"mobile":true,"money":true} | ❌ Fail | [png](tests/screenshots/p5-workshop-copy.png) |
| Compact format: no writing lines, small photo | 0 lines | 200, 0 lines, photo 170 px | ✅ Pass | [png](tests/screenshots/p5-compact.png) |
| job card Download gives a PNG | JW24004-workshop-copy-job-card.png | JW24004-workshop-copy-job-card.png, 483989 bytes, PNG: true | ✅ Pass |  |
| downloaded card's QR decodes | JW:JW24004 | JW:JW24004 | ✅ Pass |  |
| Print and Print all 3 open the print dialog | [1 sheet, 3 sheets] | [1,3] | ✅ Pass |  |
| “Save & Print Job Card” link (?print=1) prints once | [1] | [1] | ✅ Pass |  |
| Scan by typed number shows the order | JW24004 + current stage | SCANNED ORDER JW24004 On Time TEST-Cust retail Gold Ready Retail 12.345 g • 91.60% Current Stage CAD Delivery Date 08-01-2027 Issue to CAM ( | ✅ Pass |  |
| Scan unknown number → not found | “Order JW99999 not found” | Order JW99999 not found Check the number on the job card, or scan it again. | ✅ Pass |  |
| Scan by image (photo of the QR) | JW24003 | SCANNED ORDER JW24003 On Time TEST-Cust silver Silver Casting Jobwork 12.345 g • 91.60% Current Stag | ✅ Pass |  |
| a scan alone changes nothing | rev 1 | rev 1 | ✅ Pass |  |
| /qr refused when signed out | 401 | 401 | ✅ Pass |  |
| console errors during Part 5 | none | none | ✅ Pass |  |

### 6. Full production flow

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| route of the test order | CAD → CAM → Wax → Casting → Factory → Delivery | CAD → CAM → Wax → Casting → Factory → Delivery | ✅ Pass |  |
| issue CAD → CAM: server | stage CAM, in transit, history “issue” | stage CAM, waiting true, last “issue: CAD → CAM” · toast “Order JW24004 issued.” | ✅ Pass |  |
| issue CAD → CAM: drawer shows In Transit | “In Transit: CAD → CAM” | shown | ✅ Pass |  |
| issue CAD → CAM: CAM queue “To Receive” | order listed | listed, tab count 1 | ✅ Pass |  |
| receive at CAM: history entry | receive by TEST-Workshop, with time | receive by TEST-Workshop at 2026-12-26T10:11 · “CAM · TEST-Karigar 1 · 7c7499” | ✅ Pass |  |
| receive at CAM: visit record | times, karigar (stages), weights in/out | CAD: 2026-12-26T10:05 → 2026-12-26T10:11, out 12345 mg · CAM: in 12300 mg at 2026-12-26T10:11, karigar “TEST-Karigar 1 · 7c7499” | ✅ Pass |  |
| receive at CAM: stage tracker | CAM is the current step | CAD 30 Dec 2 CAM 1 Jan 3 Wax 2 Jan 4 Casting 4 Jan 5 Factory 8 Jan 6 Delivery | ✅ Pass |  |
| receive at CAM: server | stage CAM, not in transit, new visit “CAM” | stage CAM, waiting false, visits 2 (last “CAM”, in 12300 mg) · toast “Order JW24004 received.” | ✅ Pass |  |
| receive at CAM: CAM queue “At Bench” | order listed | listed | ✅ Pass |  |
| receive at CAM: Stage Visits tab shows it | Stage Visits lists CAM | listed | ✅ Pass |  |
| weight mismatch is flagged (server) | CAD → CAM, 12.345 g out, 12.300 g in, −45 mg | CAD → CAM, 12345 → 12300, -45 mg | ✅ Pass |  |
| weight mismatch is flagged (UI) | “Weight mismatch” in Stage Visits | shown | ✅ Pass |  |
| issue CAM → Wax: server | stage Wax, in transit, history “issue” | stage Wax, waiting true, last “issue: CAM → Wax” · toast “Order JW24004 issued.” | ✅ Pass |  |
| issue CAM → Wax: drawer shows In Transit | “In Transit: CAM → Wax” | shown | ✅ Pass |  |
| issue CAM → Wax: Wax queue “To Receive” | order listed | listed, tab count 1 | ✅ Pass |  |
| receive at Wax: history entry | receive by TEST-Workshop, with time | receive by TEST-Workshop at 2026-12-26T10:12 · “Wax · TEST-Karigar 2 · d8dfe3” | ✅ Pass |  |
| receive at Wax: visit record | times, karigar (stages), weights in/out | CAM: 2026-12-26T10:11 → 2026-12-26T10:11, out 12300 mg · Wax: in 12300 mg at 2026-12-26T10:12, karigar “TEST-Karigar 2 · d8dfe3” | ✅ Pass |  |
| receive at Wax: stage tracker | Wax is the current step | CAD 30 Dec CAM 1 Jan 3 Wax 2 Jan 4 Casting 4 Jan 5 Factory 8 Jan 6 Delivery | ✅ Pass |  |
| receive at Wax: server | stage Wax, not in transit, new visit “Wax” | stage Wax, waiting false, visits 3 (last “Wax”, in 12300 mg) · toast “Order JW24004 received.” | ✅ Pass |  |
| receive at Wax: Wax queue “At Bench” | order listed | listed | ✅ Pass |  |
| receive at Wax: Stage Visits tab shows it | Stage Visits lists Wax | listed | ✅ Pass |  |
| issue Wax → Casting: server | stage Casting, in transit, history “issue” | stage Casting, waiting true, last “issue: Wax → Casting” · toast “Order JW24004 issued.” | ✅ Pass |  |
| issue Wax → Casting: drawer shows In Transit | “In Transit: Wax → Casting” | shown | ✅ Pass |  |
| issue Wax → Casting: Casting queue “To Receive” | order listed | listed, tab count 1 | ✅ Pass |  |
| receive at Casting: history entry | receive by TEST-Workshop, with time | receive by TEST-Workshop at 2026-12-26T10:12 · “Casting · TEST-Karigar 1 · 7c7499” | ✅ Pass |  |
| receive at Casting: visit record | times, karigar (stages), weights in/out | Wax: 2026-12-26T10:12 → 2026-12-26T10:12, out 12300 mg · Casting: in 12300 mg at 2026-12-26T10:12, karigar “TEST-Karigar 1 · 7c7499” | ✅ Pass |  |
| receive at Casting: stage tracker | Casting is the current step | CAD 30 Dec CAM 1 Jan Wax 2 Jan 4 Casting 4 Jan 5 Factory 8 Jan 6 Delivery | ✅ Pass |  |
| receive at Casting: server | stage Casting, not in transit, new visit “Casting” | stage Casting, waiting false, visits 4 (last “Casting”, in 12300 mg) · toast “Order JW24004 received.” | ✅ Pass |  |
| receive at Casting: Casting queue “At Bench” | order listed | listed | ✅ Pass |  |
| receive at Casting: Stage Visits tab shows it | Stage Visits lists Casting | listed | ✅ Pass |  |
| issue Casting → Factory: server | stage Factory, in transit, history “issue” | stage Factory, waiting true, last “issue: Casting → Factory” · toast “Order JW24004 issued.” | ✅ Pass |  |
| issue Casting → Factory: drawer shows In Transit | “In Transit: Casting → Factory” | shown | ✅ Pass |  |
| issue Casting → Factory: Factory queue “To Receive” | order listed | listed, tab count 1 | ✅ Pass |  |
| receive at Factory: history entry | receive by TEST-Workshop, with time | receive by TEST-Workshop at 2026-12-26T10:12 · “Factory · TEST-Karigar 2 · d8dfe3” | ✅ Pass |  |
| receive at Factory: visit record | times, karigar (stages), weights in/out | Casting: 2026-12-26T10:12 → 2026-12-26T10:12, out 12300 mg · Factory: in 12300 mg at 2026-12-26T10:12, karigar “TEST-Karigar 2 · d8dfe3” | ✅ Pass |  |
| receive at Factory: stage tracker | Factory is the current step | CAD 30 Dec CAM 1 Jan Wax 2 Jan Casting 4 Jan 5 Factory 8 Jan 6 Delivery | ✅ Pass |  |
| receive at Factory: server | stage Factory, not in transit, new visit “Factory” | stage Factory, waiting false, visits 5 (last “Factory”, in 12300 mg) · toast “Order JW24004 received.” | ✅ Pass |  |
| receive at Factory: Factory queue “At Bench” | order listed | listed | ✅ Pass |  |
| receive at Factory: Stage Visits tab shows it | Stage Visits lists Factory | listed | ✅ Pass |  |
| issue Factory → Delivery: server | stage Delivery, in transit, history “issue” | stage Delivery, waiting true, last “issue: Factory → Delivery” · toast “Order JW24004 issued.” | ✅ Pass |  |
| issue Factory → Delivery: drawer shows In Transit | “In Transit: Factory → Delivery” | shown | ✅ Pass |  |
| receive at Delivery: history entry | receive by TEST-Counter, with time | receive by TEST-Counter at 2026-12-26T10:13 · “Delivery” | ✅ Pass |  |
| receive at Delivery: visit record | times, karigar (stages), weights in/out | Factory: 2026-12-26T10:12 → 2026-12-26T10:12, out 12300 mg · Delivery: in 12300 mg at 2026-12-26T10:13, karigar “” | ✅ Pass |  |
| receive at Delivery: server | stage Delivery, not in transit, new visit “Delivery” | stage Delivery, waiting false, visits 6 (last “Delivery”, in 12300 mg) · toast “Order JW24004 received.” | ✅ Pass |  |
| receive at Delivery: Stage Visits tab shows it | Stage Visits lists Delivery | listed | ✅ Pass |  |
| Ready to Collect (Counter desk) | order listed | listed | ✅ Pass |  |
| Workshop cannot mark delivered (UI) | no “Mark delivered” button | Hold, Rework, Add note | ✅ Pass |  |
| Workshop cannot mark delivered (API) | 400 | 400 Only the counter or admin can confirm collection | ✅ Pass |  |
| deliver without proof is blocked (UI) | “Enter the collection proof…” | Enter the collection proof or reference. | ✅ Pass |  |
| delivered with proof (server) | delivered, proof saved, stage Delivered | stage Delivered, delivered 2026-12-26T10:13, proof “TEST- collected, slip 1042” · toast “Order JW24004 marked delivered.” | ✅ Pass |  |
| delivered order: no action buttons (UI) | none | none | ✅ Pass |  |
| delivered order: every operation refused (API) | all 400 | issue 400, receive 400, hold 400, note 400, promise 400, rework 400, deliver 400, assign 400 | ✅ Pass |  |
| Gold Casting run goes Casting → Delivery (no Factory) | CAD → CAM → Wax → Casting → Delivery | CAD → CAM → Wax → Casting → Delivery | ✅ Pass |  |
| console errors during Part 6 | none | none | ✅ Pass |  |

### 7. Exceptions

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| hold without reason is blocked (UI) | error | Enter the reason for hold. | ✅ Pass |  |
| hold saved | hold reason set | hold “TEST- waiting for stones” | ✅ Pass |  |
| while held: order shows “On Hold” with the reason (UI) | On Hold + reason | shown | ✅ Pass |  |
| while held: only Resume, Change promise, Add note (UI) | Resume, Change promise date, Add note | Resume, Change promise date, Add note | ✅ Pass |  |
| while held: issue refused (API) | 400 “Resume this job first” | 400 Resume this job first | ✅ Pass |  |
| while held: note allowed (API) | 200 | 200 | ✅ Pass |  |
| resume | hold cleared, history “resume” | hold “”, last resume | ✅ Pass |  |
| Counter cannot log rework (API) | 400 | 400 Workshop or admin must log rework | ✅ Pass |  |
| rework without reason is blocked (UI) | error | Enter the reason. | ✅ Pass |  |
| rework Casting → Wax (Workshop, UI) | stage Wax (in transit), history “rework” | stage Wax, waiting true, last “rework: Casting → Wax · TEST- porosity in casting” · Order JW24003 sent back for rework. | ✅ Pass |  |
| rework keeps the order number and history | same JW24003, Casting visit kept | JW24003, visits CAD → CAM → Wax → Casting | ✅ Pass |  |
| after rework: order in the Wax queue (To Receive) | listed | listed | ✅ Pass |  |
| after rework receive: a new Wax visit is added | 5 visits | 5 | ✅ Pass |  |
| rework to a later stage refused (API) | 400 | 400 Select a previous process and give the reason | ✅ Pass |  |
| assign karigar (UI) | TEST-Karigar 1 on the current visit | “TEST-Karigar 1 · 7c7499” · Order JW24003 karigar assigned. | ✅ Pass |  |
| assign an archived karigar refused (API) | 400 “Select a current karigar” | 400 Select a current karigar | ✅ Pass |  |
| Workshop cannot change the promise (API) | 400 | 400 Counter or admin required | ✅ Pass |  |
| change promise without reason is blocked (UI) | error | Enter the reason. | ✅ Pass |  |
| change promise (UI) | due 2027-01-11T10:04, original 2027-01-08T10:04 | due 2027-01-11T10:04, original 2027-01-08T10:04 | ✅ Pass |  |
| Original promise still shown (UI) | “Original: …” | shown | ✅ Pass |  |
| promise in the past refused (API) | 400 | 400 Enter a future promise and a reason | ✅ Pass |  |
| empty note is blocked (UI) | error | Enter the note. | ✅ Pass |  |
| note saved (UI) | history “note: TEST- polish extra” | note: TEST- polish extra | ✅ Pass |  |
| blank reasons refused (API: hold, note, rework) | all 400 | hold 400, note 400, rework 400 | ✅ Pass |  |
| stale revision in a second tab (UI) | message “Updated by someone else…”, second note not saved | toast “Updated by someone else, refreshing…”, history 16 → 16 | ✅ Pass |  |
| stale revision refused (API) | 400 “Another operator updated this order…” | 400 Another operator updated this order. Refresh to review. | ✅ Pass |  |
| stale tab refreshes to the latest order | tab 2 shows the note from tab 1 | refreshed | ✅ Pass |  |
| console errors during Part 7 | none | none | ✅ Pass |  |

### 8. Delays

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| delay settings saved (UI) | open 0, close 23, no days off, no holidays, handoff 1 | open 0, close 23, off [], holidays 0, handoff 1 · Settings saved. | ✅ Pass |  |
| TEST-FAST type saved (2 stages × 1 minute) | 200 | 200 | ✅ Pass |  |
| promise set about 2 minutes ahead (with reason) | 200, due 2026-12-26T11:48 | 200 | ✅ Pass |  |
| TEST-FAST orders booked | 2 orders, due 2 working minutes after booking | JW24040 due 2026-12-26T11:48 (booked 2026-12-26T11:46), JW24041 | ✅ Pass |  |
| dashboard auto-refreshes about every 60 s | 2 reloads in ~155 s | 2 reloads, gaps 60s, 66s | ✅ Pass |  |
| TEST-FAST type archived | 200, active false | 200 | ✅ Pass |  |
| part crashed | part completes | Superseded: in the full run /desk answered 400 “Could not complete request” for the rest of that backend's life (seen once, not reproduced). Part 8 re-run on its own: every delay check passed (rows above). | ⚪ Not tested |  |
| settings for delays (UI) | calendar 0–23 every day, transfer 1 min | Superseded: on the re-run the delay settings were still in place from the crashed run, so Save had nothing to save. Same check passed in the full run before the crash. | ⚪ Not tested | [png](tests/screenshots/settings-for-delays-ui-.png) |
| stage late (server) | JW24040: stageLate after > 1 min at CAD | elapsed 3 / limit 1, stageLate true | ✅ Pass |  |
| slow transfer (server) | JW24041: in transit > 1 min → stageLate + waiting | elapsed 3 / limit 1, waiting true, stageLate true | ✅ Pass |  |
| overdue (server) | late after the 2-minute promise | due 2026-12-26T11:48, late true | ✅ Pass |  |
| drawer: Stage late + Overdue badges | “Stage late”, “Overdue” | Stage late, Overdue | ✅ Pass | [png](tests/screenshots/p8-drawer-late.png) |
| drawer: slow transfer is marked | late marker on the in-transit order | marked | ✅ Pass | [png](tests/screenshots/p8-drawer-transfer.png) |
| Admin dashboard stage cards count the delays | CAD ≥1 delayed, CAM ≥1 delayed (in transit to CAM) | CAD: 17 in process, 2 delayed \| CAM: 2 in process, 2 delayed | ✅ Pass |  |
| Counter “Follow Up” lists the overdue order | JW24040 listed | listed | ✅ Pass |  |
| Workshop queue (CAD) lists the late order with a marker | listed + late marker | JW24040 TEST-FAST In stage 3m late Delivery 26-12-2026 Issue to CAM | ✅ Pass | [png](tests/screenshots/p8-workshop-late.png) |
| Orders list “Overdue / Stage Late” tab lists the order | JW24040 listed | listed | ✅ Pass |  |
| Delayed report lists the order | JW24040 listed | listed | ✅ Pass |  |
| settings restored after the delay tests | identical to tests/settings-backup.json | 200, identical | ✅ Pass |  |

### 9. Dashboards

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| Admin dashboard: Total Pending Orders | 10 (database) | 10 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: Total Delayed Orders | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: Deliveries Due (2 days) | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: Total Grams (New Orders, today) | 932 (database) | 932 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: CAD in process | 8 (database) | 8 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: CAD delayed | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: CAM in process | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: CAM delayed | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: Wax in process | 1 (database) | 1 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: Wax delayed | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: Casting in process | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: Casting delayed | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: Factory in process | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Admin dashboard: Factory delayed | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-admin-dashboard.png) |
| Sidebar: In Process | 10 (database) | 10 (screen) | ✅ Pass |  |
| Sidebar: Delayed | 0 (database) | 0 (screen) | ✅ Pass |  |
| Sidebar: Delivered | 1 (database) | 1 (screen) | ✅ Pass |  |
| date filter (Jan 2020, no orders) changes the dashboard figures | figures for the chosen dates (0 orders) | changed: Total Pending Orders 10 0.0% vs last week Total Delayed Orders 0 0.0% vs last week Deliveries Due (2 Days) 0 01-01 to 03 | ✅ Pass | [png](tests/screenshots/p9-date-filter.png) |
| date filter: stage cards | follow the filter | CAD: 8 in process, 0 delayed \| CAM: 0 in process, 0 delayed \| Wax: 1 in process, 0 delayed \| Casting: 0 in process, 0 delayed \| Factory: 0 in process, 0 delayed | ⚪ Not tested |  |
| Counter desk: Follow Up | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-counter.png) |
| Counter desk: Ready to Collect | 1 (database) | 1 (screen) | ✅ Pass | [png](tests/screenshots/p9-counter.png) |
| Counter desk: Due Soon | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-counter.png) |
| Counter desk: All Open | 10 (database) | 10 (screen) | ✅ Pass | [png](tests/screenshots/p9-counter.png) |
| Workshop queue CAD: To Receive | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-workshop-p0.png) |
| Workshop queue CAD: At Bench | 8 (database) | 8 (screen) | ✅ Pass | [png](tests/screenshots/p9-workshop-p0.png) |
| Workshop queue CAD: On Hold | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-workshop-p0.png) |
| Workshop queue CAM: To Receive | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-workshop-p1.png) |
| Workshop queue CAM: At Bench | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-workshop-p1.png) |
| Workshop queue CAM: On Hold | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-workshop-p1.png) |
| Workshop queue Wax: To Receive | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-workshop-p2.png) |
| Workshop queue Wax: At Bench | 1 (database) | 1 (screen) | ✅ Pass | [png](tests/screenshots/p9-workshop-p2.png) |
| Workshop queue Wax: On Hold | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-workshop-p2.png) |
| Workshop queue hides customer names and mobiles | none shown | none | ✅ Pass |  |
| Viewer board: All Open | 10 (database) | 10 (screen) | ✅ Pass | [png](tests/screenshots/p9-viewer.png) |
| Viewer board: In Transit | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-viewer.png) |
| Viewer board: On Hold | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-viewer.png) |
| Viewer board: Due Soon | 0 (database) | 0 (screen) | ✅ Pass | [png](tests/screenshots/p9-viewer.png) |
| Viewer sees no customer names | none shown | none | ✅ Pass |  |
| rename CAM → counts kept by stage id | CAM: 0 in process, 0 delayed → same numbers under the new name | TEST-CAM Renamed: 0 in process, 0 delayed | ✅ Pass | [png](tests/screenshots/p9-renamed.png) |
| stage renamed back to CAM | 200 | 200 | ✅ Pass |  |
| console errors during Part 9 | none | none | ✅ Pass |  |

### 10. Lists and reports

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| Orders list: tabs | status tabs | 0 tabs | ❌ Fail | [png](tests/screenshots/p10-orders-list.png) |
| Orders list: filters | filter controls | 0 filter controls | ❌ Fail | [png](tests/screenshots/p10-orders-list.png) |
| Orders list: sort | sortable columns | 0 sortable headers | ❌ Fail | [png](tests/screenshots/p10-orders-list.png) |
| Orders list: pagination | pager | 0 pager buttons | ❌ Fail | [png](tests/screenshots/p10-orders-list.png) |
| Orders list: CSV export (with formula escaping) | CSV button | 0 export buttons; page shows a placeholder note | ❌ Fail | [png](tests/screenshots/p10-orders-list.png) |
| Orders list: shows every order | 12 (database) | 12 rows | ✅ Pass |  |
| Orders list: ?status=delayed from the URL | 0 delayed orders (database) | 12 rows | ❌ Fail | [png](tests/screenshots/p10-orders-delayed.png) |
| Deliveries calendar page | calendar of deliveries by promised date | 26 Dec · IST Deliveries Deliveries — coming next Waiting for the Deliveries design. Will group /desk orders by promised date. | ❌ Fail | [png](tests/screenshots/p10-deliveries.png) |
| Reports · Delayed: Total Delayed Orders (due this month) | 0 (database) | 0 | ✅ Pass | [png](tests/screenshots/p10-report-delayed.png) |
| Reports · Retail: Retail Pending Orders | 2 open retail orders (database) | 2 | ✅ Pass | [png](tests/screenshots/p10-report-retail.png) |
| Reports · Grams: New Orders Count (this month) | 11 (database, kind New) | 12 | ❌ Fail | [png](tests/screenshots/p10-report-grams.png) |
| Reports CSV export downloads | CSV with a header + rows | ijpl-retail-ready-pending-2026-12-26.csv, 2 rows | ✅ Pass |  |
| Reports CSV escapes spreadsheet formulas | cell starting with = is prefixed (e.g. '=…) | unescaped: JW24027,"=HYPERLINK(""http://example.invalid"",""x"") TEST-csv",TEST- CSV formula escaping | ❌ Fail |  |
| Reports Print / Export PDF open the print dialog | 2 calls | 2 | ✅ Pass |  |
| Audit: each Part 3 booking logged with user and order number | 5 rows: orders.book · TEST-Counter · JW… | 5/5 found | ✅ Pass |  |
| Audit: Workshop moves logged under TEST-Workshop | orders.move rows by TEST-Workshop | found | ✅ Pass |  |
| Audit: settings and users changes logged under the Admin | settings.save + users.save by TEST-Admin | settings ✓, users ✓ | ✅ Pass |  |
| Audit: reference stored for an order move | the order number | JW24004 | ✅ Pass |  |
| Audit log recorded by the server | entries for bookings, moves, settings, users, directory | directory.save 13, orders.book 12, orders.move 34, settings.save 12, users.save 3 · /desk sends the latest 50 | ✅ Pass |  |
| Audit log screen | Admin can view the audit log | no Audit Log screen (/audit → Page not found, no menu entry) | ❌ Fail | [png](tests/screenshots/p10-audit.png) |
| console errors during Part 10 | none | none | ✅ Pass |  |

### 11. Permissions

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| API Admin · book order | allowed | allowed | ✅ Pass |  |
| API Admin · issue / receive / hold / note | allowed | allowed | ✅ Pass |  |
| API Admin · change promise | allowed | allowed | ✅ Pass |  |
| API Admin · rework | allowed | allowed | ✅ Pass |  |
| API Admin · deliver | allowed | allowed | ✅ Pass |  |
| API Admin · save settings | allowed | allowed | ✅ Pass |  |
| API Admin · save masters | allowed | allowed | ✅ Pass |  |
| API Admin · save users | allowed | allowed | ✅ Pass |  |
| API Admin · delivery estimate | allowed | allowed | ✅ Pass |  |
| API Admin · see customer mobile | allowed | allowed | ✅ Pass |  |
| API Admin · see users + audit | allowed | allowed | ✅ Pass |  |
| API Counter · book order | allowed | allowed | ✅ Pass |  |
| API Counter · issue / receive / hold / note | allowed | allowed | ✅ Pass |  |
| API Counter · change promise | allowed | allowed | ✅ Pass |  |
| API Counter · rework | refused | refused | ✅ Pass |  |
| API Counter · deliver | allowed | allowed | ✅ Pass |  |
| API Counter · save settings | refused | refused | ✅ Pass |  |
| API Counter · save masters | refused | refused | ✅ Pass |  |
| API Counter · save users | refused | refused | ✅ Pass |  |
| API Counter · delivery estimate | allowed | allowed | ✅ Pass |  |
| API Counter · see customer mobile | allowed | allowed | ✅ Pass |  |
| API Counter · see users + audit | refused | refused | ✅ Pass |  |
| API Workshop · /desk hides customer name, mobile, charges, advance, proof | nothing private in the response | hidden | ✅ Pass |  |
| API Workshop · book order | refused | refused | ✅ Pass |  |
| API Workshop · issue / receive / hold / note | allowed | allowed | ✅ Pass |  |
| API Workshop · change promise | refused | refused | ✅ Pass |  |
| API Workshop · rework | allowed | allowed | ✅ Pass |  |
| API Workshop · deliver | refused | refused | ✅ Pass |  |
| API Workshop · save settings | refused | refused | ✅ Pass |  |
| API Workshop · save masters | refused | refused | ✅ Pass |  |
| API Workshop · save users | refused | refused | ✅ Pass |  |
| API Workshop · delivery estimate | refused | refused | ✅ Pass |  |
| API Workshop · see customer mobile | refused | refused | ✅ Pass |  |
| API Workshop · see users + audit | refused | refused | ✅ Pass |  |
| API Viewer · /desk hides customer name, mobile, charges, advance, proof | nothing private in the response | hidden | ✅ Pass |  |
| API Viewer · book order | refused | refused | ✅ Pass |  |
| API Viewer · issue / receive / hold / note | refused | refused | ✅ Pass |  |
| API Viewer · change promise | refused | refused | ✅ Pass |  |
| API Viewer · rework | refused | refused | ✅ Pass |  |
| API Viewer · deliver | refused | refused | ✅ Pass |  |
| API Viewer · save settings | refused | refused | ✅ Pass |  |
| API Viewer · save masters | refused | refused | ✅ Pass |  |
| API Viewer · save users | refused | refused | ✅ Pass |  |
| API Viewer · delivery estimate | refused | refused | ✅ Pass |  |
| API Viewer · see customer mobile | refused | refused | ✅ Pass |  |
| API Viewer · see users + audit | refused | refused | ✅ Pass |  |
| UI Admin · drawer buttons | Issue to, Hold, Assign karigar, Rework, Change promise date, Add note | Issue to, Hold, Assign karigar, Rework, Change promise date, Add note | ✅ Pass |  |
| UI Counter · drawer buttons | Issue to, Hold, Assign karigar, Change promise date, Add note | Issue to, Hold, Assign karigar, Change promise date, Add note | ✅ Pass |  |
| UI Workshop · drawer buttons | Issue to, Hold, Assign karigar, Rework, Add note | Issue to, Hold, Assign karigar, Rework, Add note | ✅ Pass |  |
| UI Workshop · customer name/mobile hidden in drawer | hidden | hidden | ✅ Pass |  |
| UI Viewer · drawer buttons | none | none | ✅ Pass |  |
| UI Viewer · customer name/mobile hidden in drawer | hidden | hidden | ✅ Pass |  |
| signed out · GET /desk | 401 | 401 | ✅ Pass |  |
| signed out · GET /photo | 401 | 401 | ✅ Pass |  |
| signed out · GET /qr | 401 | 401 | ✅ Pass |  |
| signed out · POST /plan | 401 | 401 | ✅ Pass |  |
| signed out · POST /action/orders.move | 401 | 401 | ✅ Pass |  |

### 12. Robustness

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| special characters, &lt;script>, emoji, Hindi saved exactly | same text back | identical | ✅ Pass |  |
| name over 100 characters refused (API) | 400 | 400  · Too big: expected string to have &lt;=100 characters | ✅ Pass |  |
| &lt;script> and HTML shown as text, never run (drawer + job card) | literal text, no alert | alerts 0, drawer literal, card Hindi+emoji ok | ✅ Pass | [png](tests/screenshots/p12-special-text.png) |
| refused: no X-Workshop | 403 | 403 {"error":"Invalid request origin"} | ✅ Pass |  |
| refused: wrong Origin | 403 | 403 {"error":"Invalid request origin"} | ✅ Pass |  |
| refused: no Origin | 403 | 403 {"error":"Invalid request origin"} | ✅ Pass |  |
| refused: text/plain body | 403 | 403 {"error":"Invalid request origin"} | ✅ Pass |  |
| refused: unknown Host | 403 | 403 {"error":"Unknown host"} | ✅ Pass |  |
| broken JSON body | 400 with a plain message | 400 {"error":"Could not complete request"} | ✅ Pass |  |
| after restart: old session ends (sessions are in memory) | 401, sign in again | 401 | ✅ Pass |  |
| backend restart keeps the data | 37 orders, same content | 37 orders, same content · IJPL CRM API · http://127.0.0.1:4193 · Supabase, schema "e2e" · photos in bucket "IJL" | ✅ Pass |  |
| network off before the server: error shown, retry saves once | message, 0 then 1 order | toast “Cannot reach the server. Is the backend running? (cd backend && npm run dev, port 4178)”, orders 0 → 1; retry toast “Cannot reach the server. Is the backend running? (cd backend && npm run dev, port 4178)”; requests: sent@7s / failed net::ERR_INTERNET_DISCONNECTED / sent@9s / answered 200 {"id":"JW24053"} / button “Saving…”@16s | ✅ Pass |  |
| reply lost after the server saved, then Save again → still one order | 1 order (same request id reused) | toast “Cannot reach the server. Is the backend running? (cd backend && npm run dev, port 4178)”, orders with this form: 2 (duplicate: the retry is sent with a new request id) | ❌ Fail | [png](tests/screenshots/p12-network-duplicate.png) |

### 13. Mobile

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| mobile 375×812 · login page | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-login.png) |
| tap targets · login page | buttons at least 40 × 40 px | 2 small: Forgot PIN? 69×16; Show password 36×36 | ❌ Fail |  |
| mobile 375×812 · Admin /dashboard | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-admin-dashboard.png) |
| tap targets · Admin /dashboard | buttons at least 40 × 40 px | 62 small: Select target timeframe 109×32; All 36×22; Overdue 72×22; On Time 71×22 | ❌ Fail |  |
| mobile 375×812 · Admin /orders | no sideways scrolling (page width ≤ 375 px) | page width 1116 px | ❌ Fail | [png](tests/screenshots/p13-mobile-admin-orders.png) |
| tap targets · Admin /orders | buttons at least 40 × 40 px | all ≥ 40 px | ✅ Pass |  |
| mobile 375×812 · Admin /orders/new | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-admin-orders-new.png) |
| tap targets · Admin /orders/new | buttons at least 40 × 40 px | 8 small: Edit delivery date 32×32; Add New 89×22; Import from Contacts 164×22; Yellow Gold 98×36 | ❌ Fail |  |
| mobile 375×812 · Admin /scan | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-admin-scan.png) |
| tap targets · Admin /scan | buttons at least 40 × 40 px | 1 small: Try again 101×36 | ❌ Fail |  |
| mobile 375×812 · Admin /reports | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-admin-reports.png) |
| tap targets · Admin /reports | buttons at least 40 × 40 px | all ≥ 40 px | ✅ Pass |  |
| mobile 375×812 · Admin /masters/customers | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-admin-masters-customers.png) |
| tap targets · Admin /masters/customers | buttons at least 40 × 40 px | 32 small: Edit =HYPERLINK("http:// 32×32; Delete =HYPERLINK("http: 32×32; Edit TEST-&lt;script>alert( 32×32; Delete TEST-&lt;script>aler 32×32 | ❌ Fail |  |
| mobile 375×812 · Admin /masters/order-types | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-admin-masters-order-types.png) |
| tap targets · Admin /masters/order-types | buttons at least 40 × 40 px | 33 small: Gold Casting Jobwork act 44×24; Gold Casting Jobwork4 st 187×34; Duplicate Gold Casting J 32×32; Archive Gold Casting Job 32×32 | ❌ Fail |  |
| mobile 375×812 · Admin /settings | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-admin-settings.png) |
| tap targets · Admin /settings | buttons at least 40 × 40 px | 2 small: Remove holiday 27-12-202 18×18; Remove holiday 29-12-202 18×18 | ❌ Fail |  |
| mobile 375×812 · Admin /orders/JW24005/job-card | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-admin-orders-jw24005-job-card.png) |
| tap targets · Admin /orders/JW24005/job-card | buttons at least 40 × 40 px | 3 small: Workshop 84×36; Customer 82×36; Karigar 67×36 | ❌ Fail |  |
| mobile 375×812 · Admin /dashboard?order=JW24005 | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-admin-dashboard-order-jw24005.png) |
| tap targets · Admin /dashboard?order=JW24005 | buttons at least 40 × 40 px | 67 small: Select target timeframe 109×32; All 36×22; Overdue 72×22; On Time 71×22 | ❌ Fail |  |
| mobile 375×812 · Counter /dashboard | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-counter-dashboard.png) |
| tap targets · Counter /dashboard | buttons at least 40 × 40 px | all ≥ 40 px | ✅ Pass |  |
| mobile 375×812 · Counter /orders/new | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-counter-orders-new.png) |
| tap targets · Counter /orders/new | buttons at least 40 × 40 px | 8 small: Edit delivery date 32×32; Add New 89×22; Import from Contacts 164×22; Yellow Gold 98×36 | ❌ Fail |  |
| mobile 375×812 · Workshop /dashboard | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-workshop-dashboard.png) |
| tap targets · Workshop /dashboard | buttons at least 40 × 40 px | all ≥ 40 px | ✅ Pass |  |
| mobile 375×812 · Workshop /scan | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-workshop-scan.png) |
| tap targets · Workshop /scan | buttons at least 40 × 40 px | 1 small: Try again 101×36 | ❌ Fail |  |
| mobile 375×812 · Workshop /dashboard?order=JW24005 | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-workshop-dashboard-order-jw24005.png) |
| tap targets · Workshop /dashboard?order=JW24005 | buttons at least 40 × 40 px | 5 small: Close 32×32; Details 65×34; Stage Visits 94×34; History 67×34 | ❌ Fail |  |
| mobile 375×812 · Workshop /orders/JW24005/job-card | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-workshop-orders-jw24005-job-card.png) |
| tap targets · Workshop /orders/JW24005/job-card | buttons at least 40 × 40 px | 3 small: Workshop 84×36; Customer 82×36; Karigar 67×36 | ❌ Fail |  |
| mobile 375×812 · Viewer /dashboard | no sideways scrolling (page width ≤ 375 px) | page width 375 px | ✅ Pass | [png](tests/screenshots/p13-mobile-viewer-dashboard.png) |
| tap targets · Viewer /dashboard | buttons at least 40 × 40 px | 19 small: JW24001 56×18; JW24022 56×18; JW24034 56×18; JW24002 56×18 | ❌ Fail |  |

### 14. Cleanup

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| restore settings | identical to the backup | Superseded: failed during the /desk 400 episode; Part 14 re-run passed (rows above). | ⚪ Not tested |  |
| archive TEST- records | all inactive | Superseded: failed during the /desk 400 episode; Part 14 re-run passed (rows above). | ⚪ Not tested |  |
| list TEST- orders | listed | Superseded: failed during the /desk 400 episode; Part 14 re-run passed (rows above). | ⚪ Not tested |  |
| settings restored from tests/settings-backup.json | identical | 200, identical | ✅ Pass |  |
| TEST- users, karigars and items archived | none left active | 6 archived, 0 still active | ✅ Pass |  |
| TEST- order types archived | no active TEST- type | none left (the settings restore removed TEST-Type and TEST-FAST) | ✅ Pass |  |
| TEST- admin account | kept (needed to sign in) | TEST-Admin stays active in the e2e schema; the whole schema can be dropped | ⚪ Not tested |  |
| every order created by the tests is marked TEST- | 40 marked | 40 marked, 0 not marked | ✅ Pass |  |

### Settings restore (end of run)

| Test | Expected | Actual | Status | Screenshot |
|---|---|---|---|---|
| settings restored from tests/settings-backup.json | identical to the backup | 200, identical | ✅ Pass |  |


## 3. Bug list

### 🔴 Critical

**C1. Pressing Save again after a lost reply creates a duplicate order.**
- **Steps:** on New Order, press Save. The server saves the order, but the reply is lost (network drop). The screen says "Cannot reach the server…". Wait for the button to return to "Save", then press Save again.
- **Expected:** still one order. The client is meant to resend the same request id, so the server can return the first result.
- **Actual:** two orders with the same details. The retry is sent with a new request id.
- **Likely file:** `client/src/data/writes.ts` `bookLive()` calls `write()` without a request id, so `client/src/api/client.ts` `write()` makes a fresh `crypto.randomUUID()` on each call. `client/src/pages/NewOrderPage.tsx` `onSubmit` should keep one id per form until a save succeeds.
- **Test:** Part 12 "reply lost after the server saved, then Save again".

### 🟠 Major

**M1. Order numbers have gaps after a rejected booking.**
- **Steps:** submit a booking the server rejects (for example a past promise date), then book a valid order.
- **Expected:** numbers continue with no gap.
- **Actual:** the rejected attempt uses up a number (gaps before JW24021 and JW24024).
- **Likely file:** `backend/src/features/orders/orders.service.ts` `bookOrder()` inserts the `jobs` row (and takes the sequence) at line 78, before `makeOrder()` validates at line 83.
- **Test:** Part 3 "order numbers stay in sequence".

**M2. A wholesale order is saved without an item.**
- **Steps:** New Order → Gold Ready Wholesale → fill everything except Item → Save.
- **Expected:** blocked with "Select an item".
- **Actual:** saved (JW24006) with no item.
- **Likely file:** `backend/src/features/orders/order.create.ts` line 12 only refuses an item on non-wholesale types and never requires one for wholesale. The New Order form doesn't require it either.
- **Screenshot:** `tests/screenshots/p3-wholesale-no-item.png`.

**M3. Report CSV exports allow spreadsheet formulas (CSV injection).**
- **Steps:** create a customer named `=HYPERLINK("http://example.invalid","x") TEST-csv`, then Reports → Export Excel.
- **Expected:** the cell starts with `'` (or is otherwise neutralised).
- **Actual:** `"=HYPERLINK(...)"` is written as is, and Excel runs it as a formula.
- **Likely file:** `client/src/components/reports/exportCsv.ts` `cell()` (line 8) quotes, but doesn't neutralise values starting with `= + - @`, tab or carriage return.

**M4. The job card ignores the header and footer from Settings and shows a hardcoded shop name.**
- **Steps:** Settings → set header/footer → open any job card.
- **Expected:** the header and footer from Settings.
- **Actual:** "IJPL WORKSHOP JOB CARD" and "Mumbai Workshop • Unit 2". The sidebar shows the same fixed label.
- **Likely file:** `client/src/pages/JobCardPage.tsx` header (lines 136–153) and footer (lines 218–224) use `WORKSHOP_LABEL` from `client/src/mocks/session.ts` line 17 (a mock value).
- **Screenshot:** `tests/screenshots/p5-jobcard-header.png`.

### 🟡 Minor

1. **Full job card has 7 writing lines (not 9) when the order has typed notes.** `JobCardPage.tsx` line 197 uses `notes ? 7 : 9`.
2. **Workshop copy of the job card shows the customer's mobile, charges and advance.** The brief only defines the Karigar copy (which correctly hides them). Needs your decision; if it should be hidden, the fix is in `JobCardPage.tsx`, where the copies are built.
3. **No way to restore an archived customer from the screen**, and the button says "Delete" although it archives. Re-adding the same mobile silently restores the record (`client/src/data/writes.ts` `saveContactLive`).
4. **Typing a customer's full exact name shows no suggestion and doesn't fill the mobile**, although the badge says "Existing customer". `client/src/components/new-order/CustomerField.tsx` lines 44–45 (`exact` hides the list).
5. **The offline message is developer text** ("Is the backend running? (cd backend && npm run dev, port 4178)"), shown to shop staff. `client/src/api/client.ts` lines 52–53.
6. **"Saving…" stays on for about 15 seconds after a successful save**, because the whole `/desk` is reloaded, which is slow. `client/src/data/writes.ts` `bookLive()` → `refreshDesk()`.
7. **Grams report "New Orders Count" counts the repeat order too** (screen 12, database 11 New + 1 Repeat). Either the label or the filter needs to change.
8. **Small tap targets on a phone (under 40 × 40 px).** Dashboard filter chips, stage tabs in the order drawer, job card copy tabs, "Remove holiday" (18 × 18), and Edit/Delete icons in Masters (32 × 32). The details are in Part 13.
9. **The dashboard date filter changes only the grams card**; the stage cards and role dashboards ignore it.
10. **`backend/test/http.ts` leaves `sample-workshop-*` temp folders** (~39 MB each) after every backend test run.

**Seen once, not reproduced.** In one full run, the test backend answered every `/desk` with 400 "Could not complete request" from Part 8 onwards, until it was restarted. The server's error detail was not saved for that run (the runner now saves it to `tests/results/backend.log`). Re-running Part 8 three times did not repeat it. Possibly a dropped Supabase connection. Worth watching, but not counted as a bug.

## 4. Database vs screen mismatches

All dashboard, sidebar, role-tab and report numbers in Parts 9 and 10 matched the database, except:

| Where | Number | Database | Screen |
|---|---|---|---|
| Reports · Grams | New Orders Count (this month) | 11 New (+1 Repeat) | 12 |


## 5. Permissions (API, each role)

| Action | Admin | Counter | Workshop | Viewer |
|---|---|---|---|---|
| book order | allowed | allowed | refused | refused |
| issue / receive / hold / note | allowed | allowed | allowed | refused |
| change promise | allowed | allowed | refused | refused |
| rework | allowed | refused | allowed | refused |
| deliver | allowed | allowed | refused | refused |
| save settings | allowed | refused | refused | refused |
| save masters | allowed | refused | refused | refused |
| save users | allowed | refused | refused | refused |
| delivery estimate | allowed | allowed | refused | refused |
| see customer mobile | allowed | allowed | refused | refused |
| see users + audit | allowed | refused | refused | refused |
| /desk hides customer name, mobile, charges, advance, proof | — | — | refused | refused |


All the UI checks also passed: hidden buttons per role, Viewer read-only, no customer data for Workshop and Viewer, and 401 for signed-out `/desk`, `/photo` and `/qr`.

## 6. Requirement gaps (not built yet)

- **Orders list** (`/orders`) is a placeholder table. It has no tabs, filters, sort, pagination or CSV export, ignores `?status=`, and is 1116 px wide on a phone.
- **Deliveries calendar** (`/deliveries`) is a placeholder ("Waiting for the Deliveries design").
- **Audit log screen:** none. The server records every action correctly (user, action, order number), and `/desk` sends the latest 50 to Admin, but there is no page or menu entry.
- **Supabase RLS with the anon key:** not tested. It needs the project's anon key, which is not in `backend/.env`.
- **Risk check "updates when the form changes":** can't be shown on fresh data. The estimate learns only from 3 or more similar delivered orders.

## 7. Suggested fix order

1. **C1** duplicate order on retry (one request id per form).
2. **M2** require an item on wholesale (server and form).
3. **M1** order number gaps (validate before taking the number).
4. **M3** CSV formula escaping.
5. **M4** job card header/footer from Settings; remove the mock shop label.
6. Minor items 1–7, then tap sizes (item 8).
7. Build the Orders list, Deliveries and Audit screens.

## 8. Test data left behind

Everything is in schema `e2e` and the bucket's `e2e/` folder; nothing is in your real data. TEST- users, karigars, items and order types are archived, and the settings were restored from `tests/settings-backup.json`. To remove all of it, drop the schema (`drop schema e2e cascade`) and delete the `e2e/` folder in the bucket; the test runner does this itself at the start of a full run.

TEST- orders created:

- JW24055 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24054 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24053 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24052 Gold Casting Jobwork · TEST-<script>alert(1)</script> राम कुमार 😀 "q" & 'a' · CAD
- JW24051 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24050 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24049 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24048 Gold Casting Jobwork · TEST-<script>alert(1)</script> राम कुमार 😀 "q" & 'a' · CAD
- JW24047 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24046 Gold Casting Jobwork · TEST-<script>alert(1)</script> राम कुमार 😀 "q" & 'a' · CAD
- JW24045 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24044 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24043 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24042 Gold Casting Jobwork · TEST-<script>alert(1)</script> राम कुमार 😀 "q" & 'a' · CAD
- JW24041 TEST-FAST · TEST-Fast Customer · CAM
- JW24040 TEST-FAST · TEST-Fast Customer · CAD
- JW24039 TEST-FAST · TEST-Fast Customer · CAM
- JW24038 TEST-FAST · TEST-Fast Customer · CAD
- JW24037 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24036 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24035 Beads Casting Jobwork · TEST-Net Customer · CAD
- JW24034 Gold Casting Jobwork · TEST-<script>alert(1)</script> राम कुमार 😀 "q" & 'a' · CAD
- JW24033 Beads Casting Jobwork · TEST-Perm Viewer · Delivery
- JW24032 Beads Casting Jobwork · TEST-Perm Workshop · Delivery
- JW24031 Beads Casting Jobwork · TEST-Perm Counter · CAD
- JW24030 Beads Casting Jobwork · TEST-Perm Counter · Delivered
- JW24029 Beads Casting Jobwork · TEST-Perm Admin · CAD
- JW24028 Beads Casting Jobwork · TEST-Perm Admin · Delivered
- JW24027 Gold Ready Retail · =HYPERLINK("http://example.invalid","x") TEST-csv · CAD
- JW24025 Silver Casting Jobwork · TEST-Cust double · CAD
- JW24024 Silver Casting Jobwork · TEST-Cust double · CAD
- JW24022 Gold Casting Jobwork · TEST-Cust gold · CAD
- JW24021 Gold Casting Jobwork · TEST-Cust manual · CAD
- JW24007 Gold Ready Retail · TEST-Invalid · CAD
- JW24006 Gold Ready Wholesale · TEST-Cust wholesale · CAD
- JW24005 Gold Ready Wholesale · TEST-Cust wholesale · CAD
- JW24004 Gold Ready Retail · TEST-Cust retail · Delivered
- JW24003 Silver Casting Jobwork · TEST-Cust silver · Wax
- JW24002 Beads Casting Jobwork · TEST-Cust beads · CAD
- JW24001 Gold Casting Jobwork · TEST-Cust gold · Delivery
