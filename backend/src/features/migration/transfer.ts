/**
 * Import active orders from the old paper/spreadsheet system (run with the migration CLI).
 * Each row says which stage the job is at now; earlier history is not invented.
 * Without `commit` it only simulates and rolls everything back.
 */
import { z } from "zod";
import type { Store } from "../../app/store.ts";
import { now } from "../../shared/time.ts";
import { label, stamp } from "../../shared/validation.ts";
import { makeOrder } from "../orders/order.create.ts";
import { processPhoto } from "../photos/photo.process.ts";
const source = z
  .object({
    legacy: label.regex(/^[A-Za-z0-9._-]+$/),
    at: stamp,
    due: stamp,
    stage: label,
    received: stamp,
    verifiedBy: label,
    image: z.string().max(8500000),
    type: label,
    name: label,
    mobile: label,
    weight: label,
    touch: label,
    owner: label,
    kind: label,
    handler: label,
    metal: label,
    notes: z.string().max(400).default(""),
    item: z.string().default(""),
    reason: z.string().default(""),
    advance: z.string().default(""),
    charges: z.string().default(""),
  })
  .strict();
// Staged active jobs only. Reconstruct no previous production events from an ambiguous status.
export async function transfer(db: Store, rows: unknown, commit = false) {
  const batch = z.array(source).min(1).max(100).parse(rows);
  const token = new Set<string>();
  const { settings, version } = await db.config(),
    today = now();
  const validated = await Promise.all(
    batch.map(async (r) => {
      const legacy = r.legacy.toUpperCase();
      // Check the batch itself before waiting on the database (rows are checked in parallel).
      if (token.has(legacy) || /^JW\d+$/i.test(legacy)) throw Error("Duplicate or reserved source number");
      token.add(legacy);
      if (await db.db.one("select 1 from jobs where source=? or no=?", [legacy, legacy]))
        throw Error("Duplicate or reserved source number");
      if (r.at > r.received || r.received > today)
        throw Error("Check booking and receipt times");
      const p = makeOrder(
        settings,
        { ...r, customer: "checked", photo: "checked" },
        legacy,
        r.handler,
        r.at,
      );
      if (!p.steps.some((s) => s.label === r.stage) && r.stage !== "Delivery")
        throw Error(
          "Select an exact process after reviewing the old department",
        );
      return { r, legacy, jpg: await processPhoto(r.image) };
    }),
  );
  const receipt: {
    source: string;
    order: string;
    stage: string;
    mg: number;
  }[] = [];
  const dry = new Error("preview");
  try {
    await db.atomic(async (db) => {
      for (const { r, legacy, jpg } of validated) {
        const no = await db.create({ ...r, version }, jpg, r.handler, r.at, legacy);
        const o = await db.get(no);
        o.index =
          r.stage === "Delivery"
            ? o.steps.length
            : o.steps.findIndex((s) => s.label === r.stage);
        const step = o.steps[o.index];
        o.visits = [
          {
            id: step?.id ?? "delivery",
            label: r.stage,
            entered: r.received,
            by: r.handler,
            artisan: "",
            wait: 0,
            mins: step?.mins ?? 0,
          },
        ];
        o.history.push({
          at: today,
          actor: r.verifiedBy,
          action: "Imported",
          detail:
            legacy +
            " · confirmed " +
            r.stage +
            " at " +
            r.received +
            " · earlier history unavailable",
        });
        await db.save(o);
        await db.log("migration", "import", no);
        receipt.push({
          source: legacy,
          order: no,
          stage: r.stage,
          mg: o.grams,
        });
      }
      if (!commit) throw dry;
    });
  } catch (err) {
    if (err !== dry) throw err;
  }
  return {
    mode: commit ? "applied" : "simulation",
    count: receipt.length,
    mg: receipt.reduce((a, b) => a + b.mg, 0),
    receipt,
  };
}
