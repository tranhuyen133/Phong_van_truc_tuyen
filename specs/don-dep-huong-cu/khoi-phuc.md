# Khôi phục sau M2 / M3 (spec don-dep-huong-cu, mục 6 bước 6)

Prisma không có "down" tự động. Có hai cách quay lại. Bản sao lưu nằm ở `~/sao-luu-interview/` (ngoài repo, chứa dữ liệu cá nhân,
không commit, xóa sau 7 ngày khi task sau đã chạy ổn).

| Migration | Thư mục | Bản sao lưu trước khi áp |
|---|---|---|
| M2 | `backend/prisma/migrations/20261214154635_bo_org_khoi_cau_hoi` | `~/sao-luu-interview/truoc-M2-20261214-224642.dump` |
| M3 | `backend/prisma/migrations/20261214155039_xoa_bang_huong_doanh_nghiep` | `~/sao-luu-interview/truoc-M3-20261214-225054.dump` |

Mọi lệnh chạy từ thư mục gốc repo. `DC="docker compose -f infra/docker-compose.yml exec -T postgres"`.

## Cách chính: khôi phục cả DB từ bản sao lưu
Dùng khi migration làm hỏng dữ liệu hoặc cần quay về đúng trạng thái trước. Mất mọi thay đổi sau thời điểm sao lưu.

```bash
# 1. Dừng backend (pnpm dev:be / node dist/main) để không ghi giữa chừng.
# 2. Kiểm bản sao lưu đọc được:
$DC pg_restore --list < ~/sao-luu-interview/truoc-M2-20261214-224642.dump | head
# 3. Khôi phục (xóa đối tượng hiện có rồi tạo lại, kể cả bảng _prisma_migrations):
$DC pg_restore -U app -d interview --clean --if-exists --no-owner < ~/sao-luu-interview/truoc-M2-20261214-224642.dump
# 4. Đưa code về commit trước migration (git switch sang nhánh/commit đó), rồi:
pnpm --filter backend exec prisma generate
# 5. Kiểm: không còn khác biệt giữa schema và DB
pnpm --filter backend exec prisma migrate diff --from-url postgresql://app:app@localhost:5432/interview \
  --to-schema-datamodel backend/prisma/schema.prisma --exit-code
```

Thử trước trên bản sao (`interview_thu`) bằng cùng lệnh với `-d interview_thu` nếu chưa chắc.

## Cách thủ công: chỉ lấy lại phần đã xóa

### Down M2 (lấy lại `questions.org_id`)
Giá trị `org_id` cũ chỉ còn trong bản sao lưu. Cột bắt buộc (`NOT NULL`) nên thêm nullable, nạp giá trị, rồi mới siết:

```sql
ALTER TABLE "questions" ADD COLUMN "org_id" UUID;
-- nạp giá trị: tạo bảng tạm từ bản sao lưu
--   $DC pg_restore -U app -d interview_thu --data-only -t questions < <dump>   (trên bản sao)
--   rồi UPDATE "questions" q SET org_id = t.org_id FROM <bảng tạm> t WHERE t.id = q.id;
ALTER TABLE "questions" ALTER COLUMN "org_id" SET NOT NULL;
CREATE INDEX "questions_org_id_idx" ON "questions"("org_id");
ALTER TABLE "questions" ADD CONSTRAINT "questions_org_id_fkey" FOREIGN KEY ("org_id")
  REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261214154635_bo_org_khoi_cau_hoi';
```
(Chỉ làm được khi bảng `organizations` còn, tức là trước M3 hoặc sau khi đã down M3.)

### Down M3 (lấy lại 6 bảng, 3 enum, `users.totp_secret`)
1. Tạo lại đúng thứ tự cha trước con, lấy nguyên văn từ `backend/prisma/migrations/20261210154948_init/migration.sql`:
   - `CREATE TYPE` `OrgRole`, `InterviewStatus`, `ParticipantRole` (dòng 2, 5, 8);
   - `CREATE TABLE` `organizations`, `memberships`, `candidates`, `interviews`, `interview_participants`, `interview_questions`;
   - index `candidates_org_id_idx`, `interviews_join_token_hash_key`, `interviews_org_id_scheduled_at_idx` (dòng 134–140);
   - FK của 5 bảng con (dòng 149–167, 179–182).
2. `ALTER TABLE "users" ADD COLUMN "totp_secret" TEXT;`
3. Nạp dữ liệu (cha trước con):
   ```bash
   $DC pg_restore -U app -d interview --data-only --no-owner \
     -t organizations -t memberships -t candidates -t interviews -t interview_participants -t interview_questions \
     < ~/sao-luu-interview/truoc-M3-20261214-225054.dump
   ```
   `totp_secret`: đếm trước M3 là 0 dòng khác null, không cần nạp.
4. `DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261214155039_xoa_bang_huong_doanh_nghiep';`
5. Đưa `schema.prisma` và code về commit trước M3, `prisma generate`, kiểm `migrate diff --exit-code`.

Lưu ý: không bao giờ chạy `DELETE FROM organizations` (cascade xóa câu hỏi, mẫu, test case; xem spec mục 1.1).
