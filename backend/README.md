# IJPL CRM backend

The server behind the React app in `../client`. It is the old `indian-jewelcast-oms` backend,
moved here and reorganised **feature by feature**, so each part of the business lives in one folder.
Its behaviour is unchanged (the old test suite still passes), with a few additions for the new
design: item **category**, user **permissions**, and archiving records instead of deleting them.

- Node.js **22 or newer**. TypeScript runs directly (`--experimental-strip-types`), so there is no build step.
- Database: SQLite through Node's built-in `node:sqlite`, stored in `./data/`.
- Photos are resized with `sharp`. Job card QR codes are drawn with `qrcode`.

## Run it

```bash
cd backend
npm install
npm run dev        # demo: sample data on http://127.0.0.1:4178, no password (always the sample Admin)
```

Then start the frontend in another terminal: `cd client && npm run dev`. Vite forwards the API
calls to port 4178.

| Command | What it does |
|---|---|
| `npm run dev` | Demo mode with sample orders, customers and users (`data/sample.sqlite`). Delete that file to get fresh sample data. |
| `npm start` | Real mode on port 4179 (`data/workshop.sqlite`). Real sign-in with mobile + password. |
| `npm test` | Runs the tests in `test/`. |
| `npm run check` | Type-checks the code. |
| `npm run maintenance -- backup <file>` | Copies the real database. `check` / `apply` import orders from JSON (`src/features/migration/cli.ts`). |

### Settings (environment variables)

| Variable | Meaning |
|---|---|
| `PORT` | Port to listen on. Default 4178 in demo mode, 4179 otherwise. |
| `DATA_DIR` | Folder for the database files. Default `./data`. |
| `ADMIN_NAME`, `ADMIN_MOBILE`, `ADMIN_PASSWORD` | Creates the first admin when a real database is new. |
| `PUBLIC_ORIGIN` | The public `https://` address when deployed (turns on secure cookies). |

If you use another port, tell the frontend: `BACKEND=http://127.0.0.1:<port> npm run dev` in `client/`.

## Folder layout

```
src/
  server.ts              Entry point: opens the database, seeds demo data, starts the HTTP server
  app/                   Plumbing shared by every feature
    config.ts            Reads PORT, DATA_DIR, --demo ...
    http.ts              Route type, security headers, JSON send, body reader
    router.ts            Checks host + origin, finds the signed-in user, sends the request to a feature
    store.ts             One object that opens the database and gives access to every feature's data
  shared/                Small helpers used by several features
    validation.ts        Common zod rules (mobile number, decimals, labels ...)
    time.ts              Working-hours calendar (10:00 to 21:00, Sunday off)
    database.ts          Opening SQLite, transactions, adding columns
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
    migration/           Backup and order import tools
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
