import "dotenv/config";
import argon2 from "argon2";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  ARGON2_MEMORY_COST,
  ARGON2_TIME_COST,
  ARGON2_PARALLELISM,
} from "../src/constants/auth";

const MIN_PASSWORD_LENGTH = 12;

// `BusinessHours.dayOfWeek` is unique and the admin panel only ever edits
// existing rows — nothing in the app creates them. Without these seven rows
// the hours screen renders an empty table and a save would fail on a missing
// record. Seeded closed on purpose: an unconfigured store must not accept
// orders nobody is there to cook.
const DEFAULT_BUSINESS_HOURS = Array.from({ length: 7 }, (_, dayOfWeek) => ({
  dayOfWeek,
  openTime: "09:00",
  closeTime: "23:00",
  isOpen: false,
}));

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

async function main(): Promise<void> {
  const email = requireEnv("ADMIN_USER");
  const password = requireEnv("ADMIN_PASSWORD");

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
