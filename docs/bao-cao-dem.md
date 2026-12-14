# Báo cáo lượt chạy đêm 2026-12-14

Xong cả 9 mục của danh sách, rồi dừng ở điểm dừng "xong mục 9" (spec và plan FR-07 chờ bạn duyệt).
Chưa có điểm dừng nào khác: M2/M3 đủ điều kiện nên đã áp; không có test đỏ quá 2 lần thử; không thêm thư viện.
Chi tiết từng task: `docs/nhat-ky.md`. Thứ tự merge: `docs/thu-tu-merge.md`.

## Việc đã xong

| Mục | Nhánh | Commit | Ghi chú |
|---|---|---|---|
| 1. PR 1 (T1–T4, review, sửa sau review) | `feat/don-dep-huong-cu` | `929c36e` … `c693942` | Đã đủ từ trước; chạy lại toàn bộ kiểm tra thấy xanh, `origin` đã khớp |
| 2. T5 (M2) | `feat/don-dep-xoa-bang` | `0a9625a` | Bỏ `questions.org_id` |
| 2. T6 (M3) | `feat/don-dep-xoa-bang` | `0b398d6` | Xóa 6 bảng, 3 enum, `users.totp_secret` |
| 3. T7 seed mới | `feat/don-dep-seed` | `d59552c` | Tài khoản demo không tạo ở production |
| 4. T8 xóa dữ liệu quá hạn | `feat/don-dep-xoa-du-lieu` | `fa40d4f` | Theo lô, 180 ngày / `ai_usage` 365 ngày |
| 4. T9 hẹn giờ | `feat/don-dep-xoa-du-lieu` | `ead4969` | 03:00 giờ VN và 60 giây sau khởi động |
| 4. T10 `/health` | `feat/don-dep-xoa-du-lieu` | `f5c203e` | Bỏ số người dùng; DB lỗi trả 503 |
| 5. Playwright với backend thật | `feat/e2e-backend-that` | `eadee84` | AI giả, Postgres; thêm vào job `e2e-backend` của CI |
| 6. Màn 47 | `feat/man-47-trang-loi` | `1c9360d` | `not-found.tsx`, `error.tsx` |
| 7. Đổi tên giao diện | `feat/doi-ten-giao-dien` | `c315a8f` | Hằng `TEN_SAN_PHAM`, `title.template` |
| 8. Sửa `danh-sach.md` | `docs/sua-danh-sach-man` | `e9c98b0` | Ô thừa màn 11–14; màn 15, 47, 51 |
| 9. Spec + plan FR-07 | `spec/fr07-stream` | xem `git log` | **Chờ duyệt**, chưa có code |

Áp M2/M3 lên DB `interview` (điểm dừng an toàn): có `pg_dump` lớn hơn 0 byte trong `~/sao-luu-interview`
(`truoc-M2-…dump` 43.952 B, `truoc-M3-…dump` 43.308 B); đã chạy thử trên `interview_thu`; số dòng trước/sau khớp spec;
`migration.sql` không có DELETE (có test e2e kiểm). Đủ cả bốn điều kiện nên đã áp.

Lần kiểm tra đầy đủ cuối (nhánh `feat/doi-ten-giao-dien`): typecheck và lint sạch; unit backend 122/122; frontend 206/206;
Playwright API giả 42/42. E2e backend 134/134 và Playwright backend thật 1/1 chạy lần cuối ở nhánh màn 47 (nhánh đổi tên chỉ
sửa frontend).

## Việc đang dở
- FR-07 stream: mới có spec và plan (`specs/buoi-luyen-chu/plan-fr07.md`, T1–T8). Chưa viết dòng code nào.

## Lý do dừng
Điểm dừng "xong mục 9". Ngoài ra CLAUDE.md yêu cầu spec được duyệt trước khi code, và bản cập nhật có 3 câu hỏi cần bạn chốt
(câu hỏi 1–3 bên dưới).

## PR cần tạo (theo thứ tự)
Máy này không có `gh` nên mình chưa tạo PR nào. Mở từng link, giữ base như trong link. Merge xong PR nào thì đổi base của PR
kế tiếp sang `main`.

| # | Tiêu đề đề xuất | Link so sánh |
|---|---|---|
| 1 | Dọn dẹp hướng cũ (1/4): vai trò trên users.role, JOB_SEEKER \| ADMIN | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/main...feat/don-dep-huong-cu |
| 2 | Dọn dẹp hướng cũ (2/4): M2 bỏ questions.org_id, M3 xóa bảng hướng doanh nghiệp ⚠️ | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/don-dep-huong-cu...feat/don-dep-xoa-bang |
| 3 | Dọn dẹp hướng cũ (3/4): seed mới, tài khoản demo chỉ ngoài production | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/don-dep-xoa-bang...feat/don-dep-seed |
| 4 | Dọn dẹp hướng cũ (4/4): job xóa dữ liệu quá hạn, /health không lộ số người dùng | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/don-dep-seed...feat/don-dep-xoa-du-lieu |
| 5 | Playwright luồng chính với backend thật trong CI | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/don-dep-xoa-du-lieu...feat/e2e-backend-that |
| 6 | Màn 47: trang 404 và trang lỗi chung | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/e2e-backend-that...feat/man-47-trang-loi |
| 7 | Đổi tên giao diện sang "Luyện phỏng vấn với AI" | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/man-47-trang-loi...feat/doi-ten-giao-dien |
| 8 | Sửa danh sách màn thiết kế, lộ trình | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/doi-ten-giao-dien...docs/sua-danh-sach-man |
| 9 | Spec FR-07 stream lượt AI và kế hoạch (chờ duyệt) | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/docs/sua-danh-sach-man...spec/fr07-stream |

Gợi ý: PR 9 chỉ nên merge sau khi bạn duyệt spec. Báo cáo này (`docs/bao-cao-dem.md`) nằm trong PR 9.

## Việc bạn cần làm tay
- **Backend đang chạy ở cổng 4000** (pid 73763, khởi động 13:41, `node … backend/dist/main`) không phải do mình bật nên mình
  không tắt. Nó dùng Prisma client cũ; sau M3 các truy vấn `users` có thể lỗi vì cột `totp_secret` đã bị xóa. Build lại
  (`pnpm --filter backend build`) rồi khởi động lại.
- **CI chưa được kiểm**: job `e2e-backend` có bước Playwright mới; xem kết quả khi mở PR 5.
- Khi làm FR-07 T1: đổi `AI_MODEL` trong `.env` của bạn thành `AI_MODEL_TURN` và `AI_MODEL_FEEDBACK` (mình không đọc `.env`).
- Bản sao lưu `~/sao-luu-interview/*.dump` và DB `interview_thu`: xóa sau 7 ngày (khoảng 2026-12-21) nếu không có sự cố.

## Câu hỏi cho bạn
1. FR-07 câu 6: lượt đầu lỗi rồi người dùng xóa buổi chưa có lượt nào thì **trả lượt ngày** (ngoại lệ hẹp của FR-05), hay
   giữ đúng FR-05 là không bao giờ trả?
2. FR-07 câu 7: đồng ý **bỏ tự thử lại** lượt hỏi khi AI trả sai khuôn (vì chữ đã hiện cho người dùng)?
3. FR-07 câu 8: cho phép chạy thử 10 buổi bằng khóa thật (khoảng 0,3 USD) để so câu hỏi của Haiku 5.5 trước khi ra mắt?
4. `specs/trang-loi/spec.md` (màn 47) mình viết rồi làm luôn trong lượt chạy đêm vì nằm trong danh sách, nhưng spec ghi
   "Chờ duyệt". Bạn xem và duyệt (hoặc sửa) giúp, để đúng quy trình 1 của CLAUDE.md.
5. Tiêu chí 12 của spec dọn dẹp ("grep `CANDIDATE|INTERVIEWER` ra 0 dòng") chưa đúng từng chữ: còn các dòng cố ý (test token
   cũ bị từ chối, chú thích về tương thích, assert "không còn"), và mock `USER` trong `frontend/e2e/luyen-tap.e2e.ts` còn
   `role: 'CANDIDATE'`. Bạn chấp nhận các dòng cố ý không? Mock trong e2e có cần sửa ngay không?
6. Seed chặn tài khoản demo bằng `NODE_ENV === 'production'` đúng như spec. `NODE_ENV=Production` (viết hoa, sai) vẫn tạo tài
   khoản demo. Có muốn dùng quy tắc chặt hơn của R1 (`requiresProductionConfig`) không?
7. Test `frontend/src/features/tien-bo/progress-page.spec.tsx` ("tiêu đề, biểu đồ có bảng số liệu…") đỏ ngẫu nhiên khoảng
   1/3 số lần chạy (có từ trước lượt đêm, mình không sửa). Làm `/fix` cho nó ở nhánh riêng nhé?
8. Mình chưa chạy `/review` riêng cho PR 2–8 (PR 1 đã review). Bạn muốn review từng PR trước khi merge, hay review gộp một lần?
