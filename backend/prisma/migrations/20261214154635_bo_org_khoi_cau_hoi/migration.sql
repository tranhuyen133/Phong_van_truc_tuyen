-- DropForeignKey
ALTER TABLE "questions" DROP CONSTRAINT "questions_org_id_fkey";

-- DropIndex
DROP INDEX "questions_org_id_idx";

-- AlterTable
ALTER TABLE "questions" DROP COLUMN "org_id";

