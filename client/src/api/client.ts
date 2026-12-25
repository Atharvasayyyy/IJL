/**
 * Adapter for the old backend. Replace these functions when the new backend is ready.
 *
 * Low-level fetch wrapper. Pages and components must never call fetch directly:
 * use the functions in src/api/index.ts (through the hooks in src/hooks/).
 *
 * The old server requires, for every POST:
 *   - Content-Type: application/json (exactly)
 *   - X-Workshop: 1
 *   - Origin equal to its own address (the Vite proxy rewrites it)
 * Login uses an HttpOnly "sid" cookie, so every call uses credentials: "include".
 */
import type { Role, WriteResult } from "./types";

/** Error with the server's own message (e.g. "Check login details"). */
export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/* ---------------- Demo role switching (X-Preview-Role) ---------------- */

const PREVIEW_KEY = "previewRole";

/** Role to preview in demo mode, or null for the real role. */
export function getPreviewRole(): Role | null {
  return (sessionStorage.getItem(PREVIEW_KEY) as Role | null) || null;
}

export function setPreviewRole(role: Role | null) {
  if (role && role !== "Admin") sessionStorage.setItem(PREVIEW_KEY, role);
  else sessionStorage.removeItem(PREVIEW_KEY);
}

/* ---------------- 401 handling ---------------- */

let onUnauthorized: () => void = () => {
  if (window.location.pathname !== "/login") window.location.assign("/login");
};

/** The app registers a router-aware handler (no full page reload). */
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

/* ---------------- Core request ---------------- */

const OFFLINE =
  "Cannot reach the server. Is the backend running? (cd backend && npm run dev, port 4178)";

export async function request<T>(path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const preview = getPreviewRole();
  if (preview) headers["X-Preview-Role"] = preview;

  let res: Response;
  try {
    res = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      credentials: "include",
      headers:
        body === undefined
          ? headers
          : {
              ...headers,
              "Content-Type": "application/json",
              "X-Workshop": "1",
            },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(OFFLINE, 0);
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // Not JSON: usually the dev proxy failing because the backend is down.
    if (!res.ok) throw new ApiError(res.status >= 500 ? OFFLINE : res.statusText, res.status);
  }

  if (!res.ok) {
    const message =
      (data as { error?: string } | null)?.error || "Something went wrong. Please retry.";
    // A wrong password on /login is also a 401; that must show an error, not redirect.
    if (res.status === 401 && path !== "/login") onUnauthorized();
    throw new ApiError(message, res.status);
  }
  return data as T;
}

/**
 * Write action: POST /action/<action> with an idempotency key.
 *
 * Pass the same `requestId` when the user retries the same form: if the first
 * attempt actually succeeded (e.g. the network dropped the reply), the old
 * server returns the original result instead of saving twice.
 */
export function write(
  action: string,
  body: object,
  requestId: string = crypto.randomUUID(),
): Promise<WriteResult> {
  return request<WriteResult>("/action/" + action, { ...body, request: requestId });
}
