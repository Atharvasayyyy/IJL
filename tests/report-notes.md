# IJPL CRM — End-to-end test report

Run on 25–26 Dec 2026, against a second backend in **password mode** (port 4193) and Vite (port 5193), on the same Supabase project but in a separate schema `e2e` with photos under `e2e/` in the bucket. Your own data and your servers (4178, 5173) were not touched. Browser: Microsoft Edge through Playwright. No application code was changed.

## 1. Summary

{{TOTALS}}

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

{{PART_SUMMARY}}

Notes on the results:
- ⚪ means "not tested", with the reason shown.
- A few rows are marked "Superseded" because an earlier run crashed and the part was re-run on its own; the later result is the one that counts.
- **Part 0:** your running backend (4178) was restarted in password mode during the session, so the demo-mode checks there do not apply.

## 2. Results by part

{{PART_TABLES}}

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

{{MISMATCHES}}

## 5. Permissions (API, each role)

{{PERMISSIONS}}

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

{{TEST_ORDERS}}
