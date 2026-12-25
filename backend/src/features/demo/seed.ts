/**
 * Demo data for `npm run dev`. Used only when the demo database is empty.
 * Every name is fictional and every mobile number is a fake 90000… number.
 *
 * - Users: Rajesh Mehta (Admin), Vishal Parmar (Floor Staff), Priya Deshmukh (Order Desk)
 * - Customers, karigars and items (with categories) from the Masters design
 * - Order-type lead times from the Masters design
 * - 14 open orders (JW24001–JW24014) at different stages, dated around today
 * - 30 delivered orders, so reports and the delivery forecast have history
 */
import { randomUUID } from "node:crypto";
import type { Store } from "../../app/store.ts";
import { addWork, now, work } from "../../shared/time.ts";
import { change } from "../orders/order.move.ts";
import type { Settings } from "../settings/settings.schema.ts";
import { samplePhoto } from "./sample-photos.ts";

const DAY = 660; // working minutes in one shop day (10:00–21:00)

const CUSTOMERS = [
  ["Nasirbhai Mulla", "Mulla Ornaments", "9000000101", "Mumbai"],
  ["Rajesh Soni", "Soni Jewellers", "9000000102", "Surat"],
  ["Mahesh Zaveri", "Zaveri Bullion & Gold", "9000000103", "Mumbai"],
  ["Kiran Shah", "Kiran Jewellers", "9000000104", "Ahmedabad"],
  ["Bhavin Parekh", "Parekh Fine Craft", "9000000105", "Rajkot"],
  ["Sonal Gold", "Sonal Gold", "9000000106", "Pune"],
  ["Farhan Shaikh", "", "9000000107", "Thane"],
  ["Leela Ornaments", "Leela Ornaments", "9000000108", "Nashik"],
  ["Pooja Shah", "", "9000000109", "Mumbai"],
  ["Meena Jewels", "Meena Jewels", "9000000110", "Vadodara"],
  ["Ravi Chains", "Ravi Chains", "9000000111", "Mumbai"],
  ["Anil Kothari", "", "9000000112", "Pune"],
  ["Deepak Bangles", "Deepak Bangles", "9000000113", "Surat"],
  ["Hetal Desai", "", "9000000114", "Mumbai"],
] as const;

const KARIGARS = [
  ["Vishal Parmar", "IJPL CAD Studio", "9000000201", "Mumbai"],
  ["Ramesh Soni", "Soni Casting Works", "9000000202", "Mumbai"],
  ["Imran Shaikh", "Shaikh Wax & CAM", "9000000203", "Thane"],
  ["Dipak Panchal", "Panchal Finishing", "9000000204", "Mumbai"],
] as const;

const ITEMS = [
  ["Antique Bridal Ring", "Rings"],
  ["22K Carved Bangle", "Bangles"],
  ["Temple Haram Necklace", "Necklaces"],
  ["Filigree Jhumka", "Earrings"],
  ["22K Machine Bangles Set", "Bangles"],
  ["22K Hollow Rope Chain", "Chains"],
  ["22K Fancy Mangalsutra", "Mangalsutra"],
] as const;

/**
 * Open orders: [customer index, item description, type, touch, stage index, due in days from today]
 * Stage index: 0 = CAD, 1 = CAM … ; route length = at Delivery.
 */
const OPEN: [number, string, string, string, number | "delivery", number][] = [
  [0, "22K Gold Ring", "gold", "83.50", 3, -2],
  [1, "22K Gold Necklace", "retail", "91.60", 4, -1],
  [2, "18K Gold Bangles", "wholesale", "75.00", 2, 0],
  [3, "925 Silver Anklet", "silver", "92.50", "delivery", 1],
  [4, "20K Gold Pendant", "gold", "83.50", 0, 2],
  [5, "925 Silver Chain", "silver", "92.50", 1, 2],
  [6, "22K Gold Kada", "retail", "91.60", 4, 1],
  [7, "18K Rose Gold Earrings", "gold", "75.00", 3, 1],
  [8, "22K Gold Mangalsutra", "wholesale", "91.60", 1, 4],
  [10, "925 Silver Bracelet", "silver", "92.50", 2, -1],
  [11, "22K Gold Chain", "wholesale", "91.60", "delivery", 0],
  [9, "20K Gold Ring", "gold", "83.50", 0, 6],
  [12, "22K Gold Bangles", "wholesale", "91.60", 4, 1],
  [13, "18K Gold Pendant", "beads", "75.00", 3, 0],
];

/** Lead times from the Masters design (working minutes per stage; 0 = stage skipped). */
function designSettings(s: Settings): Settings {
  const ids = ["p0", "p1", "p2", "p3", "p4"]; // CAD, CAM, Wax, Casting, Factory
  const lead: Record<string, number[]> = {
    gold: [2 * DAY, 2 * DAY, DAY, DAY, 0],
    beads: [2 * DAY, DAY, DAY, DAY, 0],
    silver: [DAY, DAY, 12 * 60, DAY, 0],
    retail: [2 * DAY, 2 * DAY, DAY, DAY, 4 * DAY],
    wholesale: [2 * DAY, 2 * DAY, DAY, DAY, 5 * DAY],
  };
  return {
    ...s,
    header: "IJPL · Mumbai Workshop",
    types: s.types.map((t) => ({
      ...t,
      route: ids.map((id, i) => ({ id, mins: lead[t.id]![i]! })).filter((r) => r.mins > 0),
    })),
  };
}

const metalOf = (item: string, type: string) =>
  type === "silver" ? "Silver" : /rose/i.test(item) ? "Rose gold" : "Yellow gold";

const day = (offset: number) =>
  new Date(new Date(now() + "Z").getTime() + 86400000 * offset).toISOString().slice(0, 10);

export async function seedDemo(store: Store) {
  const photos = await Promise.all(Array.from({ length: 5 }, (_, i) => samplePhoto(i)));
  await store.atomic(async (store) => {
    // Users (demo mode signs everyone in as the Admin, so passwords are random).
    const admin = "Rajesh Mehta";
    await store.account({ name: admin, role: "Admin", mobile: "9000000301", pass: randomUUID() }, "");
    await store.account({ name: "Vishal Parmar", role: "Workshop", mobile: "9000000302", pass: randomUUID() }, "");
    await store.account({ name: "Priya Deshmukh", role: "Counter", mobile: "9000000303", pass: randomUUID() }, "");

    // Settings with the design's lead times.
    const { settings, version } = await store.config();
    await store.setup(designSettings(settings), version);
    const cfg = await store.config();

    // Masters.
    for (const [name, company, mobile, city] of CUSTOMERS)
      await store.savePerson({ kind: "Customer", name, company, mobile, city });
    const karigars: string[] = [];
    for (const [name, company, mobile, city] of KARIGARS)
      karigars.push(name + " · " + (await store.savePerson({ kind: "Karigar", name, company, mobile, city })).slice(0, 6));
    const items: string[] = [];
    for (const [name, category] of ITEMS) items.push(await store.savePerson({ kind: "Item", name, category }));

    const book = (i: number, cust: number, item: string, type: string, touch: string, due: string, start: string) =>
      store.create(
        {
          version: cfg.version,
          name: CUSTOMERS[cust]![0],
          mobile: CUSTOMERS[cust]![2],
          handler: i % 2 ? admin : "Priya Deshmukh",
          type,
          weight: (12 + ((i * 7919) % 60000) / 1000).toFixed(3),
          touch,
          owner: i % 3 ? "Customer" : "IJPL",
          metal: metalOf(item, type),
          kind: i % 5 === 4 ? "Repeat" : "New",
          reason: i % 5 === 4 ? "Casting defect" : "",
          item: type === "wholesale" ? items[i % items.length]! : "",
          notes: item,
          due: due + "T18:00",
          charges: String(1500 + i * 95),
          advance: i % 3 === 0 ? "" : String(5000 + i * 1000),
        },
        photos[i % 5]!,
        admin,
        start,
      );

    // Moves an order forward `stages` times (issue + receive), never past now.
    const advance = async (no: string, stages: number, start: string, perStage: number, i: number) => {
      const o = await store.get(no);
      let at = start;
      for (let p = 0; p < stages; p++) {
        at = addWork(at, perStage, cfg.settings.calendar);
        if (at > now()) break;
        change(o, { op: "issue" }, admin, at);
        at = addWork(at, 20, cfg.settings.calendar);
        if (at > now()) break;
        change(o, { op: "receive", artisan: karigars[(i + p) % karigars.length] }, "Vishal Parmar", at);
      }
      return { o, at };
    };

    // 14 open orders → JW24001 … JW24014.
    for (const [i, [cust, item, type, touch, stageAt, dueIn]] of OPEN.entries()) {
      const steps = cfg.settings.types.find((t) => t.id === type)!.route.length;
      const target = stageAt === "delivery" ? steps : Math.min(stageAt, steps);
      // Book a few days back, then space the stage moves so the order reached its current
      // stage recently: 2, 6.5 or 15 working hours ago (the last one shows as late at its stage).
      const start = day(target ? -(target + 2) : -1) + "T10:00";
      const no = await book(i, cust, item, type, touch, day(dueIn), start);
      const margin = [120, 390, 900][i % 3]!;
      const perStage = target ? Math.max(60, Math.floor((work(start, now(), cfg.settings.calendar) - margin) / target) - 20) : 0;
      const { o } = await advance(no, target, start, perStage, i);
      if (i === 9) change(o, { op: "hold", reason: "Waiting for design approval" }, admin, o.history.at(-1)!.at);
      await store.save(o);
    }

    // 30 delivered orders over the last two months (history for reports and the forecast).
    for (let i = 0; i < 30; i++) {
      const [cust, item, type, touch] = OPEN[i % OPEN.length]!;
      const steps = cfg.settings.types.find((t) => t.id === type)!.route.length;
      const start = day(-60 + i) + "T10:00";
      const no = await book(i + 20, cust, item, type, touch, day(-60 + i + 14), start);
      const { o, at } = await advance(no, steps, start, 420 + (i % 5) * 55, i);
      if (o.index === steps && !o.sent) change(o, { op: "deliver", reason: "Collected · slip signed" }, admin, at);
      await store.save(o);
    }
  });
}
