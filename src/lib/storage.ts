import { randomUUID } from "node:crypto";
import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import {
  DEFAULT_UPLOAD_DIR,
  IMAGE_MAX_DIMENSION,
  IMAGE_WEBP_QUALITY,
  STORAGE_KEY_PATTERN,
  STORED_IMAGE_EXTENSION,
  UPLOAD_URL_PREFIX,
} from "@/constants/upload";
import type { DeleteImageResult, StoredImage } from "@/types/storage";

/**
 * Local filesystem image storage.
 *
 * Files are written to a directory that nginx serves directly in production
 * (`location /uploads/`), so Node never streams image bytes on the read path.
 * The directory must live outside `public/` in production — see
 * `DEFAULT_UPLOAD_DIR`.
 */
export function getUploadDir(): string {
  const configured = process.env.UPLOAD_DIR;

  return configured
    ? path.resolve(configured)
    : path.resolve(process.cwd(), DEFAULT_UPLOAD_DIR);
}

/**
 * Resolves a public id to an absolute path, refusing anything that is not a
 * server-generated key. The pattern alone already excludes separators and
 * `..`; the containment check is defence in depth against a future edit that
 * loosens the pattern.
 */
function resolveKeyPath(publicId: string): string | null {
  if (!STORAGE_KEY_PATTERN.test(publicId)) return null;

  const dir = getUploadDir();
  const resolved = path.resolve(dir, publicId);

  if (path.dirname(resolved) !== dir) return null;

  return resolved;
}

// ─── Upload ──────────────────────────────────────────────

/**
 * Normalises and stores an image, returning its public URL and public id.
 *
 * The re-encode is not just a size optimisation — it is the real content
 * check. A declared MIME type is client-controlled, but a file sharp cannot
 * decode is not an image, and re-encoding strips EXIF (phone photos carry GPS
 * coordinates) along with any payload smuggled in a polyglot file.
 *
 * Throws if the buffer is not a decodable image; the caller maps that to 400.
 */
export async function uploadImage(input: Buffer): Promise<StoredImage> {
  const output = await sharp(input)
    // Applies the EXIF orientation flag before it is stripped, so portrait
    // phone photos are not stored sideways.
    .rotate()
    .resize({
      width: IMAGE_MAX_DIMENSION,
      height: IMAGE_MAX_DIMENSION,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: IMAGE_WEBP_QUALITY })
    .toBuffer({ resolveWithObject: true });

  const dir = getUploadDir();
  await mkdir(dir, { recursive: true });

  const publicId = `${randomUUID()}.${STORED_IMAGE_EXTENSION}`;
  const destination = path.join(dir, publicId);

  // Write to a temporary name and rename into place. rename(2) is atomic
  // within a filesystem, so nginx can never serve a half-written file.
  const temporary = `${destination}.tmp`;
  await writeFile(temporary, output.data);
  await rename(temporary, destination);

  return {
    publicId,
    url: `${UPLOAD_URL_PREFIX}/${publicId}`,
    width: output.info.width,
    height: output.info.height,
    format: output.info.format,
    bytes: output.info.size,
  };
}

// ─── Delete ──────────────────────────────────────────────

export async function deleteImage(
  publicId: string
): Promise<DeleteImageResult> {
  const target = resolveKeyPath(publicId);
  if (!target) return { result: "not found" };

  try {
    await unlink(target);
    return { result: "ok" };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { result: "not found" };
    }
    throw error;
  }
}
