// Vercel function: every request is sent here (see vercel.json) and handled by the backend.
// dist/fn/handler.mjs is built from src/vercel.ts by `npm run build`.
// If the backend cannot start (e.g. a missing setting), the reply says why instead of a bare
// "FUNCTION_INVOCATION_FAILED". The message names settings only, never their values.
export default async function handler(req, res) {
  let backend;
  try {
    backend = (await import("../dist/fn/handler.mjs")).default;
  } catch (e) {
    console.error("Backend could not start:", e);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ error: "Backend could not start: " + (e instanceof Error ? e.message : String(e)) }));
  }
  return backend(req, res);
}
