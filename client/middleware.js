/**
 * Vercel Routing Middleware (website project, root directory "client").
 *
 * Passes the backend's paths (/login, /desk, /action/…, /photo/…) on to the backend project, so the
 * browser only ever talks to this website's own address: the login cookie stays here, and the
 * backend's "same origin" check sees this website as the origin.
 *
 *   BACKEND_URL   the backend project's address, e.g. https://ijl-backend.vercel.app
 *                 (Vercel → website project → Settings → Environment Variables)
 *
 * A page opened in the browser (GET that accepts text/html, e.g. typing /login) is NOT passed on:
 * it gets the React app. Locally the Vite dev proxy (vite.config.ts) does the same job.
 */
const API = /^\/(login|logout|desk|photo|qr|plan|estimate|action)(\/.*)?$/;

export const config = {
  matcher: [
    "/login",
    "/logout",
    "/desk",
    "/photo/:path*",
    "/qr/:path*",
    "/plan/:path*",
    "/plan",
    "/estimate/:path*",
    "/estimate",
    "/action/:path*",
  ],
};

export default async function middleware(request) {
  const url = new URL(request.url);
  if (!API.test(url.pathname)) return;
  // The Sign In page itself (and any other page) loads the app.
  if (request.method === "GET" && (request.headers.get("accept") || "").includes("text/html")) return;

  const backend = (process.env.BACKEND_URL || "").replace(/\/+$/, "");
  if (!/^https?:\/\//.test(backend))
    return Response.json(
      { error: "The website is not connected to the backend yet. Set BACKEND_URL in the Vercel project settings." },
      { status: 503 },
    );

  const headers = new Headers(request.headers);
  // fetch sets the backend's own host and length; connection headers cannot be passed on.
  for (const h of ["host", "connection", "keep-alive", "transfer-encoding", "upgrade", "content-length", "accept-encoding"])
    headers.delete(h);
  const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer();
  let reply;
  try {
    reply = await fetch(backend + url.pathname + url.search, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
    });
  } catch {
    return Response.json({ error: "Cannot reach the server. Please try again." }, { status: 502 });
  }
  // Same status, headers (incl. the Set-Cookie for the login) and body. fetch already unpacked a
  // compressed reply, so its compression and length headers no longer apply.
  const out = new Headers(reply.headers);
  for (const h of ["content-encoding", "content-length", "transfer-encoding", "connection"]) out.delete(h);
  return new Response(reply.body, { status: reply.status, statusText: reply.statusText, headers: out });
}
