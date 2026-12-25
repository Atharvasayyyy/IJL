/**
 * Adapter for the old backend. Replace these functions when the new backend is ready.
 *
 * Every call the app makes to the server is listed here. When the new backend
 * arrives, change the bodies of these functions (and src/api/types.ts if the
 * shapes change). Pages and hooks should not need to change.
 */
import { request, write } from "./client";
import type {
  BookOrderInput,
  Desk,
  Estimate,
  EstimateInput,
  LoginInput,
  MoveOrderInput,
  Plan,
  SaveDirectoryInput,
  SaveUserInput,
  Settings,
  WriteResult,
} from "./types";

export { ApiError, getPreviewRole, setPreviewRole, setUnauthorizedHandler } from "./client";
export type * from "./types";
export { ROLES, METALS } from "./types";

/* ---------------- Auth ---------------- */

// TODO: new backend — forgot password / change own password (old backend has neither).
/** POST /login → sets the "sid" cookie. Not available in demo mode (demo is always signed in). */
export function login({ mobile, pass }: LoginInput) {
  return request<{ ok: true }>("/login", { mobile, pass });
}

/** POST /logout → clears the session cookie. */
export function logout() {
  return request<{ ok: true }>("/logout", {});
}

/* ---------------- Reads ---------------- */

/** GET /desk → everything the signed-in role may see (orders, settings, people, users, audit). */
export function getDesk() {
  return request<Desk>("/desk");
}

/** POST /plan → the route and automatic promise date for an order type, starting now. */
export function getPlan(type: string) {
  return request<Plan>("/plan", { type });
}

/** POST /estimate → forecast for a potential booking (Admin, Counter). */
export function getEstimate(input: EstimateInput) {
  return request<Estimate>("/estimate", input);
}

// TODO: new backend — photos are uploaded as base64 inside the JSON body (bookOrder.image);
// a real file upload endpoint and thumbnails would be lighter.
/** URL of an order's design photo (JPEG). */
export function photoUrl(id: string) {
  return "/photo/" + encodeURIComponent(id);
}

/** URL of an order's QR code (PNG). The QR encodes "JW:<no>". */
export function qrUrl(no: string) {
  return "/qr/" + encodeURIComponent(no);
}

/* ---------------- Writes ----------------
 * Each takes an optional requestId. Reuse it when retrying the same form
 * (see useWrite in src/hooks/useWrite.ts, which does this for you).
 */

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 6 * 1024 * 1024; // server body limit is 8.5 MB after base64 (+33%)

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the photo"));
    reader.readAsDataURL(file);
  });
}

/** Book a new or repeat order. Returns { id: orderNo }. */
export async function bookOrder(input: BookOrderInput, requestId?: string): Promise<WriteResult> {
  const { photo, ...rest } = input;
  let image: string | undefined;
  if (photo) {
    if (!PHOTO_TYPES.includes(photo.type)) throw new Error("Use a JPEG, PNG or WebP photo");
    if (photo.size > MAX_PHOTO_BYTES) throw new Error("Photo is too large (max 6 MB)");
    // TODO: new backend — real file upload instead of base64 inside JSON.
    image = await fileToDataUrl(photo);
  }
  return write("orders.book", { ...rest, ...(image ? { image } : {}) }, requestId);
}

/** Issue / receive / hold / resume / deliver / rework / assign / promise / note. Returns { id: orderNo }. */
export function moveOrder(input: MoveOrderInput, requestId?: string): Promise<WriteResult> {
  return write("orders.move", input, requestId);
}

/** Replace all settings (Admin). `version` must be the one from /desk. */
export function saveSettings(
  { settings, version }: { settings: Settings; version: number },
  requestId?: string,
) {
  return write("settings.save", { settings, version }, requestId);
}

/** Create or edit a customer, karigar or item (Admin). Returns { id }. */
export function saveDirectory(input: SaveDirectoryInput, requestId?: string) {
  return write("directory.save", input, requestId);
}

/** Create or edit a staff login (Admin). Returns { id }. */
export function saveUser(input: SaveUserInput, requestId?: string) {
  return write("users.save", input, requestId);
}
