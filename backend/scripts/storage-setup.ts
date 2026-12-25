/**
 * npm run storage:setup
 * Creates the Supabase Storage bucket SUPABASE_STORAGE_BUCKET if it is missing, as PRIVATE
 * (public: false), max 5 MB per file, JPEG only. If it exists, the same settings are applied again.
 */
import { createClient } from "@supabase/supabase-js";
import { exitWithProblems, readSupabaseSettings, type Problem } from "../src/app/env.ts";

const problems: Problem[] = [];
const s = readSupabaseSettings(problems);
if (problems.length) exitWithProblems(problems);

const settings = { public: false, fileSizeLimit: 5 * 1024 * 1024, allowedMimeTypes: ["image/jpeg"] };
const client = createClient(s.url, s.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const existing = await client.storage.getBucket(s.bucket);
if (existing.data) {
  const { error } = await client.storage.updateBucket(s.bucket, settings);
  if (error) fail(error.message);
  console.log(`OK  bucket "${s.bucket}" exists; set to private, 5 MB, image/jpeg.`);
} else {
  const { error } = await client.storage.createBucket(s.bucket, settings);
  if (error) fail(error.message);
  console.log(`OK  bucket "${s.bucket}" created: private, 5 MB, image/jpeg.`);
}

function fail(message: string): never {
  console.error(`FAIL bucket "${s.bucket}": ${message}`);
  if (/invalid|jwt|signature|unauthori[sz]ed|403|401/i.test(message))
    console.error("Check SUPABASE_SERVICE_ROLE_KEY (Project Settings → API Keys → service_role / secret key) and SUPABASE_URL.");
  process.exit(1);
}
