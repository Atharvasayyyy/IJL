# IJPL Order Tracking CRM

A web app for a jewellery workshop: book customer orders, print an A5 job card with a QR code,
scan the QR to move each piece through the stages, and see what is late.
The stages are **CAD → CAM → Wax → Casting → Factory → Delivery**.

| Part | Folder | Built with |
|---|---|---|
| Frontend | [`client/`](client/README.md) | React, Vite, TypeScript, Tailwind CSS |
| Backend (API) | [`backend/`](backend/README.md) | Node.js 22+, TypeScript, zod |
| Database | **Supabase** (PostgreSQL) | `pg` driver, tables created automatically |

```
 Browser ──► client (Vite, :5173) ──/desk, /action/…──► backend (:4178) ──SQL──► Supabase Postgres
                                                           │
                                       photos (JPEG) and QR codes are served by the backend
```

The browser never connects to Supabase directly. Only the backend knows the database password.

---

## 1. What you need

- **Node.js 22.18 or newer** (`node -v`). Download it from https://nodejs.org.
- A free **Supabase** account: https://supabase.com.

## 2. Set up Supabase (once)

1. Sign in at https://supabase.com/dashboard and click **New project**.
   - Choose a name, for example `ijpl-crm`.
   - Set a **database password** and save it somewhere safe. You will need it in step 4.
   - Region: the one closest to the workshop, for example *South Asia (Mumbai)*.
2. Wait until the project is ready (about 1 to 2 minutes).
3. Click **Connect** at the top of the project page. Open the **Connection String** tab, and
   under **Method** choose **Session pooler**. Copy the URI. It looks like:
   ```
   postgresql://postgres.abcdefghijklmnop:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres
   ```
4. Replace `[YOUR-PASSWORD]` with your database password.
   - If the password contains `@ # / ? & %`, encode those characters (for example `@` becomes `%40`).
     A password with only letters and numbers avoids this.
   - Forgot the password? Go to Project Settings → Database → **Reset database password**.

You don't need to create any tables. The backend creates them the first time it starts.

> Use the **Session pooler** (port **5432**). The *Transaction pooler* (port 6543) does not
> work with this app. The *Direct connection* also works, if your network supports IPv6.

## 3. Configure

```bash
cd backend
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

Open `backend/.env` and fill in:

| Setting | What to put |
|---|---|
| `DATABASE_URL` | The Supabase URI from step 2 (with your password) |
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
npm run dev          # open http://localhost:5173
```

`npm run dev` in the backend is **sample mode**:
- It fills a separate `demo` schema in your Supabase database with fictional orders, customers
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

### Without Supabase (just to try it)

- `npm run dev:offline` in `backend/` runs the sample mode on a local Postgres (PGlite) stored in
  `backend/data/offline`. No account is needed.
- `npm run dev` in `client/` with `VITE_DATA=mock` shows the screens with built-in sample data
  and no backend at all. This is what the Vercel preview uses.

---

## 5. Where the data is stored

In Supabase, open **Table Editor** and choose the schema `public` (real data) or `demo` (sample data).

| Table | Contents |
|---|---|
| `config` | Settings: order types, stage lead times, working calendar, reports (one row, JSON) |
| `users` | Staff accounts: name, mobile, role, permissions. Passwords are stored as scrypt hashes. |
| `directory` | Customers, karigars and items (Masters) |
| `jobs` | Orders. One row per order; `body` holds the full order as JSON (stages, history, visits) |
| `photos` | Design photos (JPEG bytes) |
| `requests` | Request ids, so pressing Save twice never saves twice |
| `audit` | Who did what, and when |

**Backups:** Supabase keeps daily backups on paid plans (Database → Backups). You can also make
your own file at any time:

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
│   │   ├── shared/         database connection (Supabase / Postgres), time, validation
│   │   └── features/       one folder per feature: auth, desk, orders, actions, settings,
│   │                       users, directory, photos, qr, audit, demo, migration
│   └── test/               automated tests (run without Supabase)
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
| backend | `npm run dev` | Sample mode on Supabase (`demo` schema), port 4178 |
| backend | `npm run dev:offline` | Sample mode without Supabase (local PGlite) |
| backend | `npm start` | Real mode on Supabase (`public` schema), port 4179 |
| backend | `npm run reset-demo` | Deletes the `demo` schema (sample data only) |
| backend | `npm test` | Automated tests (in-memory Postgres; no Supabase needed) |
| backend | `npm run check` | TypeScript check |
| backend | `npm run maintenance -- …` | backup, restore, order import (see backend/README.md) |
| client | `npm run dev` | Frontend with live data, http://localhost:5173 |
| client | `npm run build` | Production build in `client/dist` |
| client | `npm run typecheck` | TypeScript check |

## 9. Deploying

- **Backend:** needs a Node.js host that runs continuously, for example Render, Railway, Fly.io
  or a VPS. Vercel/Netlify serverless functions will not work.
  - Install with `npm ci --omit=dev`, then run `npm start`.
  - Set the same variables as in `.env`, plus `HOST=0.0.0.0`, `PORT` (if the host gives one) and
    `PUBLIC_ORIGIN=https://your-domain`.
  - The frontend and the backend must be served from the **same domain** (for example
    through a reverse proxy: `/desk`, `/action/*`, `/login` … go to the backend, everything else
    to `client/dist`). The sign-in cookie and the origin check rely on this.
- **Frontend preview on Vercel:** `client/vercel.json` builds with `VITE_DATA=mock`, so it
  shows sample data only.

## 10. Troubleshooting

| Message | Fix |
|---|---|
| `DATABASE_URL is missing` | Create `backend/.env` from `.env.example` (step 3). |
| `Could not connect to the database: password authentication failed` | Wrong password in `DATABASE_URL`, or special characters not encoded. |
| `… getaddrinfo ENOTFOUND` / `ENETUNREACH` | Use the **Session pooler** URI, not the Direct connection (which needs IPv6). |
| `Could not connect … timeout` | The project may be paused (free projects pause after a week unused). Restore it in the Supabase dashboard. |
| `New database: set ADMIN_MOBILE and ADMIN_PASSWORD` | First `npm start` on an empty database: add them to `.env`. |
| Frontend says *Cannot reach the server* | The backend isn't running, or `BACKEND` in `client/.env` has the wrong port. |
| `EADDRINUSE :4178` | Something else uses the port. Stop it, or set `PORT=4188` in `backend/.env` and `BACKEND=http://127.0.0.1:4188` in `client/.env`. |
| Sign-in needed again after restarting the backend | Expected: sign-in sessions are kept in the server's memory for 8 hours. |
