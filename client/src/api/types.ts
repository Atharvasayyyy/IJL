/**
 * Adapter for the old backend. Replace these functions when the new backend is ready.
 *
 * Types for the old backend's responses. Taken from the real code in
 * indian-jewelcast-oms: src/workshop.ts (preferences, makeOrder, Visit, stats,
 * forecast, discrepancies, plan, assessBooking) and src/store.ts (User, Person,
 * view()).
 *
 * UNITS (as stored by the old backend):
 *   grams / gramsIn / gramsOut / weight  → milligrams (integer)
 *   touch                                → percent × 100 (8350 = 83.50%)
 *   advance / charges                    → paise (integer) or null
 *   mins / elapsed / limit / wait / bench → working minutes
 *   timestamps                           → "YYYY-MM-DDTHH:mm", IST civil time, no offset
 */

/** "YYYY-MM-DDTHH:mm" in IST. Empty string means "not set" on some fields. */
export type Stamp = string;

export type Role = "Admin" | "Counter" | "Workshop" | "Viewer";
export const ROLES: Role[] = ["Admin", "Counter", "Workshop", "Viewer"];

/* ------------------------------------------------------------------ */
/* Settings (config.body)                                              */
/* ------------------------------------------------------------------ */

export type ReportMetric =
  | "pending"
  | "overdue"
  | "new"
  | "upcoming"
  | "blocked"
  | "late"
  | "transit"
  | "ready"
  | "delivered"
  | "repeat"
  | "rework"
  | "risk"
  | "all";

export type ReportPlacement = "Card" | "Shortcut" | "Reports only" | "Hidden";

export interface ReportTab {
  id: string;
  label: string;
  metric: ReportMetric;
  /** Order type id, "" = all types */
  type: string;
  /** Process id or "delivery", "" = all stages */
  stage: string;
  measure: "Orders" | "Grams";
  placement: ReportPlacement;
}

export interface ShopCalendar {
  /** Opening hour 0–22 */
  open: number;
  /** Closing hour 1–23 (greater than open) */
  close: number;
  /** Closed weekdays, 0 = Sunday */
  off: number[];
  /** "YYYY-MM-DD" */
  holidays: string[];
}

/** A production stage (CAD, CAM, Wax, Casting...). "Delivery" is implicit and never listed. */
export interface Process {
  id: string;
  label: string;
  /** Default working-minute budget for this stage */
  mins: number;
}

export interface RouteStep {
  /** Process id */
  id: string;
  /** 0 = use the process default */
  mins: number;
}

export interface OrderType {
  id: string;
  label: string;
  /** Missing = active */
  active?: boolean;
  /** Missing = (id === "wholesale") */
  wholesale?: boolean;
  /** Independent promise in working minutes; 0 = sum of route */
  target: number;
  route: RouteStep[];
}

export interface Settings {
  header: string;
  footer: string;
  format: "Compact" | "Full";
  reports: ReportTab[];
  /** Upcoming window in calendar days */
  horizon: number;
  /** Allowed working minutes in transit between stages */
  handoff: number;
  calendar: ShopCalendar;
  processes: Process[];
  types: OrderType[];
}

/* ------------------------------------------------------------------ */
/* People and users                                                    */
/* ------------------------------------------------------------------ */

export type PersonKind = "Customer" | "Karigar" | "Item";

/** Directory entry. For Workshop/Viewer, mobile/company/city are blanked and customers are omitted. */
export interface Person {
  id: string;
  name: string;
  mobile: string;
  company: string;
  city: string;
  kind: PersonKind;
  /** 1 = active, 0 = archived */
  active: number;
  /** Items only, e.g. "Rings" ("" otherwise) */
  category?: string;
}

export interface User {
  id: string;
  name: string;
  /** Blank for demo preview users */
  mobile: string;
  /** Short login name, e.g. "ADM01". Login works with it or with the mobile. */
  staffId?: string;
  role: Role;
  active: number;
  /** JSON of the per-module rights from the Users design ("" = role defaults). Not enforced. */
  permissions?: string;
}

/** One row of the audit log (Admin only, last 50). */
export interface AuditRow {
  at: Stamp;
  /** User name; null if the user was deleted */
  name: string | null;
  /** e.g. "orders.book", "orders.move", "settings.save" */
  action: string;
  /** Order number, record id or "settings" */
  ref: string;
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

export type Metal =
  | "Yellow gold"
  | "Rose gold"
  | "White gold"
  | "Silver"
  | "Brass"
  | "Unspecified";
export const METALS: Metal[] = [
  "Yellow gold",
  "Rose gold",
  "White gold",
  "Silver",
  "Brass",
  "Unspecified",
];

/** Planned step snapshot inside an order (also returned by /plan). */
export interface Step {
  id: string;
  label: string;
  mins: number;
  /** Planned finish time */
  planned: Stamp;
}

/** One stay of the order at a stage. The last visit is the current one. */
export interface Visit {
  /** Process id or "delivery" */
  id: string;
  label: string;
  mins: number;
  entered: Stamp;
  by: string;
  /** Karigar display text "Name · abc123" or "" */
  artisan: string;
  /** Working minutes in transit before this receipt */
  wait: number;
  /** Working minutes from entered to exit */
  bench?: number;
  exit?: Stamp;
  outBy?: string;
  /** mg */
  gramsIn?: number;
  /** mg */
  gramsOut?: number;
  reason?: string;
  /** Issue timestamp that this receipt pairs with */
  receivedFrom?: Stamp;
}

export type HistoryAction =
  | "Booked"
  | "Imported"
  | "issue"
  | "receive"
  | "hold"
  | "resume"
  | "deliver"
  | "rework"
  | "assign"
  | "promise"
  | "note";

export interface HistoryEntry {
  at: Stamp;
  actor: string;
  action: HistoryAction | string;
  detail: string;
}

/** Weight difference between an issue and the following receipt. */
export interface WeightCheck {
  from: string;
  to: string;
  /** mg */
  out: number;
  /** mg */
  in: number;
  /** mg */
  delta: number;
  at: Stamp;
}

export interface PredictionEvidence {
  stage: string;
  minutes: number;
  /** 0 = scheduled time used (fewer than 3 similar jobs) */
  peers: number;
  remaining: number;
}

export interface Prediction {
  eta: Stamp;
  /** Number of steps estimated from history */
  learned: number;
  evidence: PredictionEvidence[];
  /** Total remaining working minutes */
  total: number;
  /** Order numbers used as examples */
  samples: string[];
  /** True if eta is after the promised date */
  risk: boolean;
}

/** Order as stored by the old backend (jobs.body). */
export interface StoredOrder {
  no: string;
  /** Customer directory id ("" when hidden) */
  customer: string;
  /** "Customer JWxxxx" when hidden */
  name: string;
  /** "" when hidden */
  mobile: string;
  /** Order type id */
  type: string;
  typeName: string;
  /** mg */
  grams: number;
  /** % × 100 */
  touch: number;
  owner: "Customer" | "IJPL";
  kind: "New" | "Repeat";
  /** Photo UUID → photoUrl() (the main design photo) */
  photo: string;
  /** Extra design photo UUIDs (2nd to 6th), added with "orders.photo" */
  photos?: string[];
  metal: Metal;
  /** paise, null if empty or hidden */
  advance: number | null;
  /** paise, null if empty or hidden */
  charges: number | null;
  /** Item directory id (wholesale only) */
  item: string;
  itemName: string;
  notes: string;
  /** Previous order number for a linked repeat */
  repeat: string;
  /** Repeat reason */
  reason: string;
  /** Staff member handling the order */
  handler: string;
  /** Old system reference (imports) */
  legacy: string;
  steps: Step[];
  wholesale: boolean;
  /** Transfer threshold in working minutes */
  handoff: number;
  /** Booking time */
  at: Stamp;
  /** First promise; never changes */
  original: Stamp;
  /** Current promise */
  due: Stamp;
  /** Automatic date calculated at booking */
  scheduled: Stamp;
  calendar: ShopCalendar;
  /** Index into steps; === steps.length means at Delivery */
  index: number;
  /** Issue time while in transit, "" otherwise */
  sent: Stamp;
  /** Block reason, "" when not on hold */
  hold: string;
  /** Collection time, "" until delivered */
  delivered: Stamp;
  /** Collection proof ("" when hidden) */
  proof: string;
  /** Revision; send back with orders.move */
  rev: number;
  visits: Visit[];
  history: HistoryEntry[];
}

/** Order as returned by /desk: stored order + calculated fields. */
export interface Order extends StoredOrder {
  /** Not delivered yet */
  open: boolean;
  /** Current stage label, "Delivery" or "Delivered" */
  stage: string;
  /** Working minutes at current stage (or in transit) */
  elapsed: number;
  /** Budget for current stage (or handoff if in transit) */
  limit: number;
  /** Past the promised date */
  late: boolean;
  /** Over the current stage / transit budget */
  stageLate: boolean;
  /** In transit between stages */
  waiting: boolean;
  checks: WeightCheck[];
  /** null for delivered orders */
  prediction: Prediction | null;
}

/* ------------------------------------------------------------------ */
/* Endpoints                                                           */
/* ------------------------------------------------------------------ */

/** GET /desk */
export interface Desk {
  /** Server "now" in IST */
  at: Stamp;
  demo: boolean;
  me: User;
  settings: Settings;
  /** Settings version; send with orders.book and settings.save */
  version: number;
  orders: Order[];
  people: Person[];
  /** Admin only, otherwise [] */
  users: User[];
  /** Admin only, otherwise [] */
  audit: AuditRow[];
}

/** POST /plan */
export interface Plan {
  steps: Step[];
  type: string;
  typeName: string;
  wholesale: boolean;
  handoff: number;
  due: Stamp;
}

/** POST /estimate (Admin, Counter) */
export interface Estimate extends Prediction {
  target: Stamp;
  planEnd: Stamp;
  scheduled: Stamp;
  at: Stamp;
  queue: { label: string; count: number }[];
}

/** Write actions return the id of what was saved (order no, uuid, or "settings"). */
export interface WriteResult {
  id: string;
}

/* ------------------------------------------------------------------ */
/* Request inputs                                                      */
/* Numbers are sent as DECIMAL STRINGS; the old server converts them.  */
/* ------------------------------------------------------------------ */

/** POST /login. The server strips spaces/+/-/() and a leading 91 itself. */
export interface LoginInput {
  /** 10-digit mobile number */
  mobile: string;
  pass: string;
}

export interface EstimateInput {
  type: string;
  kind: "New" | "Repeat";
  /** Percent as decimal string, e.g. "91.60" */
  touch: string;
  /** Grams as decimal string, up to 3 decimals, e.g. "12.500" */
  weight: string;
  metal?: Metal;
  /** Manual promise; omit for automatic */
  due?: Stamp;
}

export interface BookOrderInput {
  type: string;
  name: string;
  mobile: string;
  /** Grams, decimal string up to 3 decimals */
  weight: string;
  /** Percent, decimal string up to 2 decimals */
  touch: string;
  owner: "Customer" | "IJPL";
  kind: "New" | "Repeat";
  metal?: Metal;
  /** Rupees, decimal string up to 2 decimals, or "" */
  advance?: string;
  /** Rupees, decimal string up to 2 decimals, or "" */
  charges?: string;
  /** Item directory id — wholesale types only */
  item?: string;
  notes?: string;
  handler?: string;
  /**
   * Manual promise. OMIT (don't send the /plan date back) to let the server use the
   * automatic date at the moment of saving — same as the old UI.
   */
  due?: Stamp;
  /** Required when kind is "Repeat" */
  reason?: string;
  /** Previous order number to reuse its photo */
  repeat?: string;
  /** Design photo (JPEG/PNG/WebP) — required unless `repeat` is set. The adapter uploads it. */
  photo?: File | null;
  /** Only used when a new customer is created */
  company?: string;
  city?: string;
  /** Settings version from /desk */
  version: number;
}

export type MoveOp =
  | "issue"
  | "receive"
  | "hold"
  | "resume"
  | "deliver"
  | "rework"
  | "assign"
  | "promise"
  | "note";

export interface MoveOrderInput {
  no: string;
  /** Current order rev from /desk */
  rev: number;
  op: MoveOp;
  reason?: string;
  /** Karigar directory id */
  artisan?: string;
  /** Rework: step index to send back to */
  to?: number;
  /** Promise: new date */
  due?: Stamp;
  /** Grams, decimal string, or "" */
  weight?: string;
}

export interface SaveDirectoryInput {
  /** Omit to create */
  id?: string;
  kind: PersonKind;
  name: string;
  /** Required for Customer/Karigar */
  mobile?: string;
  company?: string;
  city?: string;
  /** Items only */
  category?: string;
  active?: number;
}

export interface SaveUserInput {
  /** Omit to create */
  id?: string;
  name: string;
  mobile: string;
  /** "" keeps the current one; a new user gets the next free one for the role (e.g. CNT02) */
  staffId?: string;
  role: Role;
  active?: number;
  /** 12+ characters; required on create, "" keeps current */
  pass?: string;
  /** Module → { View, Create, Edit, Delete } (stored, not enforced) */
  permissions?: Record<string, Record<string, boolean>>;
}
