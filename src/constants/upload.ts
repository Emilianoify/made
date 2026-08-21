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

const UUID_FRAGMENT =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/**
 * Storage keys are server-generated UUIDs — never a client-supplied filename.
 * Delete requests are matched against this before the key is joined onto a
 * path, so `../` and absolute paths cannot escape the upload directory.
 */
export const STORAGE_KEY_PATTERN = new RegExp(
  `^${UUID_FRAGMENT}\\.${STORED_IMAGE_EXTENSION}$`
);

/**
 * The public URL shape `uploadImage()` returns, used to validate the imageUrl a
 * product carries.
 *
 * Deliberately stricter than a generic URL check: product images are always
 * served from this origin under a server-generated name, so accepting anything
 * else would let an admin point a product at an arbitrary external host — and
 * `img-src` in the CSP would then block it anyway.
 */
export const STORED_IMAGE_URL_PATTERN = new RegExp(
  `^${UPLOAD_URL_PREFIX}/${UUID_FRAGMENT}\\.${STORED_IMAGE_EXTENSION}$`
);
