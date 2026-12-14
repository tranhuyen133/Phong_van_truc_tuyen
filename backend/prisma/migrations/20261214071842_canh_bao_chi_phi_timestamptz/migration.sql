-- Đổi sang timestamptz: ghi now() vào cột timestamp không múi giờ phụ thuộc TimeZone của phiên, Prisma lại đọc như UTC.
-- AlterTable
ALTER TABLE "budget_alerts" ALTER COLUMN "claimed_at" SET DATA TYPE TIMESTAMPTZ(3),
ALTER COLUMN "sent_at" SET DATA TYPE TIMESTAMPTZ(3);
