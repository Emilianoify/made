// ─── Storage Types ───────────────────────────────────────

/**
 * Result of storing an image on the local filesystem.
 *
 * `publicId` is the opaque filename under the upload directory. It is the only
 * value the client is ever allowed to send back (to delete an image), and it
 * is validated against `STORAGE_KEY_PATTERN` before it ever touches a path.
 */
export interface StoredImage {
  publicId: string;
  url: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
}

export interface DeleteImageResult {
  result: "ok" | "not found";
}
