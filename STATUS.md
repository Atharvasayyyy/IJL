# IJPL CRM: Project Status Report

**First checked:** 25-12-2026, against commit `8207869` (branch `main`), read-only.
**Updated:** 25-12-2026, after seven rounds of work (not committed yet). Each changed row was checked
again in the code and tested in a browser against a running demo backend (see "Changes since the first check").

---

## Summary

### Overall progress

**83 of 103 features done (81 %).** Another 14 are partly done and 6 are not started.
(First check: 47 done, 46 %.)

| Section | Done | Partly | Not started | Done % |
|---|---|---|---|---|
| A. Foundation | 11 | 0 | 0 | **100 %** |
| B. Login | 4 | 0 | 0 | **100 %** |
| C. Setup / Masters | 4 | 3 | 2 | **44 %** |
| D. Order booking | 15 | 0 | 0 | **100 %** |
| E. Job card | 7 | 0 | 0 | **100 %** |
| F. Production / order movement | 18 | 0 | 0 | **100 %** |
| G. Dashboards | 8 | 0 | 0 | **100 %** |
| H. Deliveries & reports | 6 | 4 | 1 | **55 %** |
| I. Orders list | 2 | 1 | 2 | **40 %** |
| J. New backend | 4 | 4 | 1 | **44 %** |
| K. Quality | 4 | 2 | 0 | **67 %** |
| **Total** | **83** | **14** | **6** | **81 %** |

**What this means:**
- The screens that have a Stitch design are built and connected to the backend: Login, Dashboard, New Order, Job Card, Scan QR, Masters and Reports.
- The **Order Detail drawer** opens from any order click (`?order=JW24001`) with Details / Stage Visits / History / Prediction tabs and **every order action** (issue, receive, hold, resume, rework, assign, promise date, note, deliver), shown only when role and state allow.
- Scan QR shows one next-action button that opens the same modal, plus "View full order".
- `/dashboard` now depends on the role: Admin keeps the workshop dashboard; **Counter desk**, **Workshop queue** (phones) and a read-only **Viewer tracker** for the others.
- Admins can now edit **Settings**, **Processes (stages)** and **Order Types** on screen. Stages come only from `settings.processes`; the frontend no longer has a fixed stage list.
- The data is now on **Supabase** (Postgres) and order photos in a **private Supabase Storage bucket**; the local PostgreSQL stays as a rollback (`DATABASE_PROVIDER=local`).
- The biggest gaps are the **Orders / Deliveries / Audit** pages.

### Changes since the first check

| Round | What changed | Main files |
|---|---|---|
| 1. "Built but broken" fixes | **Mark Delivered** with required proof (Admin, Counter) on Scan QR and Order Detail. Dashboard grams card follows the top-bar date range (default: the top-bar date). Reports: Upcoming uses `settings.horizon`; grams report includes delivered orders; Stage Late shows the real delay (`elapsed − limit`). Role switcher (demo only) and date-range filter in the top bar. Vite dev server on **https** and the local network (phones). 19 out-of-date TODO comments removed; `TODO_BACKEND.md` rewritten. | `components/orders/MarkDelivered.tsx`, `components/dashboard/SummaryCards.tsx`, `mocks/reports.ts`, `components/layout/TopBar.tsx`, `client/vite.config.ts` |
| 2. Scan QR | **No more issue + receive in one click.** One next-action button opens an **Issue** or **Receive** dialog (optional weight and karigar). Orders show "In Transit To …" in between. Orders on hold show the reason. Scan uses the stages saved on the order. Undo only after an Issue (Workshop/Admin). | `components/orders/StageMoveDialog.tsx`, `pages/ScanPage.tsx`, `mocks/scan.ts`, `data/writes.ts` |
| 3. New Order + Job Card | New Order: stage dates and delivery date from **`/plan`** (date sent only when changed by hand), **Delivery Risk Check** from `/estimate`, **Charges** and **Notes**, repeat order **linked to the original** (photo reused, reason required). Job Card: **Workshop / Customer / Karigar** copies, **Print all 3**, **Compact / Full** from `settings.format`, **Download** (PNG) and **Share**. | `pages/NewOrderPage.tsx`, `hooks/useBooking.ts`, `components/new-order/RiskCheck.tsx`, `pages/JobCardPage.tsx` |
| 4. Order Detail drawer + all actions | Drawer over any page via **`?order=`** (Orders list, Dashboard table, Reports, Deliveries by date, Scan "View full order"; old `/orders/:no` links redirect). Header: photo, QR, customer, type, New/Repeat, badges, promised date with **"Original: …"** when changed. Stage tracker from the order's own steps + Delivery, **In Transit** arrow, Delivered line. Tabs: Details (linked repeat order clickable), Stage Visits (bench time, transfer wait, weight in/out, red **Weight mismatch** from `checks`), History, Prediction (hidden when none). One modal for all 9 actions with the server's required fields; sends the current `rev`; toast + reload, drawer stays open; stale `rev` → "Updated by someone else, refreshing…". Buttons from `orderActions()` (role + state). Escape closes only the top overlay. Mock mode applies a copy of the server rules. Replaces `StageMoveDialog` and `MarkDelivered`. | `components/orders/OrderDrawer.tsx`, `components/orders/OrderActionDialog.tsx`, `data/moves.ts`, `mocks/orderDetail.ts`, `hooks/useOrderLink.ts`, `lib/orders.ts`, `pages/ScanPage.tsx` |
| 5. Role dashboards | Same `/dashboard` route, chosen by role (`pages/DashboardPage.tsx`). **Counter desk:** Follow Up / Ready to Collect / Due Soon / All Open tabs with counts; rows with photo, order no, customer, mobile, stage, due, status; **Mark Delivered** (shared deliver modal, Ready tab only) and **Copy message** (ready-made customer text); New Order and Scan QR buttons. **Workshop queue (mobile-first):** "My Department" from `settings.processes`, remembered in `localStorage`; To Receive / At Bench / On Hold / All; big cards with photo, order no, time in stage (red when stage late), due date; **Receive** / **Issue to next** open the shared modals; fixed **Scan QR** bar on phones. **Viewer:** All Open / In Transit / On Hold / Due Soon, no buttons, row opens the read-only drawer. All queue logic in `features/dashboard/queues.ts`; orders matched to stages **by stage id**, and the Admin "Process Status" counts now use ids too (tested: renaming a stage keeps its count). | `features/dashboard/*`, `pages/DashboardPage.tsx`, `data/fromDesk.ts` |
| 6. Settings, stages, order types | All three edit a **local draft** of the settings and send the whole object with the current `version` to `settings.save` only on **Save changes** (sticky save bar, Discard, "Leave without saving?" warning, browser-close warning). Limits are a Zod copy of the backend schema (`lib/settingsSchema.ts`). If someone else saved first: a message, and their version is loaded. **Settings (`/settings`):** opening/closing hour (closing must be later), closed weekdays (Sun–Sat chips), holidays (date picker, add/remove), transfer limit (minutes), upcoming window (1–90 days), job card header/footer/format; order number prefix shown disabled with "Coming soon" (`TODO_BACKEND.md` B9); warning that changing hours does not change saved stage durations. **Processes (`/masters/processes`):** fixed CAD–Factory list removed; add / rename / delete stages, Days/Hours toggle (1 working day = closing − opening hour), "Delivery" reserved, delete blocked with a message naming the order types / reports that use the stage. **Order Types (`/masters/order-types`):** list with Active switch, Duplicate, Archive/Restore (one must stay active), New order type; editor with name, Wholesale switch, drag-and-drop stage order (@dnd-kit: mouse, touch, keyboard), per-stage override (empty = stage default), add/remove stage, optional target total, live "Stages total = N working days". Dashboard cards, Orders list, Reports and the Workshop department list use **stage ids** and show the current stage name. Tested live: added "Polish", put it in Gold Ready Retail, booked an order of that type; its steps are CAD > CAM > Wax Setting > Casting > Polish > Factory. | `pages/SettingsPage.tsx`, `components/masters/ProcessesTab.tsx`, `components/masters/OrderTypesTab.tsx`, `features/settings/*`, `data/settings.ts`, `mocks/settings.ts`, `lib/settingsSchema.ts`, `lib/orders.ts` (`currentStageName`) |
| 7. Supabase move | Database on **Supabase** (session pooler, SSL, pool 10) and photos in a **private Storage bucket** (5 MB, JPEG). Tables now come from SQL files (`backend/supabase/migrations`, `npm run db:migrate`, recorded in `schema_migrations`) with **Row Level Security on every table and no policies** (Supabase's public API sees nothing). `.env` checked with Zod on start (names the variable and where to find it; never prints values). Booking uploads the photo **before** the transaction and deletes it if the save fails or the request was a repeat; repeat orders reuse the old file. `GET /photo/:id` unchanged for the frontend (streams from the bucket, `private, max-age=3600`; old byte rows still served). Rollback switch `DATABASE_PROVIDER=local`. New scripts: `db:migrate`, `db:seed`, `storage:setup`, `check:supabase`, `migrate:dry`, `migrate:apply`. Tested live: all `check:supabase` checks OK, 44 sample orders seeded, a booking with photo and its `/photo` read, the unchanged frontend showing bucket photos. 28/28 backend tests (fake bucket). | `backend/src/app/env.ts`, `backend/src/app/store.ts`, `backend/src/shared/migrations.ts`, `backend/src/features/photos/*`, `backend/scripts/*`, `backend/supabase/migrations/*`, `MIGRATION_PLAN.md` |

### Top things still missing (build them in this order)

1. **Orders list:** filter tabs, type/stage filters, pagination and CSV export (`client/src/pages/OrdersPage.tsx`). The top-bar date-range filter now works on it.
2. **Permissions decision:** per-module permissions are saved but **not enforced**. Either enforce them or remove the tick boxes.
3. **Deliveries page:** a calendar with a count per date and a list per date (placeholder today).
4. **Audit log view:** the backend sends the last 50 entries to Admins; no screen shows them.
5. **Job card header / footer** from `settings.header` / `settings.footer` (the title is still fixed).
6. **Karigar workload** overview and the report builder / `settings.reports`.

### Built but broken or not working

| Problem | Where |
|---|---|
| **`backend/.env`: `SUPABASE_URL` holds an API key instead of the Project URL**, and `DATABASE_SSL` still says off. The server stops on start and names the variable. Fix: put `https://<project-ref>.supabase.co` there or leave it empty (it is then taken from `DATABASE_URL`); set `DATABASE_SSL=true`. | `backend/.env` |
| The Orders page still shows the banner *"Placeholder … live from the old backend"*. | `client/src/components/PageHeader.tsx` (`PlaceholderNote`) |
| The build warns that the main JavaScript file is large (858 kB). It works, but it loads slower on phones. (The 295 kB image library for Download/Share is loaded only when used.) | `npm run build` output |

**Fixed since the first check:** orders can be delivered; grams card label and number match; role switcher and date-range filter are on screen; Upcoming uses `horizon`; grams report includes delivered orders; Stage Late shows the real delay; Scan uses the order's own stages; stages are matched by id (renaming keeps the counts); phones work over https; out-of-date comments and `TODO_BACKEND.md` cleaned up.

### Built differently from the requirements

| Requirement | What is built | Proof |
|---|---|---|
| Order numbers **RCC…** | **JW** + number (JW24001…), fixed in code; no prefix setting | `backend/src/features/orders/orders.service.ts:88` |
| Supabase + Express backend | ✅ **Supabase** Postgres + Storage now. Still a plain Node `http` server (no Express). | `backend/src/shared/database.ts`, `backend/src/app/router.ts` |
| JWT cookie | Random session token in an HttpOnly cookie, kept **in server memory** (8 h; a restart signs everyone out) | `backend/src/features/auth/sessions.ts` |
| Photos in Supabase Storage | ✅ Now built as required: private bucket, the database keeps only the path; `/photo/:id` streams the file after the login check | `backend/src/features/photos/*` |
| Database migrations, foreign keys | SQL migration files (`backend/supabase/migrations`, `npm run db:migrate`). Same tables as before on purpose (hosting move only): **no foreign keys**; two unique indexes plus unique columns; each order is **one JSON document** (`jobs.body`). | `backend/supabase/migrations/0001_initial_schema.sql` |
| Delete (masters) | **Archive** (`active: 0`). Users are **deactivated**. No restore button; adding the same mobile/name again brings the record back. | `client/src/data/writes.ts` (`archiveLive`, `archiveUserLive`, `archivedMatch`) |
| Custom permissions | **4 fixed roles.** Per-module ticks are saved but not checked anywhere. | `client/src/lib/permissions.ts`, `backend/src/features/users/users.service.ts` |
| Delivery date from `/plan` | ✅ Now built as required: from `/plan`, sent only when changed by hand | `client/src/pages/NewOrderPage.tsx`, `client/src/hooks/useBooking.ts` |
| Process master (add stages) | ✅ Now built as required: stages come from `settings.processes` (1–25, "Delivery" reserved). Each order keeps a copy of its stages, so existing orders keep their own steps; lists show the current name by stage id. No backend change was needed. | `client/src/components/masters/ProcessesTab.tsx`, `client/src/lib/orders.ts` (`currentStageName`) |
| Scan: issue then receive | ✅ Now built as required: separate Issue and Receive steps in the shared action modal (optional weight; karigar on Receive) | `client/src/pages/ScanPage.tsx`, `client/src/components/orders/OrderActionDialog.tsx` |
| Saved reports from settings | **7 fixed reports** in the frontend; `settings.reports` from the server is not used. No report builder. | `client/src/mocks/reports.ts` |
| Excel / PDF export | Excel = **CSV** file; PDF = browser **print** | `client/src/components/reports/exportCsv.ts`, `client/src/pages/ReportsPage.tsx` |
| Job card copies | ✅ Workshop / Customer / Karigar copies. **Header and footer text are still fixed**, not from settings. | `client/src/pages/JobCardPage.tsx` |
| QR image from server | QR drawn **in the browser** (same text `JW:<no>`). The server `/qr/…` also works. | `client/src/components/QrCode.tsx` |

### Questions for your senior or the client

1. **Order number:** should it be **RCC** or **JW**? Where should numbering start? Can the prefix change later?
2. **Server:** the database is now on Supabase. Is Express required, or is the current Node server fine?
3. **Hosting:** where will the backend and database run in production (office PC, VPS, cloud)? Phones need **https** for the camera and saves.
4. **Delete or archive** for customers, karigars, items and users? Is a "Restore" button needed?
5. **Permissions:** are the 4 fixed roles enough, or must the per-module View/Create/Edit/Delete ticks really control access?
6. **Login:** are Staff ID, Workshop PIN, staff-badge QR login and "keep me signed in" really needed? The backend only has mobile + password.
7. **Job card:** I built three copies. The Karigar copy leaves out the customer's name, mobile, charges and advance; the Customer copy adds "Please bring this card to collect your order". Is that right?
8. **New Order:** Charges and Notes are now on the form (the design doesn't show them). Keep them?
9. **Stage moves:** weight and karigar are **optional** in the Issue/Receive dialogs. Must they be compulsory at some stages?
10. **Designs:** are there Stitch designs for Order Detail, Orders list, Deliveries, Settings, Counter desk, Workshop queue and Viewer?
11. **Reports:** is a report builder needed, or are the 7 fixed reports enough? Is the 90 % on-time target fixed or a setting?

---

## Step 1: Checks

### 1.1 Folder structure (without node_modules, dist, data)

```
ijpl-crm/
├── README.md                 main guide (PostgreSQL setup, run, deploy, troubleshooting)
├── STATUS.md                 this report
├── backend/                  API server (Node 22+, TypeScript, PostgreSQL)
│   ├── .env                  your settings (git-ignored; password still to fill in)
│   ├── .env.example
│   ├── README.md
│   ├── package.json  tsconfig.json
│   ├── src/
│   │   ├── server.ts
│   │   ├── app/              config.ts  http.ts  router.ts  store.ts
│   │   ├── shared/           database.ts  time.ts  validation.ts
│   │   └── features/
│   │       ├── actions/      actions.routes.ts  actions.service.ts
│   │       ├── audit/        audit.service.ts
│   │       ├── auth/         auth.routes.ts  current-user.ts  sessions.ts
│   │       ├── demo/         sample-photos.ts  seed.ts
│   │       ├── desk/         desk.routes.ts  desk.service.ts
│   │       ├── directory/    directory.schema.ts  directory.service.ts
│   │       ├── migration/    backup.ts  cli.ts  transfer.ts
│   │       ├── orders/       order.create.ts  order.forecast.ts  order.move.ts  order.plan.ts
│   │       │                 order.schema.ts  order.stats.ts  orders.routes.ts  orders.service.ts
│   │       ├── photos/       photo.process.ts  photos.routes.ts  photos.service.ts
│   │       ├── qr/           qr.routes.ts
│   │       ├── settings/     settings.defaults.ts  settings.schema.ts  settings.service.ts
│   │       └── users/        users.schema.ts  users.service.ts
│   └── test/                 http.ts  storage.ts  workshop.ts
└── client/                   React app
    ├── .env.example  CLAUDE.md  README.md  TODO_BACKEND.md
    ├── docs/PAGE_WIRING.md
    ├── index.html  package.json  tsconfig.json  vercel.json  vite.config.ts
    ├── public/favicon.svg
    ├── scripts/check-backend.mjs
    └── src/
        ├── main.tsx  router.tsx  index.css
        ├── api/              client.ts  index.ts  types.ts
        ├── auth/             AuthGuard.tsx  RoleSwitcher.tsx  useAuth.ts  useSession.ts
        ├── data/             DeskSync.tsx  fromDesk.ts  mode.ts  moves.ts  refresh.ts  settings.ts  writes.ts
        ├── hooks/            useBooking.ts  useDesk.ts  useFilteredOrders.ts  useQrCamera.ts  useWrite.ts
        ├── lib/              cn.ts  filters.tsx  format.ts  orders.ts  permissions.ts  settingsSchema.ts  workdays.ts
        ├── mocks/            dashboard.ts  jobCards.ts  login.ts  masters.ts  newOrder.ts
        │                     orderDetail.ts  reports.ts  scan.ts  session.ts  settings.ts
        ├── pages/            DashboardPage  JobCardPage  LoginPage  MastersPage  NewOrderPage
        │                     OrderDetailPage (redirect)  OrdersPage  Placeholders  ReportsPage  ScanPage  SettingsPage
        └── components/
            ├── PageHeader.tsx  QrCode.tsx
            ├── dashboard/    DeliveryCalendar  OrderMix  OrdersPanel  ProcessStatus
            │                 SummaryCards  TargetGauge  TrendChart  cardClass
            ├── layout/       AppLayout  DateFilter  Sidebar  TopBar  UserMenu  nav
            ├── masters/      ContactsTab  ItemsTab  OrderTypesTab  ProcessesTab  UsersTab  ui
            ├── new-order/    CustomerField  PhotoUpload  ProcessTimeline  RiskCheck  Segmented  styles
            ├── orders/       OrderActionDialog  OrderDrawer  OrderLink  OrdersTable
            ├── reports/      BarChart  DeliveriesByDate  RangePicker  exportCsv
            └── ui/           Badge Button Card Drawer EmptyState FormField Loader Modal Select
                              StagePill StageTracker StatCard StatusBadge Table Toast index overlay
```

There is no `server/` folder. The backend is `backend/`.

### 1.2 Build and tests

| Check | Result |
|---|---|
| `client`: `npm run build` (tsc + vite) | ✅ **Passes.** One warning: the main JS file is 858 kB (over 500 kB). |
| `client`: `npm run typecheck` | ✅ No errors |
| `client`: tests | ❌ **None exist** (no test files, no test script). The fixes were tested with browser scripts against a demo backend instead. |
| `backend`: `npm run check` (tsc) | ✅ No errors. The backend has no build step; it runs TypeScript directly. |
| `backend`: `npm test` | ✅ **21 / 21 pass.** They use an in-memory PostgreSQL (PGlite), not your database. |

The 21 backend tests:
- HTTP: password mode, origin protection, five order types, photos, logout and restart.
- Role privacy in demo mode.
- Failed booking rolls back; request retry, revision conflict and price privacy.
- Roles, disabled users, passwords and duplicate mobile; settings version lock.
- QR decode and photo check; demo isolation; backup/restore; migration import.
- Working-hours calendar, routes and lead times, required fields, rework keeps the promise date, delivery proof, forecasts, weight mismatch, Delivery step, custom types, and report settings.

### 1.3 Is the frontend connected to the backend?

**Yes**, to the new `backend/` folder, which now uses **Supabase** (Postgres + Storage); not to the old `indian-jewelcast-oms`. The server is plain Node `http`, not Express.

| Item | Status | Proof |
|---|---|---|
| Vite proxy | ✅ `/login /logout /desk /photo /qr /plan /estimate /action/*` are forwarded to `BACKEND`, default **`http://127.0.0.1:4178`** (`backend` → `npm run dev`). The address can be changed in `client/.env`. The dev server answers **http** and **https** on the same port (https for phones on the local network). | `client/vite.config.ts` |
| api/ layer | ✅ `client.ts` (fetch, 401, errors, `write()` adds a `request` UUID), `index.ts` (typed functions), `types.ts` | `client/src/api/` |
| Live vs mock switch | ✅ Live by default; `VITE_DATA=mock` uses built-in sample data (the Vercel build does this) | `client/src/data/mode.ts`, `client/vercel.json` |
| How pages get live data | `DeskSync` loads `GET /desk`, then `fromDesk.ts` copies it into the lists in `src/mocks/` that the designed pages read. Saves go through `src/data/writes.ts`. | `client/src/data/` |
| Backend port 4178 | Sample mode (`npm run dev`, schema `demo`). Real mode is `npm start` on 4179 (schema `public`). | `backend/src/app/config.ts` |
| Database | Local PostgreSQL, `DATABASE_URL=postgresql://postgres:…@localhost:5432/ijpl_crm`. The database is created automatically. | `backend/.env.example`, `backend/src/shared/database.ts` |

### 1.4 TODO / FIXME comments

There are now **18** TODO lines (no FIXME); the first check found 41. The out-of-date ones were removed or corrected. All of these are still true:

| # | File:line | Says |
|---|---|---|
| 1 | `client/src/api/index.ts:29` | forgot password / change own password |
| 2 | `client/src/api/index.ts:57` | photos sent as base64 in JSON |
| 3 | `client/src/api/index.ts:93` | real file upload instead of base64 |
| 4 | `client/src/components/dashboard/OrdersPanel.tsx:73` | full history, photo and QR on the Order Detail page |
| 5 | `client/src/components/dashboard/TrendChart.tsx:53` | year picker |
| 6 | `client/src/components/masters/UsersTab.tsx:32` | enforce per-module permissions |
| 7 | `client/src/components/QrCode.tsx:8` | keep payload or use qrUrl |
| 8 | `client/src/components/reports/exportCsv.ts:3` | real .xlsx export |
| 9 | `client/src/data/fromDesk.ts:151` | 90 % target as a setting |
| 10 | `client/src/hooks/useFilteredOrders.ts:6` | server-side search, date filter and pagination |
| 11 | `client/src/mocks/masters.ts:183` | per-module rights; access follows role |
| 12 | `client/src/mocks/reports.ts:6` | reporting endpoint |
| 13 | `client/src/pages/LoginPage.tsx:209` | self-service PIN reset |
| 14 | `client/src/pages/LoginPage.tsx:246` | "keep me signed in" |
| 15 | `client/src/pages/LoginPage.tsx:284` | staff badge QR login |
| 16 | `client/src/pages/NewOrderPage.tsx:317` | order number is only a preview |
| 17 | `client/src/pages/ReportsPage.tsx:53` | server-side reports |
| 18 | `client/src/pages/ScanPage.tsx:492` | link to /orders/:no ("View Full Order" opens the job card) |

### 1.5 `client/TODO_BACKEND.md`

Rewritten: a "Done in live mode" list, section A with only what is still mock or frontend-only, then sections B and C. The full content is in [Appendix: TODO_BACKEND.md](#appendix-client-todo_backendmd) at the end.

---

## Step 2: Feature by feature

**Status key:** ✅ Done · 🟡 Partly done · ❌ Not started.

**"Connected to API?" key:**
- **Yes:** uses the backend in live mode.
- **Mock:** fixed or sample values.
- **No:** frontend only.

Paths start at `client/src/` unless they begin with `backend/`.

### A. Foundation

| Feature | Status | Frontend file | Connected to API? | Notes |
|---|---|---|---|---|
| React + Vite + TypeScript + Tailwind | ✅ | `client/package.json`, `vite.config.ts`, `index.css` | n/a | React 19, Vite, TS, Tailwind v4, React Router, TanStack Query, RHF + Zod |
| Routing (all pages) | ✅ | `router.tsx` | n/a | Every page has a route. **Deliveries is a placeholder** (`pages/Placeholders.tsx`). |
| api/ layer (client.ts, write() with request id, typed functions) | ✅ | `api/client.ts`, `api/index.ts` | Yes | `write()` adds `request: crypto.randomUUID()`; `useWrite` keeps one id per form (`hooks/useWrite.ts`) |
| TypeScript types for API data | ✅ | `api/types.ts` | Yes | |
| useDesk / data hooks, auto refresh every 60 s | ✅ | `hooks/useDesk.ts`, `data/DeskSync.tsx` | Yes | `refetchInterval: 60_000` plus refresh on window focus and after each save |
| Format helpers (mg→g, touch→%, paise→₹, minutes↔days, IST dates) | ✅ | `lib/format.ts` | n/a | `formatWeight`, `formatTouch`, `formatMoney`/`formatRupees`, `minutesToDays`/`daysToMinutes`, `formatStamp`/`formatDmy` |
| Order status helper (8 statuses) | ✅ | `lib/format.ts` (`orderStatus`, `STATUS_TONE`, `STATUS_RANK`) | n/a | Overdue, On Hold, Stage Late, In Transit, At Risk, Ready to Collect, Delivered, On Time |
| Role permission helper | ✅ | `lib/permissions.ts` | n/a | 4 fixed roles (Admin, Counter, Workshop, Viewer), page and action rules |
| Shared UI components | ✅ | `components/ui/*` | n/a | All 12 exist. The designed pages mostly use their own Stitch-styled parts; the kit is used by Orders, Order Detail and the guards. |
| App layout (sidebar, top bar, mobile menu) | ✅ | `components/layout/AppLayout.tsx`, `Sidebar.tsx`, `TopBar.tsx` | Yes | Sidebar counters come from /desk |
| Demo role switcher | ✅ | `auth/RoleSwitcher.tsx`, `components/layout/TopBar.tsx` | Yes (`X-Preview-Role`) | In the top bar when the backend runs in demo mode (tablet and desktop widths) |

### B. Login

| Feature | Status | Frontend file | Connected to API? | Notes |
|---|---|---|---|---|
| Login page UI | ✅ | `pages/LoginPage.tsx` | — | Stitch design. Extras are frontend-only: Staff ID/PIN wording, "Forgot PIN" notice, "keep me signed in" (does nothing), badge QR (notice only). |
| Login API connected, errors shown | ✅ | `pages/LoginPage.tsx:76` | Yes | `POST /login {mobile, pass}`; 400/401 shows "Check your Staff ID…". In sample mode any login works. |
| Logout | ✅ | `auth/useSession.ts`, `components/layout/UserMenu.tsx` | Yes | `POST /logout`, clears the cache, goes to /login |
| Redirect to login on 401 / auth guard | ✅ | `auth/AuthGuard.tsx`, `router.tsx` | Yes | Goes back to the page you came from after login |

### C. Setup / Masters (Admin)

| Feature | Status | Frontend file | Connected to API? | Notes |
|---|---|---|---|---|
| Customer master: list, add, edit, archive/restore, search | 🟡 | `components/masters/ContactsTab.tsx`, `data/writes.ts` | Yes (`directory.save`) | Delete = archive. **No restore button**: re-adding the same mobile reactivates the record. |
| Karigar master: list, add, edit, archive/restore | 🟡 | `components/masters/ContactsTab.tsx` | Yes | Same as customers: no restore button |
| Item master: list, add, edit, archive | ✅ | `components/masters/ItemsTab.tsx` | Yes | With category. Delete = archive (no permanent delete, so old orders keep the name). |
| User master: list, add, edit, role, active, password, permissions | 🟡 | `components/masters/UsersTab.tsx` | Yes (`users.save`) | Password ≥ 12 characters. Delete = deactivate; no "show inactive / reactivate" view. **Permissions saved but not enforced.** |
| Process master: add/edit/delete stage, days/hours toggle | ✅ | `components/masters/ProcessesTab.tsx` | Yes (`settings.save`) | Add, rename, delete; Days/Hours toggle with 1 day = closing − opening hour; "Delivery" reserved; delete blocked while an order type or report uses the stage (the message names them). |
| Order type editor | ✅ | `components/masters/OrderTypesTab.tsx` | Yes (`settings.save`) | Own tab `/masters/order-types`: new, duplicate, active toggle, archive/restore (one must stay active), wholesale toggle, drag-and-drop stage order, per-stage override, add/remove stage, target total, live total in working days. |
| Settings: hours, closed days, holidays, transfer limit, upcoming window, job card header/footer/format | ✅ | `pages/SettingsPage.tsx`, `features/settings/useSettingsDraft.tsx` | Yes (`settings.save`) | Draft + Save changes with `version`; conflict message and reload; unsaved-changes warning. Header/footer are saved but not printed on the job card yet. |
| Order number prefix (JW / RCC) | ❌ | `pages/SettingsPage.tsx` (disabled, "Coming soon") | No | Fixed "JW" in `backend/src/features/orders/orders.service.ts:88`; `TODO_BACKEND.md` B9 |
| Audit log view | ❌ | — | No | Backend sends `desk.audit` (last 50, Admin) from `backend/src/features/audit/audit.service.ts`; no screen uses it |

### D. Order booking

| Feature | Status | Frontend file | Connected to API? | Notes |
|---|---|---|---|---|
| New Order form matches Stitch design | ✅ | `pages/NewOrderPage.tsx`, `components/new-order/*` | — | Not compared to the design again in this check |
| Order type dropdown from settings | ✅ | `pages/NewOrderPage.tsx`, `data/fromDesk.ts` (`orderTypes`) | Yes | Active types only |
| Auto delivery date from /plan (not sent if unchanged) | ✅ | `pages/NewOrderPage.tsx`, `hooks/useBooking.ts` (`usePlan`) | Yes | From `POST /plan` (shop hours, holidays). Sent only when changed by hand. Mock mode still plans by day in the browser. |
| Editable delivery date | ✅ | `pages/NewOrderPage.tsx` | Yes | Can't be before the order date |
| Process timeline preview | ✅ | `components/new-order/ProcessTimeline.tsx` | Yes | Stage dates and durations from `/plan` |
| Customer search + auto-fill | ✅ | `components/new-order/CustomerField.tsx` | Yes | Customers from /desk; "existing / new" badge; same-mobile, different-name check |
| Import from phone contacts | ✅ | `components/new-order/CustomerField.tsx` | No (browser only) | Works only in Chrome on Android (Contact Picker) |
| Mobile, touch %, weight, owner, metal, advance, charges, notes | ✅ | `pages/NewOrderPage.tsx`, `data/writes.ts` (`bookLive`) | Yes | Charges and Notes added (not in the design); both saved and printed on the job card |
| Item field only for wholesale | ✅ | `pages/NewOrderPage.tsx` | Yes | Items from /desk |
| Required photo, preview, size limit | ✅ | `components/new-order/PhotoUpload.tsx` | Yes | JPEG/PNG/WebP, max 6 MB; backend resizes |
| Repeat order — link to old order, reuse photo, reason | ✅ | `pages/NewOrderPage.tsx`, `mocks/newOrder.ts` (`pastOrdersFor`) | Yes (`repeat`) | Pick an earlier order of the same mobile; its photo is reused unless a new one is added; reason required |
| Delivery estimate / risk check (/estimate) | ✅ | `components/new-order/RiskCheck.tsx`, `hooks/useBooking.ts` (`useEstimate`) | Yes | On track / At risk, forecast date, stages learned from past orders, queue per stage. Updates as you type. |
| Required field validation | ✅ | `pages/NewOrderPage.tsx` (zod schema) | — | |
| Submit (orders.book) with success message | ✅ | `data/writes.ts` (`bookLive`) | Yes | Toast "Order JW… saved"; tested earlier against the backend |
| Save & Print Job Card | ✅ | `pages/NewOrderPage.tsx`, `pages/JobCardPage.tsx` (`?print=1`) | Yes | |

### E. Job card

| Feature | Status | Frontend file | Connected to API? | Notes |
|---|---|---|---|---|
| Job card page (Workshop / Customer / Karigar copies) | ✅ | `pages/JobCardPage.tsx` | Yes | Three copies (tabs) and "Print all 3" (one page each). Karigar copy has no customer contact or money. Header text still fixed. |
| QR code image | ✅ | `components/QrCode.tsx` | No (drawn in browser) | Same content as the server QR: `JW:<no>` |
| Design photo | ✅ | `pages/JobCardPage.tsx` | Yes (`/photo/:id`) | Printed in greyscale |
| 9 writing lines | ✅ | `pages/JobCardPage.tsx` | — | Full format: typed notes plus 9 lines (7 when there are notes) |
| Print CSS (A5 Compact / Full) | ✅ | `index.css` (`@page size: A5`), `pages/JobCardPage.tsx` | Yes (`settings.format`) | Compact = small photo + notes, no writing lines |
| Download as image | ✅ | `pages/JobCardPage.tsx` | — | PNG of the copy on screen (`html-to-image`, loaded on demand) |
| Share | ✅ | `pages/JobCardPage.tsx` | — | Phone share sheet with the PNG; image prepared in advance so the tap counts. Downloads where sharing images isn't supported. |

### F. Production / order movement

| Feature | Status | Frontend file | Connected to API? | Notes |
|---|---|---|---|---|
| Order detail (header, photo, QR, badges, original vs latest date) | ✅ | `components/orders/OrderDrawer.tsx` (mounted in `components/layout/AppLayout.tsx`) | Yes | Drawer opened by `?order=` from any page (`hooks/useOrderLink.ts`). "Original: …" shown when the promise changed. No Stitch design was supplied: app style. |
| Stage tracker (done / current / in transit / delivered) | ✅ | `components/ui/StageTracker.tsx`, `OrderDrawer.tsx` | Yes | Order's own steps + Delivery; "In Transit: X → Y" line; "Delivered … · proof" line |
| Details tab | ✅ | `OrderDrawer.tsx` (`Details`) | Yes | Purity, weight, metal owner/colour, advance/charges (Admin/Counter), item, notes, New/Repeat, linked order (opens it), repeat reason, handled by |
| Stage Visits tab (weight in/out, mismatch) | ✅ | `OrderDrawer.tsx` (`Visits`) | Yes | Stage, karigar, entered, exited, at bench, transfer wait, in/out g; red "Weight mismatch" from the server's `checks` |
| History tab | ✅ | `OrderDrawer.tsx` (`History`) | Yes | Newest first: action, time, detail, user |
| Prediction tab | ✅ | `OrderDrawer.tsx` (`PredictionTab`) | Yes | Expected finish, risk, work left, per-stage evidence; tab hidden when `prediction` is null |
| Issue (with weight) | ✅ | `components/orders/OrderActionDialog.tsx`, `data/moves.ts` (`runMove`) | Yes | "From X → To Y", optional weight out and optional karigar who worked on the stage (a changed karigar is saved with "assign" first) |
| Receive (with weight + karigar) | ✅ | `OrderActionDialog.tsx` | Yes | Optional weight in (shows issued weight) and karigar (not at Delivery) |
| Hold / Resume | ✅ | `OrderActionDialog.tsx` | Yes | Hold needs a reason; Resume shows the hold reason |
| Rework (back to earlier stage) | ✅ | `OrderActionDialog.tsx` | Yes | "Send back to" current or earlier stage + required reason; Admin/Workshop. Scan "Undo" uses `data/moves.ts` (`undoIssue`) |
| Assign karigar | ✅ | `OrderActionDialog.tsx` | Yes | Karigar required; hidden at Delivery and while in transit |
| Change promise date | ✅ | `OrderActionDialog.tsx` | Yes | Date-time picker (future only) + required reason; Admin/Counter |
| Add note | ✅ | `OrderActionDialog.tsx` | Yes | Required text |
| Mark delivered (with proof) | ✅ | `OrderActionDialog.tsx` | Yes | Only at Delivery, received, not on hold; proof required; Admin/Counter |
| Buttons only when role + state allow | ✅ | `lib/orders.ts` (`orderActions`), `OrderDrawer.tsx`, `pages/ScanPage.tsx` | — | Tested: Workshop has no promise/deliver; Counter has no rework; Viewer has no buttons; on hold only Resume / Promise / Note |
| Stale order (rev) handling | ✅ | `data/moves.ts` (`isStale`, `runMove`), `OrderActionDialog.tsx` | Yes | Sends the shown `rev`; on conflict shows "Updated by someone else, refreshing…" and reloads `/desk` at once |
| QR scan page: camera, upload image, type number | ✅ | `pages/ScanPage.tsx`, `hooks/useQrCamera.ts` | Yes | jsQR. The camera needs https or localhost. |
| After scan — correct next-action button | ✅ | `pages/ScanPage.tsx`, `mocks/scan.ts` (`nextAction`) | Yes | One button (Issue / Receive / Mark Delivered) opens the shared modal; "View full order" opens the drawer |

### G. Dashboards

| Feature | Status | Frontend file | Connected to API? | Notes |
|---|---|---|---|---|
| Admin dashboard — pending, overdue, due soon, new grams | ✅ | `components/dashboard/SummaryCards.tsx`, `data/fromDesk.ts` | Yes (computed in browser) | Grams card = orders booked in the top-bar date range (default: the top-bar date), open and delivered |
| Per-stage "In process" and "Delayed" | ✅ | `components/dashboard/ProcessStatus.tsx`, `features/dashboard/queues.ts` (`stageCounts`) | Yes | Counted by stage id, so renamed stages keep their orders |
| Upcoming deliveries table | ✅ | `components/dashboard/OrdersPanel.tsx` | Yes | All / Overdue / On Time filter, search, 6 per page |
| Calendar widget | ✅ | `components/dashboard/DeliveryCalendar.tsx` | Yes | Click a day to filter the table |
| Date filter | ✅ | `components/layout/TopBar.tsx`, `components/layout/DateFilter.tsx` | Yes | Working day + date-range filter in the top bar |
| Counter desk (Follow Up, Ready to Collect, Due Soon, All Open) | ✅ | `features/dashboard/CounterDesk.tsx`, `queues.ts` (`counterQueue`, `customerMessage`) | Yes | Counts per tab; Mark Delivered on Ready tab; Copy message; New Order + Scan QR |
| Workshop queue (department, To Receive, At Bench, On Hold), mobile | ✅ | `features/dashboard/WorkshopQueue.tsx`, `queues.ts` (`workshopQueue`, `workshopAction`) | Yes | Department list from `settings.processes`, saved in `localStorage`; Receive / Issue buttons; fixed Scan QR bar on phones |
| Viewer tracker (read only) | ✅ | `features/dashboard/ViewerBoard.tsx`, `queues.ts` (`viewerQueue`) | Yes | All Open / In Transit / On Hold / Due Soon; no buttons; drawer shows no actions |

Also on the dashboard (not in the requirement list): an on-time gauge with a fixed 90 % target, a monthly trend for the current year only, and the order mix by type.

### H. Deliveries & reports

| Feature | Status | Frontend file | Connected to API? | Notes |
|---|---|---|---|---|
| Deliveries calendar page (count per date, list per date) | 🟡 | `pages/Placeholders.tsx` (page), `components/reports/DeliveriesByDate.tsx` | Yes | The `/deliveries` page is a **placeholder**. The same idea exists as the "Deliveries by Date" report. |
| Reports page with saved reports list | 🟡 | `pages/ReportsPage.tsx` | Yes | **7 fixed reports**; `settings.reports` from the server is not used |
| Report metrics (pending, overdue, new, upcoming, blocked, late, transit, ready, delivered, repeat, rework, risk) | 🟡 | `lib/orders.ts` (`REPORT_METRIC_LABEL`, `reportOrders`) | — | Helper for all 12 exists but **no screen uses it** |
| Total delayed orders report | ✅ | `mocks/reports.ts` | Yes | Stage Late delay = working time at the stage minus the time allowed (hours under a day) |
| Total grams of new orders report | ✅ | `mocks/reports.ts` | Yes | Orders booked in the range, open and delivered |
| Retail / Wholesale / Silver pending | ✅ | `mocks/reports.ts` | Yes | Tied to type ids `retail`, `wholesale`, `silver` |
| Next N days deliveries | ✅ | `mocks/reports.ts` | Yes | Uses `settings.horizon` |
| Charts | ✅ | `components/reports/BarChart.tsx` | Yes | |
| CSV export | ✅ | `components/reports/exportCsv.ts` | Yes | "Export Excel" = CSV; "Export PDF" = print |
| Report builder (Admin) | ❌ | — | — | |
| Overview: stage-wise, type-wise, karigar workload | 🟡 | `components/dashboard/ProcessStatus.tsx`, `OrderMix.tsx` | Yes | Stage-wise ✅, type-wise ✅ (top 4). **Karigar workload ❌.** |

### I. Orders list

| Feature | Status | Frontend file | Connected to API? | Notes |
|---|---|---|---|---|
| Filter tabs, filters (type, stage, date, search) | 🟡 | `pages/OrdersPage.tsx`, `hooks/useFilteredOrders.ts` | Yes | Top-bar search and date-range filter work. No tabs, no type/stage filter. |
| Table with photo, status, stage | ✅ | `components/orders/OrdersTable.tsx` | Yes | Old placeholder style, sorted by urgency |
| Pagination | ❌ | — | — | All orders on one page |
| CSV export | ❌ | — | — | |
| Row click opens order detail | ✅ | `components/orders/OrdersTable.tsx:80` | Yes | Goes to `/orders/:no` |

### J. New backend

The requirement is "Supabase + Express". The real backend is in `backend/` and works, but it is built differently (see the notes).

| Feature | Status | File | Connected? | Notes |
|---|---|---|---|---|
| Express server setup | 🟡 | `backend/src/server.ts`, `backend/src/app/router.ts` | Yes | A working server with plain Node `http`, **not Express** |
| Supabase connection (.env, service key only on server) | ✅ | `backend/src/app/env.ts`, `backend/src/shared/database.ts`, `backend/.env.example` | Yes | Session pooler (5432), SSL, pool 10; values checked with Zod on start; service_role key only in `backend/.env` (used for Storage). `npm run check:supabase` = OK/FAIL health check. |
| Database migrations (tables, foreign keys, indexes) | 🟡 | `backend/supabase/migrations/*.sql`, `backend/src/shared/migrations.ts` | Yes | 2 migration files (all 7 tables + indexes + RLS; photos path). **No foreign keys** (same tables as before on purpose). Orders are JSON in `jobs.body`. |
| Seed data | ✅ | `backend/src/features/demo/seed.ts` | Yes | `npm run dev` fills schema `demo`: 3 users, 14 customers, 4 karigars, 7 items, 14 open + 30 delivered orders |
| Auth (mobile + password, JWT cookie) | 🟡 | `backend/src/features/auth/*` | Yes | Mobile + scrypt password ✅, HttpOnly cookie ✅, 8 login tries per 10 min ✅. **Not JWT**: sessions in memory. |
| API groups: auth, orders, movement, masters, settings, reports, dashboard, photos, QR | 🟡 | `backend/src/features/*/…routes.ts` | Yes | Has `/login /logout`, `/desk` (everything at once), `/plan /estimate`, `/action/{orders.book, orders.move, settings.save, directory.save, users.save}`, `/photo/:id` (from the Supabase Storage bucket), `/qr/:no`. **No separate reports or dashboard endpoints.** |
| Business logic ported from old workshop.ts, with tests | ✅ | `backend/src/features/orders/*`, `backend/test/*` | — | 21 tests pass |
| Server-side pagination and SQL dashboard counts | ❌ | — | — | `/desk` returns every order; counts are done in the browser (`client/src/data/fromDesk.ts`) |
| Frontend switched to the new backend | ✅ | `client/vite.config.ts`, `client/src/data/*` | Yes | Points at `backend/` (port 4178 by default) |

Backend extras not in the list:
- Backup and restore to JSON: `backend/src/features/migration/backup.ts`.
- Order import from the old system: `transfer.ts`.
- An offline mode with no PostgreSQL needed: `npm run dev:offline`.

### K. Quality

| Feature | Status | File | Notes |
|---|---|---|---|
| Responsive on mobile (375 px) | 🟡 | layout and pages use `sm:` / `lg:` breakpoints and a mobile menu (`components/layout/AppLayout.tsx`) | The code is built for it, but **it was not re-tested in a browser for this report** |
| Loading and empty states | ✅ | `components/ui/Loader.tsx` (`FullPageLoader` in `auth/AuthGuard.tsx`), `components/masters/ui.tsx` (`EmptyRow`), `components/ui/EmptyState.tsx` | |
| Error messages and toasts | ✅ | `components/ui/Toast.tsx`; server messages via `api/client.ts` (`ApiError`); backend `backend/src/app/http.ts` (`errorMessage`) | |
| TypeScript errors | ✅ | — | 0 errors in client and backend |
| Tests | 🟡 | `backend/test/*` | Backend 21/21 pass. **Client has no tests.** |
| README with setup steps | ✅ | `README.md`, `backend/README.md`, `client/README.md`, `.env.example` files | Covers PostgreSQL setup, `.env`, commands, deploying, troubleshooting |

---

## Appendix: `client/TODO_BACKEND.md`

> Copied as it is now.

<details>
<summary>Show full content (88 lines)</summary>

```markdown
# TODO: things the backend does not support yet

The app is connected to `../backend` (the old `indian-jewelcast-oms` code, reorganised feature by
feature, data in PostgreSQL). In live mode (the default) `src/data/fromDesk.ts` fills the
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
| Scan QR / Dashboard | "View Full Order" | Opens the Job Card; the Order Detail design is not built yet. | `src/pages/ScanPage.tsx`, `src/components/dashboard/OrdersPanel.tsx` |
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
| 3 | Photo upload | Photo goes as a base64 data URL inside the JSON body (max ~6 MB file). No multipart upload, no thumbnails: lists load full JPEGs. | `src/api/index.ts` (`bookOrder`, `photoUrl`) |
| 4 | Delete customers / karigars / items | No delete, only archive (`active: 0`). The Masters delete button archives; there is no restore button. | `src/data/writes.ts` (`archiveLive`) |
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
```

</details>
