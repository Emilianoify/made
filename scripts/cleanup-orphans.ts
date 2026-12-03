import "dotenv/config";
import { readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getUploadDir } from "../src/lib/storage";
import { STORAGE_KEY_PATTERN } from "../src/constants/upload";

/**
 * Deletes stored images that no product references.
 *
 * The application deletes images as records change, but no client-side logic
 * survives a closed tab, a crashed browser or a request that never came back —
 * an upload that never reached a save leaks a file. This is the backstop for
 * those, meant to run from cron on the VPS.
 *
 *   pnpm cleanup:orphans              # report only, deletes nothing
 *   pnpm cleanup:orphans -- --apply   # actually delete
 *   pnpm cleanup:orphans -- --apply --grace-hours 2
 *
 * Files newer than the grace period are always left alone: an admin may have a
 * dialog open right now with an image uploaded and not yet saved, and that file
 * is legitimately unreferenced until they press Guardar.
 */

const DEFAULT_GRACE_HOURS = 24;

function parseArgs(argv: string[]) {
  const apply = argv.includes("--apply");

  const graceFlag = argv.indexOf("--grace-hours");
  const graceRaw = graceFlag === -1 ? null : argv[graceFlag + 1];
  const graceHours = graceRaw === null ? DEFAULT_GRACE_HOURS : Number(graceRaw);

  if (!Number.isFinite(graceHours) || graceHours < 0) {
    throw new Error(`--grace-hours expects a non-negative number, got "${graceRaw}"`);
  }

  return { apply, graceHours };
}

async function main(): Promise<void> {
  const { apply, graceHours } = parseArgs(process.argv.slice(2));
  const dir = getUploadDir();
  const cutoff = Date.now() - graceHours * 60 * 60 * 1000;

  const prisma = new PrismaClient({
    adapter: new PrismaPg(process.env.DATABASE_URL!),
  });

  try {
    const products = await prisma.product.findMany({
      select: { id: true, name: true, imagePublicId: true },
    });

    const referenced = new Map<string, string>();
    for (const product of products) {
      if (product.imagePublicId) {
        referenced.set(product.imagePublicId, product.name);
      }
    }

    // The logo and favicon from Configuración → Apariencia live in the same
    // upload directory; without this they would be swept as orphans.
    const settings = await prisma.siteSettings.findMany({
      select: { logoPublicId: true, faviconPublicId: true },
    });
    for (const row of settings) {
      if (row.logoPublicId) referenced.set(row.logoPublicId, "Logo (Apariencia)");
      if (row.faviconPublicId) referenced.set(row.faviconPublicId, "Favicon (Apariencia)");
    }

    let entries: string[];
    try {
      entries = await readdir(dir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        console.log(`Upload directory does not exist yet: ${dir}`);
        return;
      }
      throw error;
    }

    // Only ever consider files this application generated. Anything else in the
    // directory was put there by a human and is not ours to delete.
    const owned = entries.filter((name) => STORAGE_KEY_PATTERN.test(name));
    const foreign = entries.length - owned.length;

    const orphans: { name: string; ageHours: number; bytes: number }[] = [];
    const tooRecent: string[] = [];

    for (const name of owned) {
      if (referenced.has(name)) continue;

      const info = await stat(path.join(dir, name));

      if (info.mtimeMs > cutoff) {
        tooRecent.push(name);
        continue;
      }

      orphans.push({
        name,
        ageHours: (Date.now() - info.mtimeMs) / 3_600_000,
        bytes: info.size,
      });
    }

    // The other direction: a record pointing at a file that is gone. Never
    // repaired automatically — it needs a human to re-upload the right picture.
    const broken = [...referenced.entries()].filter(
      ([key]) => !owned.includes(key)
    );

    console.log(`Upload directory : ${dir}`);
    console.log(`Files owned      : ${owned.length}${foreign > 0 ? ` (+${foreign} not ours, ignored)` : ""}`);
    console.log(`Referenced       : ${referenced.size}`);
    console.log(`Within grace     : ${tooRecent.length} (younger than ${graceHours}h, skipped)`);
    console.log(`Orphans          : ${orphans.length}`);

    if (broken.length > 0) {
      console.log(`\nProducts pointing at a MISSING file (${broken.length}) — re-upload needed:`);
      for (const [key, name] of broken) console.log(`  ${name} -> ${key}`);
    }

    if (orphans.length === 0) {
      console.log("\nNothing to delete.");
      return;
    }

    const totalBytes = orphans.reduce((sum, o) => sum + o.bytes, 0);
    console.log(`\nOrphaned files (${(totalBytes / 1024).toFixed(1)} KB total):`);
    for (const o of orphans) {
      console.log(`  ${o.name}  ${(o.bytes / 1024).toFixed(1)} KB  ${o.ageHours.toFixed(1)}h old`);
    }

    if (!apply) {
      console.log("\nDry run — nothing deleted. Re-run with --apply to remove them.");
      return;
    }

    let deleted = 0;
    for (const o of orphans) {
      try {
        await unlink(path.join(dir, o.name));
        deleted++;
      } catch (error) {
        console.error(`  failed to delete ${o.name}:`, (error as Error).message);
      }
    }

    console.log(`\nDeleted ${deleted} of ${orphans.length} orphaned file(s).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    "Cleanup failed:",
    error instanceof Error ? error.message : String(error)
  );
  process.exit(1);
});
