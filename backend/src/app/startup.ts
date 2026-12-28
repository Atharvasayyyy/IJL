/**
 * What the backend does once when it starts, shared by the long-running server (src/server.ts)
 * and the Vercel function (src/vercel.ts): open the database and, on a new real database,
 * create the first admin from ADMIN_NAME / ADMIN_MOBILE / ADMIN_PASSWORD.
 */
import { config } from "./config.ts";
import { openStore } from "./open-store.ts";
import type { Store } from "./store.ts";
import { seedDemo } from "../features/demo/seed.ts";

/** Thrown when a new real database has no usable ADMIN_* settings. */
export class AdminMissing extends Error {}

export async function prepareStore(): Promise<Store> {
  const store = await openStore();
  try {
    if (!(await store.users()).length) {
      if (config.demo) {
        console.log("Empty demo schema: adding sample data …");
        await seedDemo(store);
      } else {
        const pass = process.env.ADMIN_PASSWORD;
        if (!process.env.ADMIN_MOBILE || !pass || /change-me|<[^>]*>/i.test(pass))
          throw new AdminMissing(
            "New database: set ADMIN_MOBILE and ADMIN_PASSWORD (12+ characters, not the placeholder) for the first admin.",
          );
        await store.account(
          { name: process.env.ADMIN_NAME || "Admin", mobile: process.env.ADMIN_MOBILE, pass, role: "Admin" },
          "",
        );
      }
    }
  } catch (e) {
    await store.close().catch(() => {});
    throw e;
  }
  return store;
}
