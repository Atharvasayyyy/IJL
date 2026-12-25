/**
 * npm run db:seed
 * Fills the "demo" schema with the fictional sample data (the same as the first `npm run dev`).
 * Never touches the real data ("public"). With Supabase, the sample photos go to demo/… in the bucket.
 * To start over: npm run reset-demo, then npm run db:seed.
 */
import { connectionHint, openStore } from "../src/app/open-store.ts";
import { seedDemo } from "../src/features/demo/seed.ts";

try {
  const store = await openStore("demo");
  try {
    if ((await store.users()).length) {
      console.log('The "demo" schema already has sample data. Run npm run reset-demo first to start over.');
    } else {
      console.log("Adding sample data to the demo schema …");
      await seedDemo(store);
      console.log(`Done: ${(await store.list()).length} sample orders.`);
    }
  } finally {
    await store.close();
  }
} catch (e) {
  console.error("Seed failed: " + (e as Error).message);
  const hint = connectionHint(e);
  if (hint) console.error(hint);
  process.exit(1);
}
