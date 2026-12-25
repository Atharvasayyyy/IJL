# IJPL CRM client: rules for building pages

React + Vite + TS + Tailwind v4 frontend for the backend in `../backend` (the old
`indian-jewelcast-oms` code, reorganised feature by feature, data in Supabase Postgres; demo: `npm run dev` →
http://127.0.0.1:4178). **Never modify `../../indian-jewelcast-oms`** itself. All server calls stay in
`src/api/`. Live data reaches the pages through `src/data/` (fills the `src/mocks/` lists from
`/desk`; writes in `src/data/writes.ts`). `VITE_DATA=mock` runs without a backend.

## For every new Stitch page design
1. Read `docs/PAGE_WIRING.md` for that page: data source, write calls, role rules, old-UI behaviour.
2. Pages never call `fetch`. Read with hooks (`useDesk`, `useOrders`, `useFilteredOrders`,
   `useSettings`, `usePeople`, `useMe`, `useServerNow`). Write with `useWrite(apiFn)`.
3. Take business rules from `src/lib/orders.ts`, `src/lib/format.ts` and `src/lib/permissions.ts`.
   Don't re-derive them in a page. If a rule is missing, port it from the old UI
   (`public/app.js`, `public/custom.js`) into `src/lib/`.
4. Style with the Stitch tokens in `src/index.css` (`bg-primary`, `text-label-md`, `p-gutter-xl`…).
   Radius mapping: Stitch `rounded` 8px = `rounded-lg`, Stitch `rounded-md` 12px = `rounded-xl`.
   Stitch Material Symbols become lucide-react icons. Inter for text, Red Hat Mono (`font-mono`)
   for order numbers.
5. Design features the old backend can't support: build them with a mock value plus
   `// TODO: new backend`, and add a row to `TODO_BACKEND.md`. Use fictional names, and never
   invent data that looks real.
6. Gate by role with `useAuth().can(...)` / `orderActions(order, role)`. Check every role with the
   demo role switcher.
7. Verify before finishing: `npm run typecheck`, `npm run build`, and with `npm run demo` +
   `npm run dev` running, `npm run check:backend`.

## Units on the wire (old backend)
Weights in mg, touch ×100, money in paise, times in working minutes, and stamps as
`YYYY-MM-DDTHH:mm` IST. Inputs go to the server as decimal **strings**. `orders.move` needs the
order `rev`. `orders.book` and `settings.save` need `desk.version`. Display everything with the
`src/lib/format.ts` helpers.
