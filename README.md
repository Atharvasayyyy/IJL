# IJPL Order Tracking CRM

A web app for a jewellery workshop: book customer orders, print an A5 job card with a QR code,
scan the QR to move each piece through the stages, and see what is late.
The stages are **CAD → CAM → Wax → Casting → Factory → Delivery**.

| Part | Folder | Built with |
|---|---|---|
| Frontend | [`client/`](client/README.md) | React, Vite, TypeScript, Tailwind CSS |
| Backend (API) | [`backend/`](backend/README.md) | Node.js 22+, TypeScript, zod |
| Database | **PostgreSQL** on this computer | `pg` driver, database and tables created automatically |

```
 Browser ──► client (Vite, :5173) ──/desk, /action/…──► backend (:4178) ──SQL──► PostgreSQL (localhost:5432)
                                                           │
                                       photos (JPEG) and QR codes are served by the backend
```

The browser never connects to the database directly. Only the backend knows the database password.

---

## 1. What you need

- **Node.js 22.18 or newer** (`node -v`). Download it from https://nodejs.org.
- **PostgreSQL** (version 14 or newer; 18 is fine), installed on this computer.

## 2. Set up PostgreSQL (once)

1. Install PostgreSQL from https://www.postgresql.org/download/windows/ (the EDB installer).
   Already installed? Skip to step 2.
   - Keep the default port **5432**.
   - Choose a password for the **postgres** user and **write it down**. You need it in step 3.
   - pgAdmin 4 is included. You can use it to look at the tables later.
2. Make sure PostgreSQL is running:
   - Windows: open *Services* and check that **postgresql-x64-…** says *Running*.
   - Or run `pg_isready -h localhost -p 5432` (in `C:\Program Files\PostgreSQL\<version>\bin`).
     It should print `accepting connections`.

You don't need to create a database or any tables. On first start the backend creates the
database `ijpl_crm` and all its tables.

## 3. Configure

```bash
cd backend
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

(A `backend/.env` may already exist. Then just edit it.)

Open `backend/.env` and fill in:

| Setting | What to put |
|---|---|
| `DATABASE_URL` | `postgresql://postgres:YOUR-PASSWORD@localhost:5432/ijpl_crm`, using your postgres password from step 2. If the password contains `@ # / ? & %`, encode those characters (for example `@` becomes `%40`). |
| `ADMIN_NAME`, `ADMIN_MOBILE`, `ADMIN_PASSWORD` | The first admin account for real use. Only used the first time `npm start` runs. The password needs at least 12 characters. |

Every other setting is explained inside [`backend/.env.example`](backend/.env.example).
The frontend works without a `.env`. Its optional settings are in
[`client/.env.example`](client/.env.example).

## 4. Run it (two terminals)

```bash
# Terminal 1: backend
cd backend
npm install
npm run dev          # sample data, http://127.0.0.1:4178

# Terminal 2: frontend
cd client
npm install
npm run dev          # open https://localhost:5173 (accept the self-signed certificate warning once)
```

`npm run dev` in the backend is **sample mode**:
- It fills a separate `demo` schema in the `ijpl_crm` database with fictional orders, customers
  and staff.
- You are always signed in as the sample Admin, *Rajesh Mehta*.
- Real data is never touched.
- To get fresh sample data, run `npm run reset-demo`, then `npm run dev` again.

### Real use

```bash
cd backend
npm start            # real data, http://127.0.0.1:4179, needs ADMIN_* in .env on first run
```

Then point the frontend at it: in `client/.env` set `BACKEND=http://127.0.0.1:4179` and run
`npm run dev` again. Sign in with `ADMIN_MOBILE` and `ADMIN_PASSWORD`. After that, add staff
under **Masters → Users**.

### Without installing PostgreSQL (just to try it)

- `npm run dev:offline` in `backend/` runs the sample mode on PGlite, a small Postgres that runs
  inside Node, stored in `backend/data/offline`.
- `npm run dev` in `client/` with `VITE_DATA=mock` shows the screens with built-in sample data
  and no backend at all. This is what the Vercel preview uses.

---

## 5. Where the data is stored

Database `ijpl_crm`, schema `public` (real data) or `demo` (sample data). To look at it, open
**pgAdmin 4** → Servers → PostgreSQL → Databases → `ijpl_crm` → Schemas → `public` or `demo`
→ Tables, or use `psql -U postgres -d ijpl_crm`.

| Table | Contents |
|---|---|
| `config` | Settings: order types, stage lead times, working calendar, reports (one row, JSON) |
| `users` | Staff accounts: name, mobile, role, permissions. Passwords are stored as scrypt hashes. |
| `directory` | Customers, karigars and items (Masters) |
| `jobs` | Orders. One row per order; `body` holds the full order as JSON (stages, history, visits) |
| `photos` | Design photos (JPEG bytes) |
| `requests` | Request ids, so pressing Save twice never saves twice |
| `audit` | Who did what, and when |

**Backups:** use the app's own backup file (below), or PostgreSQL's tool
`pg_dump -U postgres -d ijpl_crm -f ijpl-backup.sql`.

```bash
cd backend
npm run maintenance -- backup ../ijpl-backup-2026-12-25.json   # all tables, with photos
npm run maintenance -- restore ../ijpl-backup-2026-12-25.json  # into an EMPTY schema only
```

## 6. Roles

| Role | Can do |
|---|---|
| **Admin** | Everything: masters, users, permissions, settings, orders |
| **Counter** | Book orders, confirm delivery, change promise dates; sees customer details and money |
| **Workshop** | Move orders between stages, hold, rework. Customer phone numbers and money are hidden. |
| **Viewer** | Read only, with customer details hidden |

## 7. Project structure

```
ijpl-crm/
├── README.md               ← you are here
├── backend/                API server: see backend/README.md
│   ├── .env.example        all backend settings, explained
│   ├── src/
│   │   ├── server.ts       start here
│   │   ├── app/            config, HTTP router, Store (access to every feature)
│   │   ├── shared/         database connection (PostgreSQL), time, validation
│   │   └── features/       one folder per feature: auth, desk, orders, actions, settings,
│   │                       users, directory, photos, qr, audit, demo, migration
│   └── test/               automated tests (use an in-memory Postgres)
└── client/                 React app: see client/README.md
    ├── .env.example        frontend settings (optional)
    └── src/
        ├── pages/          one file per screen
        ├── components/     UI pieces per screen + shared UI kit
        ├── api/            the only code that calls the backend
        ├── data/           fills the screens from the backend (/desk) and sends changes
        └── mocks/          sample data for VITE_DATA=mock
```

## 8. Commands

| Where | Command | What it does |
|---|---|---|
| backend | `npm run dev` | Sample mode (`demo` schema), port 4178 |
| backend | `npm run dev:offline` | Sample mode without a PostgreSQL install (PGlite) |
| backend | `npm start` | Real mode (`public` schema), port 4179 |
| backend | `npm run reset-demo` | Deletes the `demo` schema (sample data only) |
| backend | `npm test` | Automated tests (in-memory Postgres; your database is not touched) |
| backend | `npm run check` | TypeScript check |
| backend | `npm run maintenance -- …` | backup, restore, order import (see backend/README.md) |
| client | `npm run dev` | Frontend with live data, https://localhost:5173 (also on your Wi-Fi network for phones) |
| client | `npm run build` | Production build in `client/dist` |
| client | `npm run typecheck` | TypeScript check |

## 9. Deploying

- **Backend:** needs a Node.js host that runs continuously and can reach a PostgreSQL database,
  for example a VPS or Render/Railway with their Postgres. Vercel/Netlify serverless functions
  will not work.
  - Install with `npm ci --omit=dev`, then run `npm start`.
  - Set the same variables as in `.env`, plus `HOST=0.0.0.0`, `PORT` (if the host gives one) and
    `PUBLIC_ORIGIN=https://your-domain`.
  - If the hosted database needs SSL, add `DATABASE_SSL=require`.
  - The frontend and the backend must be served from the **same domain** (for example
    through a reverse proxy: `/desk`, `/action/*`, `/login` … go to the backend, everything else
    to `client/dist`). The sign-in cookie and the origin check rely on this.
- **Frontend preview on Vercel:** `client/vercel.json` builds with `VITE_DATA=mock`, so it
  shows sample data only.

## 10. Troubleshooting

| Message | Fix |
|---|---|
| `DATABASE_URL is missing` | Create `backend/.env` from `.env.example` (step 3). |
| `Put your PostgreSQL password in DATABASE_URL` | Replace `PUT-YOUR-POSTGRES-PASSWORD-HERE` in `backend/.env` with your postgres password. |
| `password authentication failed for user "postgres"` | Wrong password in `DATABASE_URL`, or special characters not encoded. Forgot it? If pgAdmin has it saved, set a new one there (Login/Group Roles → postgres → Definition). |
| `connect ECONNREFUSED 127.0.0.1:5432` / `::1:5432` | PostgreSQL is not running: start the **postgresql-x64-…** service in Windows *Services*. Or it uses another port: fix the port in `DATABASE_URL`. |
| `permission denied to create database` | The user in `DATABASE_URL` may not create databases. Use `postgres`, or create `ijpl_crm` yourself in pgAdmin. |
| `New database: set ADMIN_MOBILE and ADMIN_PASSWORD` | First `npm start` on an empty database: add them to `.env`. |
| Frontend says *Cannot reach the server* | The backend isn't running, or `BACKEND` in `client/.env` has the wrong port. |
| `EADDRINUSE :4178` | Something else uses the port. Stop it, or set `PORT=4188` in `backend/.env` and `BACKEND=http://127.0.0.1:4188` in `client/.env`. |
| Sign-in needed again after restarting the backend | Expected: sign-in sessions are kept in the server's memory for 8 hours. |
