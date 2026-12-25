/**
 * Turn an uploaded design photo (data URL) into a safe JPEG, max 1600 px.
 * Checks the real file signature, not just the name, so a fake "photo" is refused.
 */
import sharp from "sharp";

export async function processPhoto(raw: unknown) {
  if (typeof raw !== "string" || !/^data:image\/(?:png|jpeg|webp);base64,/.test(raw))
    throw Error("Use a JPEG, PNG or WebP photo");
  const data = Buffer.from(raw.slice(raw.indexOf(",") + 1), "base64");
  const isJpeg = data[0] === 255 && data[1] === 216;
  const isPng = data.toString("hex", 0, 8) === "89504e470d0a1a0a";
  const isWebp = data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
  if (!isJpeg && !isPng && !isWebp) throw Error("Invalid photo");
  try {
    return await sharp(data, { limitInputPixels: 50000000 })
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 86 })
      .toBuffer();
  } catch {
    throw Error("Unable to read this photo");
  }
}
