# TODO: things the backend does not support yet

## Update: the app is now connected to `../backend`

The backend (the old `indian-jewelcast-oms` code, now in `ijpl-crm/backend`) is attached.
In live mode (the default) `src/data/fromDesk.ts` fills the `src/mocks/` lists from `GET /desk`,
and `src/data/writes.ts` sends the changes. **Rows below about these are now done in live mode:**

- Login: real `POST /login` / `/logout`; `<AuthGuard>` is back; signed-in user comes from `desk.me`.
- Top-bar date starts at the server date (`desk.at`); sidebar counters count `/desk` orders.
- Dashboard summary cards, stage table, order mix, gauge and trend are computed from `/desk`
  orders (gauge = on-time share of deliveries; trend = real monthly counts).
- New Order saves with `orders.book` (photo uploaded, number assigned by the server).
- Job Card reads the saved order and its photo (`/photo/:id`).
- Scan QR: Move = `orders.move` issue + receive; Undo = `rework` back + receive.
- Masters: customers / karigars / items saved with `directory.save` (item **category** is now
  stored by the backend), delete = archive. Processes saved with `settings.save`. Users saved
  with `users.save`, delete = deactivate, **permissions are stored** by the backend.
- Reports use the live orders.

Still mock or frontend-only: login screen extras (PIN, badge scan, "keep me signed in"),
"Stage Late" delay days (1 day), and anything else in section B below.
`VITE_DATA=mock` brings back the old in-memory sample mode (used for the Vercel deploy).

Every item below has a matching `// TODO: new backend` comment in the code.

## A. Mock values shown in the UI (from the Stitch designs)

When a design shows something the old backend cannot provide, the UI is built with a
mock value and listed here.

| Page | What the design shows | Mock used | File |
|---|---|---|---|
| Login | Whole sign-in flow | `mockSignIn()`: any ID + password signs in, password `wrong` shows the error. **Not connected to the backend.** | `src/mocks/login.ts`, `src/pages/LoginPage.tsx` |
| Login | "Mobile Number **or Staff ID**" | Field accepts any text. Old backend accepts a 10-digit mobile only. | `src/pages/LoginPage.tsx` |
| Login | "Password **or Workshop PIN**" | Field accepts any text. Old backend has passwords (12+ chars) only, no PIN. | `src/pages/LoginPage.tsx` |
| Login | "Forgot PIN?" link | Shows a notice to contact the Workshop Admin (admin resets via `users.save`) | `src/pages/LoginPage.tsx` |
| Login | "Keep me signed in on this terminal" | Checkbox works but does nothing; old server session is always 8 hours | `src/pages/LoginPage.tsx` |
| Login | "Scan Staff Badge QR" | Shows the design's "camera ready" notice; no scanning | `src/pages/LoginPage.tsx` |
| Login | Workshop name "Mumbai Workshop • Unit 2" and admin contact name | Fixed text (`WORKSHOP_LABEL`, `ADMIN_CONTACT`); nothing is readable before sign-in | `src/mocks/login.ts` |
| Login | Order snapshot card (JW24001, stage strip) | Fixed illustration (`LOGIN_SNAPSHOT`), not live data | `src/mocks/login.ts` |
| App shell | Signed-in user "Rajesh Mehta / Workshop Admin", role-filtered menus | `MOCK_USER` (role Admin) via `useSession()`; `<AuthGuard>` removed from the router. Old backend: `desk.me`. | `src/mocks/session.ts`, `src/auth/useSession.ts`, `src/router.tsx` |
| App shell | Sidebar order counters (In Process 126, Delayed 22, Delivered 84) | Fixed numbers. Old backend: count `/desk` orders. | `src/components/layout/Sidebar.tsx` |
| App shell | Top-bar date (18-12-2026) | Starts at `MOCK_NOW`; old backend would start at `desk.at`. | `src/lib/filters.tsx` |
| App shell | Scan QR | Looks up the mock orders | `src/components/layout/ScanQrModal.tsx` |
| Dashboard | Summary cards (148 pending, 22 delayed, 14 due, 1,428.5 g) | Fixed numbers. Old backend can compute these from `/desk` orders. | `src/mocks/dashboard.ts` |
| Dashboard | "vs last week" / "today" trend % on summary cards | Fixed numbers. **Old backend has no history snapshots.** | `src/mocks/dashboard.ts` |
| Dashboard | Process Status stage cards (in process + delayed per stage) | Fixed numbers. Old backend can compute from `/desk` (stage + stageLate). | `src/mocks/dashboard.ts` |
| Dashboard | On-Time Target gauge (SLA %, 90% target, month/week/today) | Fixed numbers per period. **No SLA target setting and no period aggregates in old backend.** | `src/mocks/dashboard.ts` |
| Dashboard | Order & Output Trend (monthly new/completed/delayed, year) | Fixed 12 months of 2026. **No monthly aggregates in old backend.** | `src/mocks/dashboard.ts` |
| Dashboard | Upcoming & Latest Orders table (14 rows, view, print) | Fixed fictional orders. Print opens the Job Card page. | `src/mocks/dashboard.ts`, `src/pages/JobCardPage.tsx` |
| Dashboard | Order Mix by Type | Fixed numbers. Old backend can compute from `/desk` (typeName). | `src/mocks/dashboard.ts` |
| Dashboard | "Updated: 18-12-2026 • 03:35 PM" | `MOCK_NOW`. Old backend: `desk.at`. | `src/pages/DashboardPage.tsx` |
| New Order | Whole page saves to the mock list only | `mockBookOrder()` adds the order to the in-memory list (gone on reload). Old backend: `orders.book` with `desk.version`, weights in mg, touch ×100, money in paise. | `src/pages/NewOrderPage.tsx`, `src/mocks/newOrder.ts` |
| New Order | "Order No: JW24015" shown before saving | Preview = highest mock number + 1. **Old backend assigns the number only on save.** | `src/mocks/newOrder.ts` (`nextOrderNo`) |
| New Order | Order types and Process Timeline (days per stage, Sunday closed) | Fixed in the frontend (CAD 2, CAM 2, Wax 1, Casting 1, Factory 4; Gold Casting skips Factory). Old backend: `/plan` and settings, planned in working **minutes** rather than days. | `src/mocks/newOrder.ts`, `src/lib/workdays.ts` |
| New Order | Customer search and "Existing customer" badge | 10 fictional customers. Old backend: `desk.customers`; same-mobile/other-name conflict rule copied. | `src/components/new-order/CustomerField.tsx` |
| New Order | Wholesale item list | 3 fictional items. Old backend: `desk.items`. | `src/mocks/newOrder.ts` |
| New Order | Import from Contacts | Browser Contact Picker only (Chrome on Android); nothing is sent to a server. | `src/components/new-order/CustomerField.tsx` |
| New Order | Manual delivery date override | Frontend only. **Check the old backend accepts a manual promise date.** | `src/pages/NewOrderPage.tsx` |
| New Order | Metal Colour (Yellow/Rose/White gold, Silver) | Mapped to the old `metal` field values. | `src/pages/NewOrderPage.tsx` |
| New Order | Fields the old backend has but the design lacks: notes, extra charges, handler, linked original order for repeats | Not shown. Repeat reason was added because the old backend requires it. | `src/pages/NewOrderPage.tsx` |
| Job Card | Order details on the card (type, date/time, customer, mobile, touch, metal, charges, advance, weight, delivery, staff) | Orders booked on New Order keep their form values in memory (lost on reload). The 14 sample orders get made-up details. Old backend: the order in `/desk`. | `src/mocks/jobCards.ts`, `src/pages/JobCardPage.tsx` |
| Job Card | Design photo | Only for orders booked here (data URL in memory). Sample orders show "No design photo attached". Old backend: `photoUrl(order.photo)`. | `src/pages/JobCardPage.tsx` |
| Job Card | QR code | Real QR drawn in the browser with the `qrcode` package, same content as the old backend (`JW:<orderNo>`). Can stay as is, or switch to `qrUrl(no)`. | `src/components/QrCode.tsx` |
| Job Card | Charges | Shown as — for orders booked here: the New Order design has no Charges field. Old backend has `charges`. | `src/pages/JobCardPage.tsx`, `src/pages/NewOrderPage.tsx` |
| Job Card | "Staff" name | First name of the signed-in mock user, or a fictional name for samples. Old backend: who booked the order. | `src/mocks/jobCards.ts` |
| Scan QR | Scanned order lookup | Mock orders (dashboard list + job card details). Old backend: find the order in `/desk`. The camera and QR reading (jsQR) are real. | `src/mocks/scan.ts`, `src/pages/ScanPage.tsx` |
| Scan QR | Move to Next Stage + Undo | Changes the mock order's stage (and status) in memory. Old backend: `moveOrder` (`orders.move`, needs the order `rev`; also records karigar, who and when). Undo = moving back. **Check how the old backend reverses a move.** | `src/mocks/scan.ts` |
| Scan QR | "View Full Order" | Opens the Job Card until the Order detail design is built. | `src/pages/ScanPage.tsx` |
| Masters | Customers, Karigars, Items, Users lists and add/edit | In memory. Old backend: `saveDirectory` (kinds Customer/Karigar/Item: name, mobile, company, city) and `saveUser`. Mobile unique per kind, item names unique, password ≥ 12 copied. | `src/mocks/masters.ts`, `src/components/masters/*` |
| Masters | Delete (customers, karigars, items, users, order types) | Removes from the list. **Old backend has no delete, only archive (`active: 0`).** | `src/components/masters/*` |
| Masters | Item category | **Not in the old backend.** | `src/components/masters/ItemsTab.tsx` |
| Masters | Processes: lead time per order type and stage, days/hours, add/remove stages, new order types | In memory, used by New Order. Old backend: settings (processes and order types, in working minutes). Hours are rounded up to whole days on the day-level plan. | `src/components/masters/ProcessesTab.tsx`, `src/mocks/masters.ts` |
| Masters | Role names "Order Desk" / "Floor Staff" | Display names for the old roles Counter / Workshop. | `src/mocks/masters.ts` (`ROLE_LABEL`) |
| Masters | Module permissions (View/Create/Edit/Delete per module) | Stored per user but **not enforced**: access still follows the role. **Old backend has fixed roles only.** | `src/components/masters/UsersTab.tsx` |
| Reports | All 7 reports (KPIs, charts, tables, calendar) | Computed in the browser from the mock orders. Old backend: `settings.reports` + `/desk` orders could feed most of them; no reporting endpoint. | `src/mocks/reports.ts`, `src/pages/ReportsPage.tsx` |
| Reports | "Stage Late (+Nd)" delay days | Mock 1 day. **Old backend has no per-stage due times.** "Overdue" days are real (due date vs top-bar date). | `src/mocks/reports.ts` |
| Reports | Export Excel / Export PDF | Excel = CSV download of the table; PDF = browser print → "Save as PDF". No server export. | `src/components/reports/exportCsv.ts`, `src/pages/ReportsPage.tsx` |

## B. Missing features in the old backend

| # | Feature | Old backend today | Where in the frontend |
|---|---|---|---|
| 1 | Forgot password / change own password | No endpoint. Only an Admin can set a password (`users.save`). | `src/pages/LoginPage.tsx`, `src/api/index.ts` |
| 1a | Staff ID login, workshop PIN, badge QR login, "remember this terminal" | `/login` takes `{ mobile, pass }` only; fixed 8-hour HttpOnly session. | `src/pages/LoginPage.tsx` |
| 1b | Public "workshop info" (name/unit, admin contact) before sign-in | Nothing is readable without a session. | `src/pages/LoginPage.tsx` |
| 2 | Server-side search, date filters, pagination | `GET /desk` returns **every** order on every call (refreshed every 60 s). The browser does the filtering. This gets slow as orders grow. | `src/hooks/useFilteredOrders.ts` |
| 3 | Photo upload | Photo goes as a base64 data URL inside the JSON body (max ~6 MB file). No multipart upload, no thumbnails: lists load full JPEGs. | `src/api/index.ts` (`bookOrder`, `photoUrl`) |
| 4 | Delete customers / karigars / items | No delete, only archive (`active: 0`). | Masters page (to build) |
| 5 | Per-capability permissions | Four fixed roles only (Admin, Counter, Workshop, Viewer). | `src/lib/permissions.ts` |
| 6 | Notifications / WhatsApp updates to customers | Not supported. The old UI only copies suggested text. | (to build) |
| 7 | Sign out in demo mode | Demo mode is always signed in as the Admin. `/login` is not handled in demo. | `src/components/layout/UserMenu.tsx` |
| 8 | Audit log history | Only the last 50 entries, Admin only, no filters. | Settings/Masters (to build) |

## C. Old-backend workarounds to remove later

- **Vite proxy origin rewrite** (`vite.config.ts`): the old server rejects POSTs unless
  `Origin` equals its own address, so the dev proxy rewrites it. With the new backend, use
  proper CORS/CSRF handling and remove the `configure`/`bypass` hacks.
- **`X-Workshop: 1` header** and **exact `Content-Type: application/json`**: old server CSRF checks (`src/api/client.ts`).
- **`X-Preview-Role` header**: demo-only role switching (`src/api/client.ts`, `src/auth/RoleSwitcher.tsx`).
- **Units**: weights in mg, touch ×100, money in paise, decimal **strings** on input.
  If the new backend changes units, update `src/api/types.ts` and `src/lib/format.ts`.
- **Timestamps** are `YYYY-MM-DDTHH:mm` in IST with no timezone. A new backend should send
  ISO-8601 with offset; then update the date helpers in `src/lib/format.ts`.
- **Stale-write guards**: `orders.move` needs the order's `rev`, and `orders.book` / `settings.save`
  need the settings `version` from `/desk`. Keep or replace these in the new API.
