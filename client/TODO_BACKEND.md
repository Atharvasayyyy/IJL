# TODO: things the backend does not support yet

The app is connected to `../backend` (the old `indian-jewelcast-oms` code, reorganised feature by
feature, data in Supabase Postgres, photos in a private Supabase Storage bucket). In live mode (the default) `src/data/fromDesk.ts` fills the
`src/mocks/` lists from `GET /desk`, and `src/data/writes.ts` sends the changes.
`VITE_DATA=mock` brings back the in-memory sample mode (no backend; used for the Vercel deploy).

## Done in live mode

- Login: real `POST /login` / `/logout`; `<AuthGuard>`; the signed-in user comes from `desk.me`.
- Top bar: date starts at the server date (`desk.at`); date-range filter (Orders list + Dashboard
  grams card); demo role switcher (`X-Preview-Role`, shown only when the backend runs in demo mode).
- Sidebar counters, Dashboard summary cards, stage table, order mix, gauge and trend are computed
  from `/desk` orders. "Total Grams (New Orders)" = orders booked in the top-bar date range
  (default: the top-bar date), open and delivered, vs the same number of days before.
- New Order saves with `orders.book` (photo uploaded, number assigned by the server). Stage dates
  and the automatic delivery date come from `POST /plan`; the date is sent only when changed by
  hand. "Delivery Risk Check" = `POST /estimate`. Charges and Notes fields. A repeat order can
  link to an earlier order of the same customer (`repeat`), reusing its photo; reason required.
- Job Card reads the saved order and its photo (`/photo/:id`). Workshop / Customer / Karigar
  copies (karigar copy: no customer contact or money), "Print all 3" (one page each),
  Compact / Full layout from `settings.format`, Download (PNG) and Share (phone share sheet;
  downloads where sharing images is not supported).
- Scan QR: after a scan, one next-action button opens an **Issue** dialog (`orders.move` "issue",
  optional weight out and karigar for the stage being left, recorded with "assign") or a
  **Receive** dialog (`orders.move` "receive", optional weight in and karigar). Issue and receive
  are separate steps; in between the order is "In Transit". Undo (after an Issue, Workshop/Admin)
  = receive + `rework` back + receive. Orders on hold show the reason and no move button.
  **Mark Delivered** (Admin, Counter) at the Delivery stage = `orders.move` "deliver" with the
  required collection proof (receives the order first if it is still in hand-off). Also on the
  Order Detail page.
- Masters: customers / karigars / items saved with `directory.save` (item category stored),
  delete = archive. Processes saved with `settings.save`. Users saved with `users.save`,
  delete = deactivate, permission ticks stored (not enforced, see B5).
- Reports use the live orders. "Upcoming" uses `settings.horizon`; "Total Grams of New Orders"
  includes orders already delivered; "Stage Late" delay = working time at the stage minus the
  time allowed there (`elapsed − limit`).
- Phones: the Vite dev server runs on https and on the local network (camera and saves need https).

Every open item below has a matching `// TODO: new backend` comment in the code.

## A. Still mock or frontend-only

| Page | What the design shows | What happens today | File |
|---|---|---|---|
| Login | "Mobile Number **or Staff ID**", "Password **or Workshop PIN**" | The backend takes a 10-digit mobile + password (12+ chars) only. | `src/pages/LoginPage.tsx` |
| Login | "Forgot PIN?" link | Notice to contact the Workshop Admin (admin resets via `users.save`). | `src/pages/LoginPage.tsx` |
| Login | "Keep me signed in on this terminal" | Checkbox does nothing; the session always lasts 8 hours. | `src/pages/LoginPage.tsx` |
| Login | "Scan Staff Badge QR" | Shows the design's notice; no scanning. | `src/pages/LoginPage.tsx` |
| Login | Workshop name and admin contact; order snapshot card | Fixed text and illustration; nothing is readable before sign-in. | `src/mocks/login.ts` |
| Dashboard | On-Time Target gauge target | 90 % fixed; no setting for it. | `src/data/fromDesk.ts` |
| Dashboard | Trend chart year | Current year only; no year picker. | `src/components/dashboard/TrendChart.tsx` |
| New Order | "Order No" shown before saving | A preview; the server assigns the number on save. | `src/pages/NewOrderPage.tsx` |
| Job Card | Header / footer text | `settings.header` / `settings.footer` are not printed yet (fixed IJPL title). | `src/pages/JobCardPage.tsx` |
| Job Card | QR code | Drawn in the browser (`JW:<orderNo>`, same as the server). Could switch to `qrUrl(no)`. | `src/components/QrCode.tsx` |
| Masters | Module permissions (View/Create/Edit/Delete per module) | Stored per user but **not enforced**: access follows the role. | `src/components/masters/UsersTab.tsx`, `src/mocks/masters.ts` |
| Reports | All 7 reports | Computed in the browser from `/desk` orders; no reporting endpoint. | `src/mocks/reports.ts`, `src/pages/ReportsPage.tsx` |
| Reports | Export Excel / Export PDF | Excel = CSV download; PDF = browser print → "Save as PDF". | `src/components/reports/exportCsv.ts` |

## B. Missing features in the old backend

| # | Feature | Old backend today | Where in the frontend |
|---|---|---|---|
| 1 | Forgot password / change own password | No endpoint. Only an Admin can set a password (`users.save`). | `src/pages/LoginPage.tsx`, `src/api/index.ts` |
| 1a | Staff ID login, workshop PIN, badge QR login, "remember this terminal" | `/login` takes `{ mobile, pass }` only; fixed 8-hour HttpOnly session. | `src/pages/LoginPage.tsx` |
| 1b | Public "workshop info" (name/unit, admin contact) before sign-in | Nothing is readable without a session. | `src/pages/LoginPage.tsx` |
| 2 | Server-side search, date filters, pagination | `GET /desk` returns **every** order on every call (refreshed every 60 s). The browser does the filtering. This gets slow as orders grow. | `src/hooks/useFilteredOrders.ts` |
| 3 | Photo upload | Photos are now stored in a **private Supabase Storage bucket** (the database keeps only the path; `GET /photo/:id` streams them, cached 1 h). Still: the photo goes as a base64 data URL inside the JSON body (max ~6 MB file), no multipart upload, no thumbnails: lists load full JPEGs (max 1600 px). | `src/api/index.ts` (`bookOrder`, `photoUrl`), `backend/src/features/photos/*` |
| 4 | Delete customers / karigars / items | No delete, only archive (`active: 0`). The Masters delete button archives; there is no restore button. | `src/data/writes.ts` (`archiveLive`) |
| 5 | Per-capability permissions | Four fixed roles only (Admin, Counter, Workshop, Viewer). | `src/lib/permissions.ts` |
| 6 | Notifications / WhatsApp updates to customers | Not supported. The old UI only copies suggested text. | (to build) |
| 7 | Sign out in demo mode | Demo mode is always signed in as the Admin. `/login` is not handled in demo. | `src/components/layout/UserMenu.tsx` |
| 8 | Audit log history | Only the last 50 entries, Admin only, no filters. | Settings/Masters (to build) |
| 9 | Order number prefix | Order numbers are always `JW…` (fixed in `backend/src/features/orders/orders.service.ts`, and the QR text is `JW:<no>`); the settings document has no prefix field. The Settings page shows the field disabled ("Coming soon"). Needs a `prefix` setting (and a rule for existing numbers). | `src/pages/SettingsPage.tsx` |

## C. Old-backend workarounds to remove later

- **Photos pass through the backend**: `GET /photo/:id` downloads each file from the private bucket and sends it
  on (keeps the same URL and the login check). A later API could hand out short-lived signed URLs instead.
- **Rollback switch** `DATABASE_PROVIDER=local` and `OLD_DATABASE_URL` (backend/.env): remove once Supabase is confirmed.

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
