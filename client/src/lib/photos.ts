/**
 * Design photos are made smaller on the phone before they are sent: a camera photo can be
 * 5–12 MB, and the hosting (Vercel) refuses any request over 4.5 MB. The server turns every
 * photo into a JPEG of at most 1600 px anyway, so this keeps the same quality on the job card.
 */

/** Longest side in pixels (same as the server). */
const SIDE = 1600;
/** Any photo the browser can open (JPEG, PNG, WebP; HEIC on iPhone Safari). */
export const PHOTO_ACCEPT = "image/*";
/** Most design photos per order. */
export const MAX_PHOTOS = 6;

function loadImage(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This photo could not be opened. Use a JPEG or PNG photo."));
    };
    img.src = url;
  });
}

/** The photo as a JPEG data URL, at most 1600 px on its longest side, turned upright. */
export async function shrinkPhoto(file: File): Promise<string> {
  if (file.type && !file.type.startsWith("image/")) throw new Error("Choose a photo (JPEG, PNG or WebP).");
  // Browsers apply the camera's rotation (EXIF) when drawing an <img>, so the result is upright.
  const img = await loadImage(file);
  const scale = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This photo could not be prepared. Try again.");
  ctx.fillStyle = "#ffffff"; // transparent PNGs get a white background, not black
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.88);
}
