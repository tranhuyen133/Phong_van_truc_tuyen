-- CreateEnum
CREATE TYPE "PracticeStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "PracticeLanguage" AS ENUM ('vi', 'en');

-- CreateEnum
CREATE TYPE "TurnSpeaker" AS ENUM ('AI', 'USER');

-- CreateEnum
CREATE TYPE "TurnKind" AS ENUM ('QUESTION', 'FOLLOW_UP', 'ANSWER', 'CLOSING');

-- CreateEnum
CREATE TYPE "AiPurpose" AS ENUM ('TURN', 'FEEDBACK');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "data_consent_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "interview_tracks" (
    "id" UUID NOT NULL,
    "industry" VARCHAR(40) NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "name_vi" VARCHAR(120) NOT NULL,
    "name_en" VARCHAR(120) NOT NULL,
    "levels" TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "interview_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rubric_criteria" (
    "id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "key" VARCHAR(60) NOT NULL,
    "name_vi" VARCHAR(120) NOT NULL,
    "name_en" VARCHAR(120) NOT NULL,
    "description" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "rubric_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "practice_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "level" VARCHAR(20) NOT NULL,
    "language" "PracticeLanguage" NOT NULL,
    "main_question_count" INTEGER NOT NULL,
    "jd_text" TEXT,
    "status" "PracticeStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),

    CONSTRAINT "practice_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "practice_turns" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "seq" INTEGER NOT NULL,
    "speaker" "TurnSpeaker" NOT NULL,
    "kind" "TurnKind" NOT NULL,
    "question_index" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "practice_turns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "practice_feedback" (
    "session_id" UUID NOT NULL,
    "ratings" JSONB NOT NULL,
    "strengths" TEXT[],
    "improvements" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "practice_feedback_pkey" PRIMARY KEY ("session_id")
);

-- CreateTable
CREATE TABLE "ai_usage" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "session_id" UUID,
    "purpose" "AiPurpose" NOT NULL,
    "model" VARCHAR(80) NOT NULL,
    "input_tokens" INTEGER NOT NULL,
    "output_tokens" INTEGER NOT NULL,
    "cost_usd_micros" BIGINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "interview_tracks_industry_slug_key" ON "interview_tracks"("industry", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "rubric_criteria_track_id_key_key" ON "rubric_criteria"("track_id", "key");

-- CreateIndex
CREATE INDEX "practice_sessions_user_id_started_at_idx" ON "practice_sessions"("user_id", "started_at");

-- CreateIndex
CREATE UNIQUE INDEX "practice_turns_session_id_seq_key" ON "practice_turns"("session_id", "seq");

-- CreateIndex
CREATE INDEX "ai_usage_user_id_created_at_idx" ON "ai_usage"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_usage_created_at_idx" ON "ai_usage"("created_at");

-- AddForeignKey
ALTER TABLE "rubric_criteria" ADD CONSTRAINT "rubric_criteria_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "interview_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "interview_tracks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_turns" ADD CONSTRAINT "practice_turns_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_feedback" ADD CONSTRAINT "practice_feedback_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
