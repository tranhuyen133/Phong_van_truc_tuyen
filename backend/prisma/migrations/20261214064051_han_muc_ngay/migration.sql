-- CreateTable
CREATE TABLE "practice_daily_usage" (
    "user_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "practice_daily_usage_pkey" PRIMARY KEY ("user_id","day")
);

-- AddForeignKey
ALTER TABLE "practice_daily_usage" ADD CONSTRAINT "practice_daily_usage_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Chép số buổi đã có (started_at lưu giờ UTC, cộng 7 giờ ra ngày Việt Nam) để ngày triển khai không ai được thêm lượt.
INSERT INTO "practice_daily_usage" ("user_id", "day", "count")
SELECT "user_id", ("started_at" + INTERVAL '7 hours')::date, COUNT(*)::int
FROM "practice_sessions"
GROUP BY "user_id", ("started_at" + INTERVAL '7 hours')::date;
