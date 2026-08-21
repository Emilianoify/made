export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

// ─── Storage layout ──────────────────────────────────────

/**
 * Public URL prefix for stored images. In production nginx serves this prefix
 * straight off the volume; in development the files live under `public/` and
 * Next serves them. The URL is identical either way, so nothing in the app
 * needs to know which one is running.
 */
export const UPLOAD_URL_PREFIX = "/uploads";

/**
 * Directory holding uploaded images, overridable with `UPLOAD_DIR`.
 *
 * Production MUST set this to a path outside the project (a mounted volume).
 * `public/` is copied into the build output, so anything written there at
 * runtime disappears on the next deploy.
 */
export const DEFAULT_UPLOAD_DIR = "public/uploads";

// ─── Normalisation ───────────────────────────────────────

/**
 * Every upload is re-encoded to WebP at this longest-edge cap. Phone cameras
 * produce 4000px/4MB files; a product card never renders larger than this.
 */
export const IMAGE_MAX_DIMENSION = 1600;

export const IMAGE_WEBP_QUALITY = 82;

export const STORED_IMAGE_EXTENSION = "webp";

/**
 * Storage keys are server-generated UUIDs — never a client-supplied filename.
 * Delete requests are matched against this before the key is joined onto a
 * path, so `../` and absolute paths cannot escape the upload directory.
 */
export const STORAGE_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;
