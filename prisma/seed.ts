import "dotenv/config";
import argon2 from "argon2";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  ARGON2_MEMORY_COST,
  ARGON2_TIME_COST,
  ARGON2_PARALLELISM,
} from "../src/constants/auth";
import { uploadImage } from "../src/lib/storage";
import { DEMO_MENU, renderPlaceholder } from "./demo-menu";

const MIN_PASSWORD_LENGTH = 12;

/**
 * Checkout requires a payment method — the order schema rejects an empty one —
 * and nothing in the app creates the first row, so a fresh database cannot take
 * a single order. Cash is the one method no counter refuses, so it is seeded
 * unconditionally to unblock ordering. Everything else is the client's call in
 * the admin panel.
 */
const FALLBACK_PAYMENT_METHOD = "Efectivo";

/** Extra methods seeded only alongside demo data. */
const DEMO_PAYMENT_METHODS = ["Transferencia", "Mercado Pago"];

// `BusinessHours.dayOfWeek` is unique and the admin panel only ever edits
// existing rows — nothing in the app creates them. Without these seven rows
// the hours screen renders an empty table and a save would fail on a missing
// record. Seeded closed on purpose: an unconfigured store must not accept
// orders nobody is there to cook.
const DEFAULT_BUSINESS_HOURS = Array.from({ length: 7 }, (_, dayOfWeek) => ({
  dayOfWeek,
  isOpen: false,
}));

const DEFAULT_RANGE = { openTime: "09:00", closeTime: "23:00" };

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(
      `Missing required environment variable: ${name}. ` +
        `Define ADMIN_USER and ADMIN_PASSWORD in your .env before seeding.`
    );
  }
  return value.trim();
}

/**
 * Ensures ordering is possible at all. Only acts on a database with no payment
 * methods whatsoever, so a client who has configured their own — or who
 * deliberately deactivated one — is never overridden by a re-seed.
 */
async function seedPaymentMethods(
  prisma: PrismaClient,
  includeDemo: boolean
): Promise<void> {
  const existing = await prisma.paymentMethod.count();

  if (existing > 0) {
    console.log(
      `Payment methods: ${existing} already configured, left untouched.`
    );
    return;
  }

  const names = includeDemo
    ? [FALLBACK_PAYMENT_METHOD, ...DEMO_PAYMENT_METHODS]
    : [FALLBACK_PAYMENT_METHOD];

  await prisma.paymentMethod.createMany({ data: names.map((name) => ({ name })) });

  console.log(`Payment methods: created ${names.join(", ")}.`);
}

/**
 * Seeds the demo menu, images included.
 *
 * Idempotent per category: a category is upserted by its unique slug, and its
 * products are only created when that category currently has none. Re-seeding
 * therefore never duplicates a menu, and never resurrects a single product the
 * client deleted on purpose.
 */
async function seedDemoMenu(prisma: PrismaClient): Promise<void> {
  let createdProducts = 0;
  let skippedCategories = 0;

  for (const category of DEMO_MENU) {
    const record = await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: {
        name: category.name,
        slug: category.slug,
        order: category.order,
      },
    });

    const productCount = await prisma.product.count({
      where: { categoryId: record.id },
    });

    if (productCount > 0) {
      skippedCategories++;
      continue;
    }

    for (const [index, product] of category.products.entries()) {
      // Goes through the application's own upload path, so the seed exercises
      // exactly what an admin upload does — and fails loudly here rather than
      // in the browser if storage is misconfigured.
      const placeholder = await renderPlaceholder(product.name, category.accent);
      const image = await uploadImage(placeholder);

      await prisma.product.create({
        data: {
          categoryId: record.id,
          name: product.name,
          description: product.description,
          price: product.price,
          discount: product.discount ?? null,
          imageUrl: image.url,
          imagePublicId: image.publicId,
          order: index,
        },
      });

      createdProducts++;
    }
  }

  console.log(
    `Demo menu: created ${createdProducts} product(s) across ` +
      `${DEMO_MENU.length - skippedCategories} categor(y/ies)` +
      (skippedCategories > 0
        ? `, skipped ${skippedCategories} that already had products.`
        : ".")
  );
}

async function main(): Promise<void> {
  const email = requireEnv("ADMIN_USER");
  const password = requireEnv("ADMIN_PASSWORD");

  // Opt-in, and never inferred from NODE_ENV: a seed that guesses would sooner
  // or later invent products in the client's live menu.
  const seedDemo = process.env.SEED_DEMO_DATA === "true";

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters long.`
    );
  }

  const adapter = new PrismaPg(requireEnv("DATABASE_URL"));
  const prisma = new PrismaClient({ adapter });

  try {
    // Hashed with the same argon2id parameters the application uses, so a
    // seeded account is indistinguishable from one created through the app.
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: ARGON2_MEMORY_COST,
      timeCost: ARGON2_TIME_COST,
      parallelism: ARGON2_PARALLELISM,
    });

    const existing = await prisma.adminUser.findUnique({ where: { email } });

    if (existing) {
      // Re-seeding rotates the credential: the environment is the source of
      // truth. Bumping tokenVersion invalidates every outstanding session.
      await prisma.adminUser.update({
        where: { email },
        data: {
          passwordHash,
          role: "ADMIN",
          tokenVersion: { increment: 1 },
        },
      });
      console.log(
        `Admin "${email}" already existed — password re-hashed from ADMIN_PASSWORD ` +
          `and tokenVersion bumped, which signs out any active session.`
      );
    } else {
      await prisma.adminUser.create({
        data: { email, passwordHash, role: "ADMIN" },
      });
      console.log(`Admin "${email}" created.`);
    }

    // skipDuplicates keeps re-seeding non-destructive: hours the client has
    // already configured are left exactly as they are.
    const { count } = await prisma.businessHours.createMany({
      data: DEFAULT_BUSINESS_HOURS,
      skipDuplicates: true,
    });

    console.log(
      count > 0
        ? `Business hours: created ${count} missing day(s), all closed by default.`
        : "Business hours: all 7 days already present, left untouched."
    );

    // A day with no window at all renders as an empty row the operator cannot
    // edit into anything, so every day gets one to start from. Matched on
    // "has no ranges" rather than on the createMany count: a day the client
    // has already configured has ranges and is left exactly as it is, which
    // keeps re-seeding non-destructive here too.
    const daysWithoutRanges = await prisma.businessHours.findMany({
      where: { ranges: { none: {} } },
      select: { dayOfWeek: true },
    });

    if (daysWithoutRanges.length > 0) {
      await prisma.businessHoursRange.createMany({
        data: daysWithoutRanges.map((day) => ({
          dayOfWeek: day.dayOfWeek,
          ...DEFAULT_RANGE,
        })),
      });
    }

    console.log(
      daysWithoutRanges.length > 0
        ? `Business hours: added a default ${DEFAULT_RANGE.openTime}-${DEFAULT_RANGE.closeTime} window to ${daysWithoutRanges.length} day(s).`
        : "Business hours: every day already has at least one window."
    );

    await seedPaymentMethods(prisma, seedDemo);

    if (seedDemo) {
      await seedDemoMenu(prisma);
    } else {
      console.log(
        "Demo menu: skipped. Set SEED_DEMO_DATA=true to populate a development menu."
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  // Never echo the password back, not even on failure.
  console.error(
    "Seed failed:",
    error instanceof Error ? error.message : String(error)
  );
  process.exit(1);
});
