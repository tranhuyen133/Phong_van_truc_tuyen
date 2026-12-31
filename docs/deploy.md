# Hướng dẫn deploy

Tài liệu đang viết dần; hiện chưa có máy chủ production. Mục nào có thì ghi ở đây.

## Biến môi trường
Khi `NODE_ENV=production`, backend kiểm tra các biến bắt buộc lúc khởi động và dừng nếu thiếu hoặc sai
(xem `.env.example` và `specs/kiem-tra-bien-moi-truong/spec.md`). Phải đặt đúng `NODE_ENV=production`.

## Đo độ trễ chữ đầu (FR-07, NFR-01/NFR-03)
Mỗi lượt hỏi stream ghi `ai_usage.latency_first_token_ms` (từ lúc server nhận yêu cầu tới lúc gửi `delta` đầu cho client).
P95 theo ngày giờ Việt Nam (chỉ tiêu < 1500 ms), chỉ đọc:

```sql
SELECT date((created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh') AS ngay,
       percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_first_token_ms) AS p95_ms,
       count(*)
FROM ai_usage
WHERE purpose = 'TURN' AND latency_first_token_ms IS NOT NULL
GROUP BY 1 ORDER BY 1 DESC;
```

Chạy thử 2026-12-16: DB dev `interview` chưa có dòng nào (0 dòng, chưa chạy luồng stream trên DB dev); DB `interview_test`
(sau e2e, AI giả) trả `2026-12-16 | 8 | 3`. Số thật chỉ có ý nghĩa khi chạy với AI thật.
`created_at` lưu giờ UTC không kèm múi giờ, nên phải đổi `UTC` → giờ Việt Nam hai bước như trên; viết một bước sẽ lệch 14 giờ.

## Cấp quyền quản trị (ADMIN)
Không có API nào đổi vai trò; đăng ký công khai luôn là `JOB_SEEKER`. Cấp `ADMIN` bằng SQL tay trên DB
(spec `specs/don-dep-huong-cu/spec.md`, mục "Bảo mật và Nghị định 13"):

```sql
UPDATE "users" SET "role" = 'ADMIN' WHERE "email" = '<email>';
```

Kiểm lại:

```sql
SELECT "email", "role" FROM "users" WHERE "role" = 'ADMIN';
```

- Có hiệu lực ngay ở request kế tiếp, không cần đăng nhập lại: vai trò đọc từ DB ở mỗi request, không nằm trong token.
- Thu hồi: `UPDATE "users" SET "role" = 'JOB_SEEKER' WHERE "email" = '<email>';` (cũng có hiệu lực ngay).
- Tài khoản `ADMIN` không tự xóa được qua `DELETE /me` (403), để hệ thống không mất quản trị viên. Muốn xóa thì chuyển quyền cho
  tài khoản khác trước, rồi thu hồi `ADMIN` của tài khoản này.

## Seed và cấu hình vị trí (FR-21)
Từ FR-21, `prisma db seed` chỉ **tạo** vị trí và tiêu chí khi chưa có, không ghi đè. Chỉnh sửa trên trang
`/quan-tri/cau-hinh` (tên, mô tả, thứ tự, bật/tắt) giữ nguyên khi chạy lại seed. Muốn trả một tiêu chí về nội dung trong
`seed.ts` thì sửa lại trên trang quản trị; seed không làm việc đó nữa.

## Seed và đề vòng code (FR-45)
`prisma db seed` chỉ **tạo** đề vòng code chưa có (theo tiêu đề), không ghi đè đề đã có. Chỉnh sửa trên trang `/quan-tri/de`
giữ nguyên khi chạy lại seed. Seed chỉ bổ sung đáp án mẫu (`question_references`) còn thiếu cho 12 đề mẫu.
Sau khi deploy FR-45, 12 đề mẫu vẫn bật nhưng ở trạng thái "chưa kiểm": nếu tắt rồi muốn bật lại, bấm "Chạy thử đáp án"
trước (cần runner chạy thật).

## Vị trí "Thiết kế hệ thống" (FR-48)
Sau `prisma migrate deploy` (thêm cột `interview_tracks.interviewer_brief`), chạy `prisma db seed` để tạo vị trí
`it/thiet-ke-he-thong` (cấp Junior, 4 tiêu chí, có hướng dẫn cho người phỏng vấn AI). Seed chỉ tạo khi chưa có; sửa hướng
dẫn ở trang `/quan-tri/cau-hinh/[id]`, chạy lại seed không ghi đè.

## Báo cáo theo khoảng ngày (FR-47)
`prisma migrate deploy` thêm chỉ mục `practice_sessions_started_at_idx` (chỉ `CREATE INDEX`, không đổi dữ liệu). Trên bảng lớn,
lệnh này khóa ghi bảng trong lúc tạo chỉ mục; ở quy mô hiện tại chỉ vài giây.

## Trạng thái DB dev (2026-12-16)
Đã chạy `prisma migrate deploy` (23 migration) và `prisma db seed` trên DB dev `interview`: có 3 vị trí, 20 tiêu chí, 12 đề và
24 đáp án mẫu. Người dùng và buổi giữ nguyên. Sao lưu trước đó: `~/sao-luu-interview/truoc-FR47-20261216-194747.dump`.
Production chưa chạy: khi deploy, chạy `prisma migrate deploy` rồi `prisma db seed`.
