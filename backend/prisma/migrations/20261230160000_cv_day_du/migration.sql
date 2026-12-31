-- AlterTable
ALTER TABLE "resumes" ADD COLUMN     "contact" JSONB,
ADD COLUMN     "saved_job_id" UUID;

-- CreateTable
CREATE TABLE "saved_jobs" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "company" VARCHAR(120),
    "jd_text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "saved_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "saved_jobs_user_id_created_at_idx" ON "saved_jobs"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "saved_jobs_updated_at_idx" ON "saved_jobs"("updated_at");

-- CreateIndex
CREATE INDEX "resumes_saved_job_id_idx" ON "resumes"("saved_job_id");

-- AddForeignKey
ALTER TABLE "resumes" ADD CONSTRAINT "resumes_saved_job_id_fkey" FOREIGN KEY ("saved_job_id") REFERENCES "saved_jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_jobs" ADD CONSTRAINT "saved_jobs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

