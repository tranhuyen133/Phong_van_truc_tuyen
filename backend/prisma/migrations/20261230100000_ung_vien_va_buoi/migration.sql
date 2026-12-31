-- CreateEnum
CREATE TYPE "InterviewRole" AS ENUM ('HOST', 'INTERVIEWER', 'OBSERVER');

-- CreateEnum
CREATE TYPE "InterviewInviteState" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- CreateTable
CREATE TABLE "candidates" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "position" VARCHAR(120) NOT NULL,
    "years_experience" INTEGER,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "note" VARCHAR(1000),
    "search_text" VARCHAR(400) NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interviews" (
    "id" UUID NOT NULL,
    "candidate_id" UUID NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "position" VARCHAR(120) NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "duration_min" INTEGER NOT NULL,
    "meeting_url" VARCHAR(500) NOT NULL,
    "note" VARCHAR(1000),
    "scorecard_name" VARCHAR(80) NOT NULL,
    "criteria" JSONB NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interview_participants" (
    "interview_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "InterviewRole" NOT NULL,

    CONSTRAINT "interview_participants_pkey" PRIMARY KEY ("interview_id","user_id")
);

-- CreateTable
CREATE TABLE "interview_questions" (
    "interview_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "question_id" UUID NOT NULL,

    CONSTRAINT "interview_questions_pkey" PRIMARY KEY ("interview_id","position")
);

-- CreateTable
CREATE TABLE "interview_invites" (
    "interview_id" UUID NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "state" "InterviewInviteState" NOT NULL DEFAULT 'PENDING',
    "sent_at" TIMESTAMP(3),
    "responded_at" TIMESTAMP(3),

    CONSTRAINT "interview_invites_pkey" PRIMARY KEY ("interview_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "candidates_email_key" ON "candidates"("email");

-- CreateIndex
CREATE INDEX "candidates_created_at_idx" ON "candidates"("created_at");

-- CreateIndex
CREATE INDEX "interviews_candidate_id_starts_at_idx" ON "interviews"("candidate_id", "starts_at");

-- CreateIndex
CREATE INDEX "interviews_starts_at_idx" ON "interviews"("starts_at");

-- CreateIndex
CREATE INDEX "interview_participants_user_id_idx" ON "interview_participants"("user_id");

-- CreateIndex
CREATE INDEX "interview_questions_question_id_idx" ON "interview_questions"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "interview_questions_interview_id_question_id_key" ON "interview_questions"("interview_id", "question_id");

-- CreateIndex
CREATE UNIQUE INDEX "interview_invites_token_hash_key" ON "interview_invites"("token_hash");

-- AddForeignKey
ALTER TABLE "candidates" ADD CONSTRAINT "candidates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_participants" ADD CONSTRAINT "interview_participants_interview_id_fkey" FOREIGN KEY ("interview_id") REFERENCES "interviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_participants" ADD CONSTRAINT "interview_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_questions" ADD CONSTRAINT "interview_questions_interview_id_fkey" FOREIGN KEY ("interview_id") REFERENCES "interviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_questions" ADD CONSTRAINT "interview_questions_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_invites" ADD CONSTRAINT "interview_invites_interview_id_fkey" FOREIGN KEY ("interview_id") REFERENCES "interviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

