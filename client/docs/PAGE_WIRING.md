# Page wiring guide: Stitch design → old backend

Use this every time a new page design arrives. It says where each piece of data comes from,
which write call each button makes, and who may see or use it. Everything here was taken from
the old backend's code (`indian-jewelcast-oms/src/*.ts`) and its current UI (`public/app.js`,
`public/custom.js`), so a new page behaves exactly like the system the workshop uses today.

## Rules for every page

1. **No `fetch` in pages.** Read with the hooks in `src/hooks/` and write with `useWrite(fn)`
   plus a function from `src/api`. Only `src/api/` knows URLs, headers and units on the wire.
2. **One data source.** All reads come from `GET /desk` (`useDesk` and its selectors). There are no
   per-page endpoints. The only extra reads are `getPlan(type)` and `getEstimate(...)` (New Order).
3. **Business rules come from `src/lib/`**, never re-written inside a page:
   - `format.ts`: units, dates, `orderStatus`, `byUrgency`
   - `orders.ts`: `orderActions`, `nextAction`, `reportOrders`/`reportFigure`, `isDueSoon`,
     `reworkTargets`, `activeTypes`, `isWholesaleType`
   - `permissions.ts`: `can`, `canOp`, `canSeePage` (or `useAuth()`)
4. **Use the server clock.** For "today", "overdue" and "due soon", use `useServerNow()` (IST
   `desk.at`), never `new Date()`.
5. **Send what the server expects.** Weights, touch and money go as decimal strings (`"12.500"`,
   `"91.60"`, `"1500.00"`). Orders need `rev`. Bookings and settings need `version`.
6. **Show the server's error text** with `toast.error(err)`. The messages are already readable.
7. **Anything the design shows that the backend can't do:** build it with a mock value, add
   `// TODO: new backend`, and add a row to `TODO_BACKEND.md` (table A).
8. **Before you finish:** `npm run typecheck`, `npm run check:backend`, then click through the
   page in demo mode as **each role** (role switcher in the top bar).

## Data you can read (all from `/desk`)

| Hook | Gives | Notes |
|---|---|---|
| `useOrders()` | `Order[]`, newest first | Workshop/Viewer: `name` = "Customer JWxxxx"; `mobile`, `customer`, `proof` = ""; `advance`/`charges` = null |
| `useFilteredOrders()` | orders after top-bar search and date filter | use for list pages |
| `useSettings()` | `Settings` | processes, types, calendar, report tabs, print header/footer, horizon, handoff |
| `usePeople("Customer" \| "Karigar" \| "Item", activeOnly?)` | directory | Workshop/Viewer get no customers and blank contact fields |
| `useMe()` / `useAuth()` | user, role, `can()` | `useAuth().demo` = sample mode |
| `useServerNow()` | `"YYYY-MM-DDTHH:mm"` IST | |
| `useDesk().data.users` / `.audit` | staff logins, last 50 audit rows | **Admin only**, otherwise `[]` |
| `photoUrl(order.photo)` / `qrUrl(order.no)` | image URLs | QR encodes `JW:<no>` |

## Writes (all via `useWrite`)

| Function | Server action | Who | Required fields |
|---|---|---|---|
| `bookOrder` | `orders.book` | Admin, Counter | `type, name, mobile, weight, touch, owner, kind, version`, `photo` (File) unless `repeat`; `reason` if Repeat; `item` only for wholesale types |
| `moveOrder` | `orders.move` | not Viewer (see ops below) | `no, rev, op` + op fields |
| `saveSettings` | `settings.save` | Admin | the whole `settings` object + `version` |
| `saveDirectory` | `directory.save` | Admin | `kind, name`, `mobile` for Customer/Karigar; `id` to edit; `active: 0` to archive (no delete) |
| `saveUser` | `users.save` | Admin | `name, mobile, role`; `pass` (12+ chars) on create, `""` keeps it; can't deactivate or demote yourself |

### `moveOrder` operations

Use `orderActions(order, role)`. It returns the buttons the old UI shows, in the same order, with
the form fields each one needs. The server re-checks everything.

| op | When available | Fields | Who |
|---|---|---|---|
| `issue` | not held, not in transit, before Delivery | `weight?` | Admin, Counter, Workshop |
| `receive` | in transit (`sent`) | `artisan?` (karigar **id**), `weight?` | Admin, Counter, Workshop |
| `deliver` | at Delivery, not in transit | `reason` (proof, required), `weight?` | Admin, Counter |
| `hold` | not held | `reason` (required) | Admin, Counter, Workshop |
| `resume` | held | — | Admin, Counter, Workshop |
| `assign` | not held, not in transit | `artisan` (karigar **id**, required) | Admin, Counter, Workshop |
| `rework` | not held, not in transit | `to` (step index from `reworkTargets`), `reason` (required) | Admin, Workshop |
| `promise` | any open order, even held | `due` (stamp ≥ now), `reason` (required) | Admin, Counter |
| `note` | any open order, even held | `reason` (required) | Admin, Counter, Workshop |

A **stale `rev`** fails with "Another operator updated this order. Refresh to review." `useWrite`
refreshes the desk after every success. On this error, show the message and let the user retry
once the desk has refreshed.

## Page by page

### Dashboard: `/dashboard` (everyone)
- **Cards:** `reportTabs(settings, "Card")` → `reportFigure(orders, tab, now, settings.horizon)`.
  Admins configure these in Settings, so don't hard-code the list. Shortcut chips:
  `reportTabs(settings, "Shortcut")`. A click opens Reports with that tab.
- **Attention list:** open orders whose `orderStatus` isn't On Time or Ready to Collect, sorted
  with `byUrgency`.
- **Role views in the old UI:** Workshop sees lanes "Receive" (`sent && !hold`), "At bench" (not
  sent, not held, not Delivery), "Blocked" and "All open", optionally filtered to one stage.
  Counter/Admin see "Follow up" (`hold || late || prediction.risk`) and "Ready to collect".
  Viewer sees "All open", "In transit", "Blocked" and "Due in horizon".

### Orders: `/orders` (everyone)
- `useFilteredOrders()` sorted with `byUrgency`. Type filter: `o.type === typeId`.
- Columns used today: photo, no, name, typeName, `itemName || metal`, stage, karigar
  (`currentKarigar`) or handler or "In transit", grams, due (red if `late`), status.
- CSV export: build it in the browser from the filtered list (the old UI does the same).

### Order detail: `/orders/:no` (everyone)
- Header: photo, name, mobile, notes/itemName, `StatusBadge`, QR.
- Stage tracker: `steps` + Delivery, current = `index`. `nextAction(order)` gives the hint line.
  `elapsed` is working minutes at the stage (or since issue when `sent`), shown with `formatDuration`.
- Facts: due, original, booked (`at`), grams, touch, `metal · owner`, `kind repeat`, handler,
  karigar, item. **Advance and charges for Admin/Counter only** (`can("viewCustomer")`).
- Forecast: `prediction.eta`. Show "learned from …" if `prediction.learned > 0`
  (`prediction.samples` lists the order numbers used).
- Weight checks: `order.checks[]` (from → to, out/in mg, delta). Present these as readings to
  verify, never as metal loss.
- Visits table: label, entered, transfer `wait` (if `receivedFrom`), work `bench`, artisan,
  gramsIn/out.
- History: newest first. Action names are `Booked`, `Imported`, `issue`, `receive`, …
- Buttons: `orderActions(order, role)`. Job card (print) for everyone. Customer copy and Repeat
  for Admin/Counter. Karigar copy for everyone.

### New order: `/orders/new` (Admin, Counter; route is already guarded)
1. Type select: `activeTypes(settings)`. On change, call `getPlan(type)` to show the route
   (`steps[].label → Delivery`) and pre-fill the promised date with `plan.due`.
2. If the user **didn't change** the date, **leave `due` out** of `bookOrder`. The server then
   recalculates it at save time. Send `due` only when it was edited.
3. Kind New/Repeat. Repeat needs `reason`; a repeat of an existing order sends `repeat: no` and
   may omit the photo (it reuses the old one).
4. Customer: pick from `usePeople("Customer")` to fill name and mobile. The server matches by
   mobile, and the name must equal the master's name exactly. A new mobile creates the customer
   (`company`/`city` optional).
5. Wholesale item select only when `isWholesaleType(type)`, using `usePeople("Item")`.
6. Optional "Check delivery promise": `getEstimate({type, kind, touch, weight, metal, due?})` →
   `eta`, `risk`, `queue[]`, `evidence[]`.
7. Save: `bookOrder({... , version: desk.version, photo: file})` → `{ id: "JW24045" }`. Then go
   to `/orders/JW24045`. The error "Route settings changed. Refresh before booking." means the
   settings `version` is stale.

### Deliveries: `/deliveries` (Admin, Counter, Viewer)
- Old UI: pick a day (default today from `desk.at`) and show a 7-day strip from 2 days before to
  4 after, with open orders due on each day (`o.due.startsWith(day)`). Then list that day's orders
  sorted with `byUrgency`.
- "Ready to collect" = `orderStatus(o) === "Ready to Collect"`. Collection = `deliver` with proof
  in `reason`.

### Reports: `/reports` (Admin, Counter, Viewer)
- Tabs: `settings.reports` excluding `placement === "Hidden"`. Rows come from `reportOrders`.
- Old UI tables, all calculated in the browser from orders:
  - work in progress by stage (pending, grams, in transit, stage late, blocked)
  - by order type and by wholesale item (pending, grams, overdue, delivered, delivered on or
    before `original`)
  - department performance and karigar workload from `visits` (visits, completed, mean `bench`,
    mean `wait`, grams in/out)
  - blocks, delays and rework from `history` (hold, rework, note, promise)

### Masters: `/masters` (Admin only)
- Tabs Customer, Karigar, Item (`usePeople(kind, false)` to include archived) and User
  (`desk.users`). Add/edit uses `saveDirectory` / `saveUser`. Archive/restore saves the same
  record with `active: 0/1`. There is no delete.
- Users: roles Viewer, Workshop, Counter, Admin. Password 12+ characters on create, blank to keep
  on edit. Saving a user signs out their sessions. In demo mode the demo Admin can't be edited.
- Audit: `desk.audit` (`at, name, action, ref`), last 50 only.

### Settings: `/settings` (Admin only)
- Edit a copy of `settings` and save the **whole object** with `saveSettings({ settings, version })`.
  The error "Setup changed. Refresh first." means someone saved in between.
- Processes `{id, label, mins}`. Show minutes as working days with
  `minutesToDays`/`daysToMinutes` and `settings.calendar`. "Delivery" is implicit: never add it.
- Order types `{id, label, active, wholesale, target, route[{id, mins}]}`. `mins: 0` uses the
  process default, and `target: 0` makes the promise the sum of the route.
- Calendar `{open, close, off[weekday 0=Sun], holidays["YYYY-MM-DD"]}`. Also `horizon` (days),
  `handoff` (transit minutes), print `header`/`footer`/`format`, and report tabs (`reports[]`).
- The server rejects duplicate ids or labels, a process still used by a route or report tab, and
  having no active type.

### Scan QR (top bar, everyone)
- Codes read `JW:<no>`. `parseScan()` in `ScanQrModal.tsx` then opens `/orders/<no>`. Camera
  scanning isn't built yet (the old UI uses jsQR on the camera stream).

## When the new backend arrives
Change only `src/api/` (`client.ts`, `index.ts`, `types.ts`) and, if units change,
`src/lib/format.ts`. Then run `npm run check:backend` against it, after updating the script's
expected shapes.
