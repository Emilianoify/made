/**
 * Smoke test for src/lib/storage.ts — run with `pnpm smoke:storage`.
 *
 * The upload path is the only place in the app that turns an untrusted byte
 * stream into a file on disk, so it gets checked directly until the project
 * has a real test runner. Uses a scratch directory and cleans up after itself.
 */
import { readdir, readFile, rm, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const DIR = path.resolve(process.cwd(), "public/uploads/.smoke");
process.env.UPLOAD_DIR = DIR;

const { uploadImage, deleteImage } = await import("../src/lib/storage");

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// A 3000x2000 JPEG, the shape a phone camera produces.
const source = await sharp({
  create: {
    width: 3000,
    height: 2000,
    channels: 3,
    background: { r: 200, g: 80, b: 40 },
  },
})
  .jpeg()
  .toBuffer();

const stored = await uploadImage(source);

check("re-encoded to webp", stored.format === "webp", stored.format);
check(
  "longest edge capped at 1600",
  stored.width === 1600 && stored.height === 1067,
  `${stored.width}x${stored.height}`
);
check("public url uses /uploads prefix", stored.url === `/uploads/${stored.publicId}`, stored.url);
check(
  "publicId is a uuid.webp",
  /^[0-9a-f-]{36}\.webp$/.test(stored.publicId),
  stored.publicId
);
check(
  "smaller than the source",
  stored.bytes < source.length,
  `${stored.bytes} < ${source.length}`
);

const onDisk = await stat(path.join(DIR, stored.publicId));
check("file landed on disk", onDisk.size === stored.bytes);

const leftovers = (await readdir(DIR)).filter((f) => f.endsWith(".tmp"));
check("no .tmp leftovers", leftovers.length === 0, leftovers.join(","));

// Read into a buffer rather than passing the path: sharp keeps a file handle
// open, and Windows refuses to unlink a file that is still open.
const written = await sharp(await readFile(path.join(DIR, stored.publicId))).metadata();
check("EXIF stripped", written.exif === undefined);

// Anything that is not a decodable image must throw, whatever it claims to be.
let threw = false;
try {
  await uploadImage(Buffer.from("<?php system($_GET['c']); ?>"));
} catch {
  threw = true;
}
check("non-image rejected", threw);

// Path traversal, in every shape the client could send.
for (const evil of [
  "../../../etc/passwd",
  "..\\..\\windows\\system32\\config\\sam",
  "/etc/passwd",
  `../${stored.publicId}`,
  "abc.webp",
]) {
  const res = await deleteImage(evil);
  check(`traversal refused: ${evil}`, res.result === "not found");
}

check("real delete works", (await deleteImage(stored.publicId)).result === "ok");
check(
  "second delete is not found",
  (await deleteImage(stored.publicId)).result === "not found"
);

await rm(DIR, { recursive: true, force: true });

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
