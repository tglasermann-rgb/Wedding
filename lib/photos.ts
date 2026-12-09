/** Guest photo album rules shared by the upload API, the uploader and tests. Pure. */

export const PHOTO_BUCKET = "event-photos";
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
export const MAX_FILES_PER_REQUEST = 10;
export const MAX_PHOTOS_PER_EVENT = 3000;

const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

/** File extension for an allowed image type, else null. Falls back to the file name (iOS sometimes sends no type for HEIC). */
export function photoExt(type: string, name = ""): string | null {
  if (TYPES[type]) return TYPES[type];
  if (!type || type === "application/octet-stream") {
    const m = /\.(jpe?g|png|webp|heic|heif)$/i.exec(name);
    if (m) return m[1].toLowerCase().replace("jpeg", "jpg");
  }
  return null;
}

export const contentTypeFor = (ext: string) => (ext === "jpg" ? "image/jpeg" : `image/${ext}`);

/** A storage path we issued for this event: "<eventId>/<uuid>.<ext>". */
export function isEventPhotoPath(eventId: string, path: string) {
  return new RegExp(`^${eventId}/[0-9a-f-]{36}\\.(jpg|png|webp|heic|heif)$`).test(path);
}

export const cleanName = (s: unknown) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, 60) : "");
