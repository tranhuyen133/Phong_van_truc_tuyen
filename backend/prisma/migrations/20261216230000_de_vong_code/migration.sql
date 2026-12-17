-- AlterTable
ALTER TABLE "questions" ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "verified_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "question_references" (
    "question_id" UUID NOT NULL,
    "language" VARCHAR(20) NOT NULL,
    "code" TEXT NOT NULL,

    CONSTRAINT "question_references_pkey" PRIMARY KEY ("question_id","language")
);

-- AddForeignKey
ALTER TABLE "question_references" ADD CONSTRAINT "question_references_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

