-- Spec goi-tra-phi T5: mốc pro_until đã gửi email nhắc hết hạn (chỉ thêm cột, cho phép null).
ALTER TABLE "users" ADD COLUMN "pro_reminded_until" TIMESTAMP(3);
