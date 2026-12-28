/**
 * npm run build  (Vercel runs this before deploying the backend)
 * Bundles src/vercel.ts into dist/fn/handler.mjs, plain JavaScript that api/index.js serves.
 * npm packages stay external (Vercel installs them). The bundle sits two folders deep, like
 * src/shared/migrations.ts, so its "../../supabase/migrations/" still points at the SQL files.
 */
import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";

await build({
  entryPoints: ["src/vercel.ts"],
  outfile: "dist/fn/handler.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  packages: "external",
  logLevel: "info",
});

// Vercel wants an output folder; the backend has no web pages, so it only asks search engines to stay out.
mkdirSync("public", { recursive: true });
writeFileSync("public/robots.txt", "User-agent: *\nDisallow: /\n");
