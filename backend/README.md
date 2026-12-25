# IJPL CRM backend

The server behind the React app in `../client`. It is the old `indian-jewelcast-oms` backend,
moved here and reorganised **feature by feature**, so each part of the business lives in one folder.
Data is stored in **Supabase (PostgreSQL)**.

- Node.js **22.18 or newer**. TypeScript runs directly (`--experimental-strip-types`), so there is no build step.
- Database: Supabase Postgres through the `pg` driver. Tables are created automatically on start.
- Photos are resized with `sharp` and stored in the database. Job card QR codes are drawn with `qrcode`.
- Settings are read from `backend/.env` (copy [`.env.example`](.env.example)).

Supabase setup, step by step: see the main [README](../README.md#2-set-up-supabase-once).

## Run it

```bash
cd backend
cp .env.example .env   # then paste your Supabase DATABASE_URL into .env
npm install
npm run dev            # sample data on http://127.0.0.1:4178, no password (always the sample Admin)
```

Then start the frontend in another terminal: `cd client && npm run dev`. Vite forwards the API
calls to port 4178.

| Command | What it does |
|---|---|
| `npm run dev` | Sample mode: fictional orders, customers and users in the **`demo` schema** of your Supabase database. |
| `npm run dev:offline` | The same sample mode without Supabase (local PGlite database in `data/offline`). |
| `npm start` | Real mode on port 4179, **`public` schema**. Real sign-in with mobile + password. |
| `npm run reset-demo` | Deletes the `demo` schema. The next `npm run dev` adds fresh sample data. |
| `npm test` | Runs the tests in `test/` (in-memory Postgres; no Supabase needed). |
| `npm run check` | Type-checks the code. |
| `npm run maintenance -- backup <file.json>` | Saves all tables (with photos) to one JSON file. |
| `npm run maintenance -- restore <file.json>` | Loads a backup into an **empty** schema (set `DB_SCHEMA` to choose which). |
| `npm run maintenance -- check / apply <orders.json>` | Imports active orders from the old system (preview first, then apply with the digest). |

### Settings (`backend/.env`)

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | **Required.** Supabase connection string (Session pooler, port 5432). |
| `DB_SCHEMA` | Postgres schema. Default `demo` for `npm run dev`, `public` for `npm start`. |
| `DATABASE_POOL_SIZE` | Max database connections (default 5). |
| `DATABASE_SSL` | `require` (default, needed by Supabase) or `off` for a local Postgres. |
| `ADMIN_NAME`, `ADMIN_MOBILE`, `ADMIN_PASSWORD` | Creates the first admin when the real schema has no users. |
| `PORT` | Port. Default 4178 in sample mode, 4179 otherwise. |
| `HOST` | Address to listen on. Default `127.0.0.1`; `0.0.0.0` on a hosting service. |
| `PUBLIC_ORIGIN` | The public `https://` address when deployed (turns on secure cookies). |

If you use another port, tell the frontend: `BACKEND=http://127.0.0.1:<port>` in `client/.env`.

### How the database code works

- `src/shared/database.ts` opens the connection (a `pg` pool for Supabase, or PGlite for tests
  and offline mode).
  - It gives every feature the same small interface: `query`, `one`, `run`, `exec` and `transaction`.
  - SQL is written with `?` placeholders, which are converted to Postgres `$1, $2 …`.
- Each feature service creates its own tables (`create…Tables`, using `CREATE TABLE IF NOT EXISTS`)
  and holds its own SQL.
- Every change runs in one transaction (`features/actions/actions.service.ts`). A Postgres
  advisory lock lets one change happen at a time, so order numbers, revisions and "same request
  twice" checks stay correct.
- Sign-in sessions are kept in memory (8 hours). Restarting the server signs everyone out.

## Folder layout

```
src/
  server.ts              Entry point: opens the database, seeds demo data, starts the HTTP server
  app/                   Plumbing shared by every feature
    config.ts            Reads .env settings: DATABASE_URL, PORT, --demo ...
    http.ts              Route type, security headers, JSON send, body reader
    router.ts            Checks host + origin, finds the signed-in user, sends the request to a feature
    store.ts             One object that connects to the database and gives access to every feature's data
  shared/                Small helpers used by several features
    validation.ts        Common zod rules (mobile number, decimals, labels ...)
    time.ts              Working-hours calendar (10:00 to 21:00, Sunday off)
    database.ts          Supabase / Postgres connection, queries, transactions
  features/
    auth/                Sign in / sign out, sessions (8 h), login rate limit, "who is calling"
    desk/                GET /desk: everything the app needs in one response
    orders/              Booking, planning the stages, moving orders between stages, forecasts
    actions/             POST /action/<name>: the one door for every change (roles, no double saves, audit)
    settings/            Order types, stage lead times, calendar, report settings
    users/               Staff accounts, roles, passwords, permissions
    directory/           Customers, karigars and items (Masters)
    photos/              Design photo upload, resize, GET /photo/:id
    qr/                  GET /qr/JW...: job card QR image
    audit/               History of who changed what
    demo/                Sample data for `npm run dev`
    migration/           Backup / restore (JSON) and order import tools
test/                    Tests (node:test)
```

Inside a feature folder the files follow one pattern:

- `*.schema.ts`: what valid input looks like (zod)
- `*.service.ts`: the database work and business rules
- `*.routes.ts`: the HTTP endpoints of that feature

## API in short

| Request | Purpose |
|---|---|
| `POST /login` `{ mobile, pass }` | Sign in (sets the `sid` cookie). In demo mode it always succeeds. |
| `POST /logout` | Sign out |
| `GET /desk` | Current user, settings, orders, customers/karigars/items, users, audit |
| `POST /action/orders.book` | New order (needs `desk.version`) |
| `POST /action/orders.move` | Issue / receive / hold / resume / deliver / rework (needs the order's `rev`) |
| `POST /action/settings.save` | Order types and lead times |
| `POST /action/directory.save` | Add / edit / archive a customer, karigar or item |
| `POST /action/users.save` | Add / edit / deactivate a user, permissions |
| `POST /plan`, `POST /estimate` | Preview the stage plan and delivery date for a new order |
| `GET /photo/:id`, `GET /qr/JW...` | Design photo, job card QR |

Every POST must send `Content-Type: application/json`, the header `X-Workshop: 1`, and come from
the server's own address. The Vite proxy in `client/vite.config.ts` takes care of this.

Units: weights in mg, touch ×100, money in paise, durations in working minutes (660 = one day),
times as `YYYY-MM-DDTHH:mm` India time.
