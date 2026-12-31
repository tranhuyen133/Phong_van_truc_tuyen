-- Vòng code (spec vong-code). Sinh bằng prisma migrate diff, thêm bước cập nhật dữ liệu cuối file.
-- CreateEnum
CREATE TYPE "PracticeMode" AS ENUM ('VERBAL', 'CODE');

-- CreateEnum
CREATE TYPE "CriterionScope" AS ENUM ('ALL', 'VERBAL', 'VOICE', 'CODE');

-- CreateEnum
CREATE TYPE "CodeRunKind" AS ENUM ('RUN', 'SUBMIT');

-- AlterTable
ALTER TABLE "questions" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "levels" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "track_slugs" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "test_cases" ADD COLUMN     "sort_order" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "rubric_criteria" ADD COLUMN     "applies_to" "CriterionScope" NOT NULL DEFAULT 'ALL';

-- AlterTable
ALTER TABLE "practice_sessions" ADD COLUMN     "code_language" VARCHAR(20),
ADD COLUMN     "mode" "PracticeMode" NOT NULL DEFAULT 'VERBAL',
ADD COLUMN     "question_id" UUID;

-- CreateTable
CREATE TABLE "code_runs" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "kind" "CodeRunKind" NOT NULL,
    "language" VARCHAR(20) NOT NULL,
    "code" TEXT NOT NULL,
    "passed" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "results" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "code_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "code_runs_session_id_created_at_idx" ON "code_runs"("session_id", "created_at");

-- AddForeignKey
ALTER TABLE "code_runs" ADD CONSTRAINT "code_runs_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Tiêu chí đang có là của buổi hỏi đáp; tiêu chí vòng code thêm bằng seed (applies_to = CODE).
UPDATE "rubric_criteria" SET "applies_to" = 'VERBAL';
