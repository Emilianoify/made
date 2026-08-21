-- AlterTable
ALTER TABLE "admin_users" DROP COLUMN "refreshToken",
ADD COLUMN     "tokenVersion" INTEGER NOT NULL DEFAULT 0;
