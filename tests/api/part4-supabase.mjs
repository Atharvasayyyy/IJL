// Part 4 — Supabase storage and database (read-only checks + API calls). Never prints keys.
import { Api, bucket, check, notTested, projectUrl, step, supabaseDb } from "../lib.mjs";
import { testPng } from "../e2e/ui.mjs";

export async function run(ctx) {
  const db = supabaseDb(ctx.schema);
  const b = bucket();
  const admin = ctx.adminApi;
  try {
    const no = ctx.orders.byType?.gold;
    const o = no && (await admin.order(no));

    await step("photo path", "file at the expected path, DB holds the path", async () => {
      const row = (await db.query("select id, path, size, jpg is null as no_bytes from photos where id=$1", [o.photo])).rows[0];
      const ym = o.at.slice(0, 7).replace("-", "/");
      const want = `${ctx.schema}/orders/${ym}/${o.photo}.jpg`;
      check("photo stored at the expected path", want, row?.path ?? "no row", row?.path === want);
      check("database holds the path, not the bytes", "jpg column empty, size recorded", row ? `jpg empty: ${row.no_bytes}, size ${row.size} bytes` : "no row", row?.no_bytes && row.size > 0);
      const exists = row && (await b.exists(row.path));
      check("file exists in the bucket", "yes", exists ? "yes" : "no", exists);
      const body = (await db.query("select length(body) as n, body like '%base64%' as has_b64 from jobs where no=$1", [no])).rows[0];
      check("order row holds no image data", "no base64 in the order JSON", `${body.n} chars, base64: ${body.has_b64}`, !body.has_b64);
    });

    await step("bucket private", "public URL refused", async () => {
      const row = (await db.query("select path from photos where id=$1", [o.photo])).rows[0];
      const r = await fetch(`${projectUrl()}/storage/v1/object/public/${b.name}/${row.path}`);
      check("bucket is private (public link refused)", "not 200", r.status, r.status !== 200);
    });

    await step("/photo route", "works signed in, 401 signed out", async () => {
      const r = await admin.get("/photo/" + o.photo);
      check("/photo works when signed in", "200 image/jpeg", `${r.status} ${r.headers.get("content-type")} ${r.data.length ?? 0} bytes`, r.status === 200 && /jpeg/.test(r.headers.get("content-type")));
      const anon = await new Api(ctx.B).get("/photo/" + o.photo);
      check("/photo refused when signed out", "401", anon.status, anon.status === 401);
      const cache = r.headers.get("cache-control");
      check("/photo is not cached publicly", "private cache", cache, /private/.test(cache ?? ""));
    });

    notTested("Row Level Security with the anon key", "anon key cannot read tables or the bucket", "Skipped: needs the project's anon (public) key, which is not in backend/.env and was not provided. Ask before running.");

    await step("repeat order: no duplicate upload", "same photo, no new file", async () => {
      const rep = ctx.orders.repeat && (await admin.order(ctx.orders.repeat));
      const orig = await admin.order(ctx.orders.byType.gold);
      const n = (await db.query("select count(*)::int as n from photos where id=$1", [orig.photo])).rows[0].n;
      check("repeat order reuses the photo (no new row/file)", "same photo id, 1 photo row", rep ? `repeat ${rep.no} photo ${rep.photo === orig.photo ? "same" : "different"}, rows ${n}` : "no repeat order", rep && rep.photo === orig.photo && n === 1);
    });

    await step("failed booking leaves no orphan", "files = photo rows", async () => {
      const before = (await b.list(ctx.schema)).length;
      const d = await admin.desk();
      // Fails AFTER the photo was uploaded (date check runs inside the transaction).
      const r = await admin.act("orders.book", { version: d.version, type: "gold", kind: "New", name: "TEST-Orphan", mobile: "9000000340", weight: "1", touch: "75", owner: "Customer", due: "2024-01-01T12:00", image: testPng(60).dataUrl });
      await new Promise((r) => setTimeout(r, 2000));
      const after = (await b.list(ctx.schema)).length;
      check("failed booking: upload removed again", "same file count before/after", `booking ${r.status} “${r.data.error}”, files ${before} → ${after}`, r.status === 400 && after === before);
      const files = new Set(await b.list(ctx.schema));
      const rows = (await db.query("select path from photos where path is not null")).rows.map((x) => x.path);
      const orphans = [...files].filter((f) => !rows.includes(f));
      const missing = rows.filter((p) => !files.has(p));
      check("no orphan files and no missing files", "0 / 0", `${files.size} files, ${rows.length} rows, orphans ${orphans.length}, missing ${missing.length}`, !orphans.length && !missing.length);
    });
  } finally {
    await db.end();
  }
}
