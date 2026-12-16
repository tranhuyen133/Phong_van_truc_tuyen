-- Spec goi-tra-phi T1: gói, đơn thanh toán payOS, sổ cộng ngày Pro, users.pro_until.
-- Chỉ thêm bảng/cột (có giá trị mặc định hoặc cho phép null): backend cũ chạy trên DB này vẫn không lỗi.
-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED', 'EXPIRED', 'FAILED', 'AMOUNT_MISMATCH');

-- CreateEnum
CREATE TYPE "ProGrantSource" AS ENUM ('ORDER', 'ADMIN');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "pro_until" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "plans" (
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "price_vnd" INTEGER NOT NULL,
    "days" INTEGER NOT NULL,
    "daily_limit" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "payment_orders" (
    "id" UUID NOT NULL,
    "order_code" BIGINT NOT NULL,
    "user_id" UUID,
    "plan_code" VARCHAR(20) NOT NULL,
    "amount_vnd" INTEGER NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "payment_link_id" VARCHAR(64),
    "checkout_url" TEXT,
    "paid_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pro_grants" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "days" INTEGER NOT NULL,
    "source" "ProGrantSource" NOT NULL,
    "order_id" UUID,
    "reason" VARCHAR(300),
    "admin_id" UUID,
    "pro_until" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pro_grants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_orders_order_code_key" ON "payment_orders"("order_code");

-- CreateIndex
CREATE INDEX "payment_orders_user_id_created_at_idx" ON "payment_orders"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "payment_orders_status_created_at_idx" ON "payment_orders"("status", "created_at");

-- CreateIndex
CREATE INDEX "pro_grants_user_id_idx" ON "pro_grants"("user_id");

-- AddForeignKey
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pro_grants" ADD CONSTRAINT "pro_grants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pro_grants" ADD CONSTRAINT "pro_grants_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "payment_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

