# Plan: move the database to Supabase and the photos to Supabase Storage

Status: **done** (25-12-2026). Built as planned with the five defaults; tested against the live Supabase project (`npm run check:supabase`: all OK). Extras found while testing: SSL is always on for Supabase (an old `DATABASE_SSL=off` is ignored with a note), an empty `SUPABASE_URL` is taken from the project id in `DATABASE_URL`, and bucket names may use capital letters.

This is a hosting move only. These stay the same:
- API routes, request and response shapes, and business logic;
- tables and the JSON order body;
- the React app (`client/`), which needs **zero changes**.

## 1. What the backend does today

| Topic | Today | File |
|---|---|---|
| `.env` loading | `node --env-file-if-exists=.env`; checks by hand in `config.ts` (only `DATABASE_URL` is required) | `backend/package.json`, `src/app/config.ts` |
| Connection | `pg.Pool`, max 5. SSL only if `DATABASE_SSL=require`. Creates the database if it is missing. | `src/shared/database.ts` |
| Schemas | All tables are in one Postgres schema: **`public`** (real data, `npm start`) or **`demo`** (sample data, `npm run dev`). Each connection runs `set search_path`. | `src/shared/database.ts`, `src/app/config.ts` |
| Tables | Made at **startup** by `Store.open()` (`CREATE TABLE IF NOT EXISTS`). There are 7 of them: `config`, `users`, `directory` (plus 2 unique indexes), `photos(id, jpg BYTEA NOT NULL)`, `jobs` (identity `seq`), `requests`, `audit` (identity `id`). Also inserts the default settings row. | `*.service.ts` → `create…Tables` |
| Writes | Every action runs in **one transaction**, with a global `pg_advisory_xact_lock` so only one write runs at a time. | `src/features/actions/actions.service.ts` |
| Photo save | The route converts the photo to JPEG **before** the transaction (`processPhoto`). Then `bookOrder` inserts the bytes **inside** the transaction. A repeat order reuses `prior.photo` (the same id). | `actions.routes.ts`, `orders.service.ts`, `photos.service.ts` |
| Photo read | `GET /photo/:id` (signed in only) sends the bytes from the database. | `photos.routes.ts` |
| Other users of photos | Demo seed (5 drawn photos, one copy per order), backup/restore (bytes as base64), old-system import (`transfer.ts`) | `features/demo`, `features/migration` |
| Tests | 21 tests on **PGlite** (in-memory Postgres). `test/http.ts` starts the real server with `DATABASE_URL=pglite:…`. | `test/*.ts` |
| Git | `.env` was **never committed** (only `.env.example`). Both `.gitignore` files ignore `.env` and `.env.*`. | checked with `git log --all` |

## 2. One switch for rollback

There will be one new value: `DATABASE_PROVIDER=supabase | local`.

| | `supabase` (new) | `local` (rollback) |
|---|---|---|
| Database | `DATABASE_URL` (Supabase session pooler, SSL) | `OLD_DATABASE_URL` (your local PostgreSQL, as now) |
| Tables | From migration files (`npm run db:migrate`). Startup **checks** for them and stops with "run npm run db:migrate". | Created at startup as today (unchanged code path) |
| Photos | Supabase Storage bucket; only the path is kept in the database | Bytes in the database, as today |

Tests and `npm run dev:offline` keep using PGlite. They apply the same migration files automatically, so the SQL files get tested. Tests use a **fake in-memory storage** and never call Supabase.

## 3. Changes, file by file

**Env (Part 1)**
- `src/app/env.ts` (new): a Zod schema for every variable.
  - If a value is missing or still a placeholder (`<…>`, `PUT-YOUR…`), it prints *which* variable is wrong and *where in the Supabase dashboard* to find it, then exits.
  - Values are never printed.
  - `config.ts` will use it.
- `backend/.env.example` gets this content:
  - all of your requested lines, each with a comment;
  - `DATABASE_PROVIDER`;
  - `OLD_DATABASE_URL` (optional);
  - the variables the backend already uses: `DB_SCHEMA`, `DATABASE_POOL_SIZE`, `HOST`, `PUBLIC_ORIGIN`, `ADMIN_*`.
- `backend/.env` is rebuilt from the example:
  - your current local connection string moves **unchanged** into `OLD_DATABASE_URL`. It is not printed, and rollback keeps working;
  - the Supabase values are left as placeholders;
  - non-secret values are kept.
- Root `.gitignore`: add `!.env.example`, so the rule is explicit.

**Database (Part 2)**
- `src/shared/database.ts`:
  - Supabase mode: SSL on, pool max 10, and no "create database" step (Supabase already has `postgres`). There will be a comment on why the **session pooler (5432)** is needed: each connection keeps its own `search_path`, and writes use transactions plus an advisory lock. The transaction pooler (6543) can hand the next statement to a different connection, which would break both.
  - SSL `rejectUnauthorized: false`: the traffic is still encrypted, but the certificate chain is not checked, because Supabase's pooler certificate is not in Node's default list. If you download the Supabase CA certificate, the optional `DATABASE_SSL_CA=path` turns on full checking.
- `supabase/migrations/0001_initial_schema.sql`: the 7 tables and 2 indexes, exactly as today, with `IF NOT EXISTS`. It also turns on **Row Level Security** on every table, with no policies, and revokes table access from Supabase's `anon` and `authenticated` roles.
  - In simple words: Supabase also puts every table on a public web API. With RLS on and no rules, that API returns nothing.
  - Our backend logs in as the tables' owner, and owners are not limited by RLS, so it works as before.
- `supabase/migrations/0002_photos_storage.sql` changes the `photos` table:
  - adds `path`, `size` and `created_at`;
  - makes `jpg` nullable;
  - adds a check that each row has `jpg` or `path`.
- `scripts/db-migrate.ts`:
  - runs the files in order for **both** schemas (`public` and `demo`);
  - records them in `<schema>.schema_migrations`;
  - skips files that already ran.
- `Store.open()` (Supabase mode) checks `schema_migrations` instead of creating tables. It still inserts the default settings row if it is missing: that is data, not schema.
- npm scripts: `db:migrate`, `db:seed` (the existing demo seed, into the `demo` schema).

**Photos (Part 3)**
- `src/features/photos/photo.storage.ts` (new): a small interface `upload / download / remove`.
  - The Supabase version uses `@supabase/supabase-js` with the service key (backend only).
  - The fake version (Map in memory) is used by tests.
- `scripts/storage-setup.ts` (`npm run storage:setup`) creates the bucket if it is missing:
  - `public: false`;
  - 5 MB limit;
  - `image/jpeg` only.
- Booking flow in Supabase mode:
  1. The route processes the photo (unchanged).
  2. It **uploads before the transaction** to `orders/<YYYY>/<MM>/<photoId>.jpg` (the IST date). This keeps the slow upload outside the global write lock, so other users are not blocked.
     - If the upload fails, no order is made and the user sees "Could not save the photo. Please try again."
  3. The transaction inserts the `photos` row (id, path, size, created_at) and the order, as today.
  4. If the transaction fails, the uploaded file is deleted.
     - It is also deleted if no photo row was saved. That happens when the same request arrives twice and the first result is returned.
  5. A repeat order with no new photo reuses `prior.photo`: same id, same file, no upload. This is today's logic, unchanged.
- `GET /photo/:id`: same URL, still requires sign-in.
  - It reads the row. If there is a `path`, it downloads the file from the private bucket and sends it as `image/jpeg` with `Cache-Control: private, max-age=3600`.
  - If there are only old bytes, it sends the bytes (fallback).
  - It returns 404 if the row or the file is missing.
  - Photos are under about 1 MB after resizing, so the file is downloaded whole and then sent.
- Demo seed in Supabase mode uploads under **`demo/orders/…`**, so sample photos never mix with real ones. `reset-demo` also deletes the `demo/` files and then re-runs the migrations for `demo`.
- Backup: `maintenance backup` downloads the photos from the bucket into the backup file, so backups stay complete. Restore writes them as bytes, which the fallback serves.

**Moving existing data (Part 4)**: `scripts/migrate-to-supabase.ts`
- `--dry-run` prints the row counts per table, plus the photos still to upload. It changes nothing.
- `--apply`:
  - goes table by table, from local `public` to Supabase `public`;
  - keeps the same ids, `seq` and order numbers (`insert … on conflict do nothing`, so a re-run skips rows already copied);
  - copies the settings row as-is;
  - resets the `jobs.seq` and `audit.id` counters, so the next order continues the numbering;
  - uploads each photo that has bytes and no path, sets `path`, then clears the bytes (a re-run skips photos already moved);
  - prints an "old vs new" count table at the end.
- Only **real data** (`public`) is moved. The sample data (`demo`) is simply re-seeded.
- npm scripts: `migrate:dry`, `migrate:apply`.

**Tests and docs (Part 5)**
- All existing tests are kept. New tests with the fake storage cover:
  - booking uploads and saves the path;
  - a failed transaction deletes the file;
  - a failed upload means no order;
  - a repeat order makes no new upload;
  - the bytes fallback;
  - `/photo` headers.
- `scripts/check-supabase.ts` (`npm run check:supabase`) prints OK/FAIL, with no secrets, for:
  - the database connection;
  - migrations applied in `public` and `demo`;
  - RLS on;
  - bucket private;
  - upload, read and delete of a tiny JPEG.
- `backend/README.md`: the numbered steps you asked for. Also `STATUS.md` and `TODO_BACKEND.md`.

## 4. Risks and how they are handled

| Risk | Handling |
|---|---|
| Supabase's **direct** connection is IPv6-only; many home networks fail to reach it. | Use the **session pooler** URL (works on IPv4). |
| Running `npm start` on Supabase **before** `migrate:apply` creates a first admin from `ADMIN_MOBILE`. That can clash with the same mobile in your old data. | `migrate:apply` refuses if Supabase `public` already has orders or more than that one bootstrap admin, and explains why. README order: migrate first, then `npm start`. |
| A crash between "upload" and "save" leaves an unused file in the bucket. | Harmless (private, small). `check:supabase` reports the number of such orphan files; no automatic deletion. |
| Uploading inside the write lock would slow every user. | Upload happens before the transaction (see above). |
| Photos will feel slower: each one goes browser → backend → Supabase. | Cached for 1 hour in the browser (`private, max-age=3600`); lists use the same URL. |
| Clearing the bytes in `--apply` is one-way on Supabase. | Your **local** database is never changed by the script, so it stays a full copy for rollback. |
| `PORT=4178` in `.env` would make `npm start` (real data) use 4178 too; today it uses 4179. | `.env.example` shows `PORT=4178` as asked, with a comment. `.env` keeps `PORT` empty (dev 4178 / start 4179, as now). |
| `NODE_ENV` is not used by this backend. | Kept in `.env.example` as asked, with a note that it is informational. |
| New dependency `@supabase/supabase-js` | Backend only; the frontend never sees the service key. |

## 5. Decisions I need from you (my default in bold)

1. Migrations run for **both `public` and `demo` schemas** (so `npm run dev` also works on Supabase).
2. Demo photos go under **`demo/orders/…`** in the same bucket.
3. `migrate:apply` moves **only `public`** (real data); demo is re-seeded.
4. Your current local connection string moves into **`OLD_DATABASE_URL`** in `.env`, and `DATABASE_PROVIDER=local` uses it for rollback.
5. `.env` starts with **`DATABASE_PROVIDER=local`**, so everything keeps running until you fill in the Supabase values and switch it to `supabase`.
