# IJPL CRM — frontend

React + Vite + TypeScript + Tailwind CSS v4 + React Router + TanStack Query + React Hook Form + Zod + lucide-react.

## Run it

1. Start the backend (separate terminal; see [../backend/README.md](../backend/README.md)):
   ```
   cd ijpl-crm/backend
   npm install           # first time only
   npm run dev           # http://127.0.0.1:4178, sample data, always signed in as Admin
   ```
   Backend on another port? Start this app with `BACKEND=http://127.0.0.1:<port> npm run dev`.
2. Start this app:
   ```
   cd ijpl-crm/client
   npm install           # first time only
   npm run dev           # http://localhost:5173
   ```

**Without a backend (design preview, Vercel):** `VITE_DATA=mock npm run dev` uses the
built-in sample data in `src/mocks/`. The live app fills those same lists from `/desk`
(`src/data/`), so pages work the same in both modes.

Other scripts: `npm run typecheck`, `npm run build`, `npm run preview`.

**Check the backend connection:** with both servers running, `npm run check:backend` confirms
every endpoint the app uses still answers with the shapes in `src/api/types.ts` (it saves
nothing). Building a new page? Follow [docs/PAGE_WIRING.md](docs/PAGE_WIRING.md).

The Vite dev server proxies `/login /logout /desk /photo /qr /plan /estimate /action/*`
to the backend, so cookies (`sid`) work as same-origin.

## Where things live

| Folder | What |
|---|---|
| `src/api/` | **The only place that talks to the server.** `client.ts` (fetch wrapper, 401, errors, idempotent writes), `index.ts` (all API functions), `types.ts` (response/request types). |
| `src/hooks/` | `useDesk()` and selectors (`useOrders`, `useSettings`, `usePeople`, `useMe`), `useWrite()` for saves, `useFilteredOrders()`. |
| `src/lib/` | `format.ts` (units, dates, order status), `orders.ts` (order actions, report tabs, due-soon, rework targets: copied from the old UI), `permissions.ts` (`can()`), `filters.tsx` (top-bar search/date). |
| `scripts/check-backend.mjs` | `npm run check:backend`: API contract check against the running backend. |
| `docs/PAGE_WIRING.md` | Page-by-page map: design element → hook / API call / role rule. |
| `src/auth/` | `AuthGuard`, `RequirePage`, `useAuth`, demo `RoleSwitcher`. |
| `src/components/ui/` | Shared UI kit (Button, Card, StatCard, Table, Modal, Drawer, FormField, Select, Badge, StatusBadge, StagePill, StageTracker, EmptyState, Loader, Toast). |
| `src/components/layout/` | Sidebar, top bar, mobile menu, date filter, scan modal, user menu. |
| `src/pages/` | One file per page. Most are placeholders until the Stitch designs arrive. |

## Saving data (pattern for new pages)

```tsx
const move = useWrite(moveOrder);          // keeps one request UUID per form until success
move.mutate({ no: o.no, rev: o.rev, op: "issue" }, {
  onSuccess: () => toast.success("Issued"),
  onError: (e) => toast.error(e),
});
```
After every successful write, `["desk"]` is invalidated so all pages refresh.

See `TODO_BACKEND.md` for what the old backend can't do yet.
