-- AlterEnum
ALTER TYPE "AiPurpose" ADD VALUE 'CV_REWRITE';

-- AlterTable
ALTER TABLE "resume_ai_daily_usage" ADD COLUMN     "rewrite_count" INTEGER NOT NULL DEFAULT 0;

