-- CreateEnum
CREATE TYPE "AdminAction" AS ENUM ('PRO_GRANT', 'TRACK_CREATE', 'TRACK_UPDATE', 'CRITERION_CREATE', 'CRITERION_UPDATE', 'CRITERIA_REORDER', 'QUESTION_CREATE', 'QUESTION_UPDATE');

-- CreateEnum
CREATE TYPE "AdminTargetType" AS ENUM ('USER', 'TRACK', 'CRITERION', 'QUESTION');

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "action" "AdminAction" NOT NULL,
    "target_type" "AdminTargetType" NOT NULL,
    "target_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "admin_audit_logs_created_at_idx" ON "admin_audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "admin_audit_logs_action_created_at_idx" ON "admin_audit_logs"("action", "created_at");

-- AddForeignKey
ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

