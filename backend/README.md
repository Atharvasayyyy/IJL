# IJPL CRM backend

The server behind the React app in `../client`. It is the old `indian-jewelcast-oms` backend,
moved here and reorganised **feature by feature**, so each part of the business lives in one folder.
Data is stored in **Supabase** (hosted PostgreSQL), and order photos in a private **Supabase Storage** bucket.
Your old local PostgreSQL still works as a fallback (`DATABASE_PROVIDER=local`).

- Node.js **22.18 or newer**. TypeScript runs directly (`--experimental-strip-types`), so there is no build step.
- Database: PostgreSQL through the `pg` driver (Supabase **session pooler**, SSL). Tables come from the SQL files in
  [`supabase/migrations`](supabase/migrations) (`npm run db:migrate`).
- Photos are resized with `sharp`, uploaded to the bucket with `@supabase/supabase-js` (server only), and served by
  `GET /photo/:id`. Job card QR codes are drawn with `qrcode`.
- Settings are read from `backend/.env` (copy [`.env.example`](.env.example)). The server checks them on start and
  names any value that is missing or still a placeholder (it never prints the values).

## Set up Supabase (step by step)

1. **Create the project.** On [supabase.com](https://supabase.com) → New project. Choose a region near you
   (e.g. Mumbai, `ap-south-1`) and a database password. Keep the password.
2. **Fill in `backend/.env`** (copy `.env.example` first: `cp .env.example .env`):

   | Variable | Where to find it |
   |---|---|
   | `DATABASE_PROVIDER` | `supabase` |
   | `DATABASE_URL` | Dashboard → **Connect** (top bar) → Connection string → **Session pooler** (port **5432**). Replace `[YOUR-PASSWORD]` with the database password. Not the Transaction pooler (6543). |
   | `DATABASE_SSL` | `true` |
   | `SUPABASE_URL` | Dashboard → **Project Settings → API** (Data API) → **Project URL** (`https://<project-ref>.supabase.co`). Or leave it empty: it is then taken from `DATABASE_URL`. |
   | `SUPABASE_SERVICE_ROLE_KEY` | Dashboard → **Project Settings → API Keys** → the secret **service_role** key (or an `sb_secret_…` key). Server only. |
   | `SUPABASE_STORAGE_BUCKET` | Any name, e.g. `order-photos` (created in step 4). |
   | `OLD_DATABASE_URL` | Optional: your local PostgreSQL, only to copy old data (step 6) or to roll back. |
   | `ADMIN_MOBILE`, `ADMIN_PASSWORD` | First admin for `npm start` (real data). Password 12+ characters. |

3. `npm run db:migrate` creates the tables in the `public` (real) and `demo` (sample) schemas and turns on Row Level Security.
4. `npm run storage:setup` creates the bucket: **private**, 5 MB per file, JPEG only.
5. `npm run check:supabase` should print **OK** for every line (connection, migrations, RLS, bucket, upload/read/delete).
6. Optional, only if you want your old local data: `npm run migrate:dry` (counts, changes nothing), then
   `npm run migrate:apply` (copies everything with the same order numbers; photos go to the bucket). Run it
   **before** the first `npm start`, otherwise the first admin from `.env` blocks the copy.
7. `npm start` (real data, port 4179) or `npm run dev` (sample data, port 4178).

**Roll back** to the local database: set `DATABASE_PROVIDER=local` (it uses `OLD_DATABASE_URL`). Photos already in
the bucket are then not shown; the local database still has its own photos.

**Security in short:** Supabase also publishes every table on a public web API. Row Level Security is on for every
table with **no** policies, so that API cannot read or change anything. The backend logs in as the tables' owner,
which RLS does not limit. The bucket is private: photos are only reachable through `GET /photo/:id`, which needs a
signed-in user. The service_role key stays in `backend/.env` and never reaches the browser.

## Run it

```bash
cd backend
npm install
npm run dev            # sample data on http://127.0.0.1:4178, no password (always the sample Admin)
```

Then start the frontend in another terminal: `cd client && npm run dev`. Vite forwards the API
calls to port 4178.

| Command | What it does |
|---|---|
| `npm run dev` | Sample mode: fictional orders, customers and users in the **`demo` schema** (sample photos under `demo/` in the bucket). |
| `npm run dev:offline` | The same sample mode without any database server (PGlite in `data/offline`, photos in it). |
| `npm start` | Real mode on port 4179, **`public` schema**. Real sign-in with mobile + password. |
| `npm run db:migrate` | Applies `supabase/migrations/*.sql` to `public` and `demo` (each file once; recorded in `schema_migrations`). |
| `npm run db:seed` | Adds the sample data to the `demo` schema. |
| `npm run storage:setup` | Creates / fixes the photo bucket: private, 5 MB, JPEG. |
| `npm run check:supabase` | Health check: OK / FAIL per item, no secrets printed. |
| `npm run migrate:dry` / `migrate:apply` | Copy old data from `OLD_DATABASE_URL` to Supabase (dry run first). |
| `npm run reset-demo` | Deletes the `demo` schema (and its sample photos). The next `npm run dev` adds fresh sample data. |
| `npm test` | Runs the tests in `test/` (in-memory Postgres and a fake bucket; Supabase is not touched). |
| `npm run check` | Type-checks the code. |
| `npm run maintenance -- backup <file.json>` | Saves all tables to one JSON file, photos included (downloaded from the bucket). |
| `npm run maintenance -- restore <file.json>` | Loads a backup into an **empty** schema (set `DB_SCHEMA` to choose which). |
| `npm run maintenance -- check / apply <orders.json>` | Imports active orders from the old system (preview first, then apply with the digest). |

### Settings (`backend/.env`)

| Variable | Meaning |
|---|---|
| `DATABASE_PROVIDER` | `supabase` (normal) or `local` (rollback to your PostgreSQL in `OLD_DATABASE_URL`). |
| `DATABASE_URL` | Supabase session pooler string (see the table above). |
| `DATABASE_SSL`, `DATABASE_SSL_CA` | SSL is always on for Supabase. With the CA file from the dashboard the certificate is fully checked. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | Photo storage (see above). |
| `OLD_DATABASE_URL` | Local PostgreSQL (rollback, and the source for `migrate:dry` / `migrate:apply`). |
| `DB_SCHEMA` | Postgres schema. Default `demo` for `npm run dev`, `public` for `npm start`. |
| `DATABASE_POOL_SIZE` | Max database connections (default 10 for Supabase, 5 local). |
| `ADMIN_NAME`, `ADMIN_MOBILE`, `ADMIN_PASSWORD` | Creates the first admin when the real schema has no users. |
| `PORT` | Port. Default 4178 in sample mode, 4179 otherwise. |
| `HOST` | Address to listen on. Default `127.0.0.1`; `0.0.0.0` on a hosting service. |
| `PUBLIC_ORIGIN` | The public `https://` address when deployed (turns on secure cookies). |

If you use another port, tell the frontend: `BACKEND=http://127.0.0.1:<port>` in `client/.env`.

### How the database code works

- `src/shared/database.ts` opens the connection: a `pg` pool for PostgreSQL (Supabase or local), or PGlite for
  tests and offline mode.
  - It gives every feature the same small interface: `query`, `one`, `run`, `exec` and `transaction`.
  - SQL is written with `?` placeholders, which are converted to Postgres `$1, $2 …`.
  - Supabase is used through its **session pooler** (port 5432): each connection keeps its schema setting and
    its transaction, which the transaction pooler (6543) would not guarantee.
- Tables come from `supabase/migrations/*.sql` (`src/shared/migrations.ts`). With Supabase the server only
  checks them and asks for `npm run db:migrate`; local PostgreSQL and PGlite apply them on start.
- Booking with a photo: the photo is uploaded **before** the database transaction; if the transaction fails (or
  the same request was already saved) the file is deleted again (`src/app/store.ts`).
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
    env.ts               Checks the database / Supabase values in .env (names, never values)
    open-store.ts        Opens the Store as .env says (Supabase, local or PGlite)
    store.ts             One object that connects to the database and gives access to every feature's data
  shared/                Small helpers used by several features
    validation.ts        Common zod rules (mobile number, decimals, labels ...)
    time.ts              Working-hours calendar (10:00 to 21:00, Sunday off)
    database.ts          PostgreSQL connection, queries, transactions
    migrations.ts        Runs supabase/migrations/*.sql once each
  features/
    auth/                Sign in / sign out, sessions (8 h), login rate limit, "who is calling"
    desk/                GET /desk: everything the app needs in one response
    orders/              Booking, planning the stages, moving orders between stages, forecasts
    actions/             POST /action/<name>: the one door for every change (roles, no double saves, audit)
    settings/            Order types, stage lead times, calendar, report settings
    users/               Staff accounts, roles, passwords, permissions
    directory/           Customers, karigars and items (Masters)
    photos/              Design photo resize, Supabase Storage upload, GET /photo/:id
    qr/                  GET /qr/JW...: job card QR image
    audit/               History of who changed what
    demo/                Sample data for `npm run dev`
    migration/           Backup / restore (JSON) and order import tools
scripts/                 db:migrate, db:seed, storage:setup, check:supabase, migrate:dry / migrate:apply
supabase/migrations/     The database tables as SQL files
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
