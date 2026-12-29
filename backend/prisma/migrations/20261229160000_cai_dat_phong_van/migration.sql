-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AdminAction" ADD VALUE 'WORKSPACE_UPDATE';
ALTER TYPE "AdminAction" ADD VALUE 'MEMBER_INVITE';
ALTER TYPE "AdminAction" ADD VALUE 'MEMBER_INVITE_CANCEL';
ALTER TYPE "AdminAction" ADD VALUE 'SCORECARD_CREATE';
ALTER TYPE "AdminAction" ADD VALUE 'SCORECARD_UPDATE';
ALTER TYPE "AdminAction" ADD VALUE 'SCORECARD_DELETE';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AdminTargetType" ADD VALUE 'WORKSPACE';
ALTER TYPE "AdminTargetType" ADD VALUE 'INVITE';
ALTER TYPE "AdminTargetType" ADD VALUE 'SCORECARD';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "interviewer_since" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "workspace_settings" (
    "id" UUID NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001',
    "name" VARCHAR(120) NOT NULL,
    "email_domain" VARCHAR(120),
    "language" VARCHAR(2) NOT NULL DEFAULT 'vi',
    "retention_days" INTEGER NOT NULL DEFAULT 180,
    "logo" BYTEA,
    "logo_updated_at" TIMESTAMP(3),
    "updated_by" UUID,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workspace_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "member_invites" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "sent_at" TIMESTAMP(3),
    "invited_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "member_invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scorecard_templates" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scorecard_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scorecard_criteria" (
    "id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "level1" VARCHAR(300) NOT NULL,
    "level2" VARCHAR(300) NOT NULL,
    "level3" VARCHAR(300) NOT NULL,
    "level4" VARCHAR(300) NOT NULL,

    CONSTRAINT "scorecard_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "member_invites_email_key" ON "member_invites"("email");

-- CreateIndex
CREATE UNIQUE INDEX "member_invites_token_hash_key" ON "member_invites"("token_hash");

-- CreateIndex
CREATE INDEX "member_invites_expires_at_idx" ON "member_invites"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "scorecard_templates_name_key" ON "scorecard_templates"("name");

-- CreateIndex
CREATE UNIQUE INDEX "scorecard_criteria_template_id_position_key" ON "scorecard_criteria"("template_id", "position");

-- AddForeignKey
ALTER TABLE "workspace_settings" ADD CONSTRAINT "workspace_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_invites" ADD CONSTRAINT "member_invites_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scorecard_criteria" ADD CONSTRAINT "scorecard_criteria_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "scorecard_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Phần viết tay: ràng buộc Prisma không mô tả được.
ALTER TABLE "workspace_settings" ADD CONSTRAINT "workspace_settings_mot_dong" CHECK ("id" = '00000000-0000-4000-8000-000000000001');
ALTER TABLE "workspace_settings" ADD CONSTRAINT "workspace_settings_so_ngay" CHECK ("retention_days" IN (30, 90, 180));
ALTER TABLE "workspace_settings" ADD CONSTRAINT "workspace_settings_ngon_ngu" CHECK ("language" IN ('vi', 'en'));
CREATE UNIQUE INDEX "scorecard_templates_mot_mac_dinh" ON "scorecard_templates" ("is_default") WHERE "is_default";

-- Dữ liệu ban đầu: một dòng cài đặt và 3 mẫu phiếu chấm (theo ảnh Stitch).
INSERT INTO "workspace_settings" ("name") VALUES ('Nhóm phỏng vấn');

INSERT INTO "scorecard_templates" ("id", "name", "is_default") VALUES
  ('5c0ecabd-0000-4000-8000-000000000001', 'Backend chuẩn', true),
  ('5c0ecabd-0000-4000-8000-000000000002', 'Frontend', false),
  ('5c0ecabd-0000-4000-8000-000000000003', 'Thực tập sinh', false);

INSERT INTO "scorecard_criteria" ("id", "template_id", "position", "name", "required", "level1", "level2", "level3", "level4") VALUES
  (gen_random_uuid(), '5c0ecabd-0000-4000-8000-000000000001', 0, 'Giải quyết vấn đề', true, 'Không tách được bài toán, cần hướng dẫn toàn bộ hướng đi.', 'Tìm được hướng đúng nhưng xử lý thiếu trường hợp biên.', 'Phân tích rõ độ phức tạp và tự tối ưu giải pháp hợp lý.', 'Chủ động đề xuất nhiều phương án và đánh đổi rõ ràng.'),
  (gen_random_uuid(), '5c0ecabd-0000-4000-8000-000000000001', 1, 'Chất lượng code', true, 'Mã rối, nhiều lỗi cú pháp hoặc không chạy được test cơ bản.', 'Chạy đúng luồng chính nhưng tên biến và cấu trúc còn rời rạc.', 'Code sạch, tách hàm gọn và xử lý lỗi đầu vào đầy đủ.', 'Chuẩn production, dễ kiểm thử và đọc hiểu ngay lần đầu.'),
  (gen_random_uuid(), '5c0ecabd-0000-4000-8000-000000000001', 2, 'Giao tiếp', true, 'Im lặng kéo dài, khó diễn đạt suy nghĩ khi được hỏi.', 'Trả lời đúng ý khi gợi mở nhưng chưa chủ động làm rõ đề.', 'Trình bày mạch lạc, lắng nghe và phản hồi góp ý tự nhiên.', 'Dẫn dắt trao đổi kỹ thuật như đồng nghiệp giàu kinh nghiệm.'),
  (gen_random_uuid(), '5c0ecabd-0000-4000-8000-000000000001', 3, 'Kiến thức nền', false, 'Nhầm lẫn khái niệm cơ bản về cơ sở dữ liệu và HTTP.', 'Nắm lý thuyết nền nhưng chưa gắn được vào tình huống thực tế.', 'Hiểu vững index, transaction, cache và đồng thời ở mức ứng dụng.', 'Phân tích sâu cơ chế bên dưới và giới hạn hệ thống phân tán.'),
  (gen_random_uuid(), '5c0ecabd-0000-4000-8000-000000000002', 0, 'Giải quyết vấn đề', true, 'Không tách được bài toán, cần hướng dẫn toàn bộ hướng đi.', 'Tìm được hướng đúng nhưng bỏ sót trạng thái lỗi và đang tải.', 'Chia giao diện thành phần hợp lý, xử lý đủ trạng thái.', 'Chủ động so sánh nhiều cách làm và nêu đánh đổi rõ ràng.'),
  (gen_random_uuid(), '5c0ecabd-0000-4000-8000-000000000002', 1, 'HTML, CSS và khả năng tiếp cận', true, 'Bố cục vỡ, dùng thẻ không đúng nghĩa.', 'Dựng đúng trên máy tính nhưng lỗi ở khổ điện thoại.', 'Bố cục co giãn tốt, dùng được bằng bàn phím.', 'Tự kiểm tra tương phản, trình đọc màn hình và nhiều khổ màn hình.'),
  (gen_random_uuid(), '5c0ecabd-0000-4000-8000-000000000002', 2, 'JavaScript và quản lý trạng thái', true, 'Nhầm lẫn bất đồng bộ và phạm vi biến.', 'Viết được luồng chính nhưng trạng thái trùng lặp, khó sửa.', 'Tổ chức trạng thái gọn, xử lý bất đồng bộ đúng.', 'Giải thích sâu cơ chế render và tối ưu có đo đạc.'),
  (gen_random_uuid(), '5c0ecabd-0000-4000-8000-000000000002', 3, 'Giao tiếp', false, 'Im lặng kéo dài, khó diễn đạt suy nghĩ khi được hỏi.', 'Trả lời đúng ý khi gợi mở nhưng chưa chủ động làm rõ đề.', 'Trình bày mạch lạc, lắng nghe và phản hồi góp ý tự nhiên.', 'Dẫn dắt trao đổi kỹ thuật như đồng nghiệp giàu kinh nghiệm.'),
  (gen_random_uuid(), '5c0ecabd-0000-4000-8000-000000000003', 0, 'Tư duy cơ bản', true, 'Chưa hiểu đề dù đã được giải thích.', 'Hiểu đề nhưng cần gợi ý nhiều mới có hướng làm.', 'Tự tìm được cách làm đơn giản và chạy đúng.', 'Tự kiểm tra trường hợp biên và cải tiến cách làm.'),
  (gen_random_uuid(), '5c0ecabd-0000-4000-8000-000000000003', 1, 'Khả năng học hỏi', true, 'Không tiếp thu góp ý trong buổi.', 'Tiếp thu nhưng lặp lại lỗi cũ.', 'Áp dụng được góp ý ngay trong buổi.', 'Tự đặt câu hỏi hay và mở rộng từ góp ý.'),
  (gen_random_uuid(), '5c0ecabd-0000-4000-8000-000000000003', 2, 'Giao tiếp', true, 'Im lặng kéo dài, khó diễn đạt suy nghĩ khi được hỏi.', 'Trả lời được khi được gợi mở.', 'Trình bày rõ ràng, biết nói khi chưa hiểu.', 'Chủ động trao đổi và tóm tắt lại ý chính.');
