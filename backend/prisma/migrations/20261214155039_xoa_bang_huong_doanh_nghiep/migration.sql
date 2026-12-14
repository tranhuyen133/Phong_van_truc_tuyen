-- DropForeignKey
ALTER TABLE "candidates" DROP CONSTRAINT "candidates_org_id_fkey";

-- DropForeignKey
ALTER TABLE "interview_participants" DROP CONSTRAINT "interview_participants_interview_id_fkey";

-- DropForeignKey
ALTER TABLE "interview_participants" DROP CONSTRAINT "interview_participants_user_id_fkey";

-- DropForeignKey
ALTER TABLE "interview_questions" DROP CONSTRAINT "interview_questions_interview_id_fkey";

-- DropForeignKey
ALTER TABLE "interview_questions" DROP CONSTRAINT "interview_questions_question_id_fkey";

-- DropForeignKey
ALTER TABLE "interviews" DROP CONSTRAINT "interviews_candidate_id_fkey";

-- DropForeignKey
ALTER TABLE "interviews" DROP CONSTRAINT "interviews_org_id_fkey";

-- DropForeignKey
ALTER TABLE "memberships" DROP CONSTRAINT "memberships_org_id_fkey";

-- DropForeignKey
ALTER TABLE "memberships" DROP CONSTRAINT "memberships_user_id_fkey";

-- AlterTable
ALTER TABLE "users" DROP COLUMN "totp_secret";

-- DropTable (con trước cha, spec don-dep-huong-cu mục 1.1)
DROP TABLE "interview_questions";

-- DropTable
DROP TABLE "interview_participants";

-- DropTable
DROP TABLE "interviews";

-- DropTable
DROP TABLE "candidates";

-- DropTable
DROP TABLE "memberships";

-- DropTable
DROP TABLE "organizations";

-- DropEnum
DROP TYPE "InterviewStatus";

-- DropEnum
DROP TYPE "OrgRole";

-- DropEnum
DROP TYPE "ParticipantRole";

