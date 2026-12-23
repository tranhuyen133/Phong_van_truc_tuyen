# Lộ trình tính năng

Mỗi tính năng đi đủ quy trình: `/spec` → duyệt → `/plan` → `/tdd` … → `/dong-goi`.
Thứ tự chọn để có thứ dùng được sớm nhất, rẻ nhất, rồi mới thêm phần đắt (giọng nói, code, thanh toán).

| # | Tính năng | Thư mục spec | Vì sao ở vị trí này | Trạng thái |
|---|---|---|---|---|
| 1 | Buổi luyện AI dạng chữ: hỏi đáp, hỏi tiếp, nhận xét 1–4 | `specs/buoi-luyen-chu/` | Lõi sản phẩm; chưa cần giọng nói hay sandbox; dùng được cho mọi ngành | Xong (2026-12-12); AI thật cần `AI_API_KEY`. Stream FR-07 xong 2026-12-16 (PR C `feat/fr07-c-giao-dien`, chờ merge) |
| 2 | Giao diện web cho tính năng 1 (đăng nhập, tạo buổi, phòng luyện, nhận xét) | gộp trong spec 1 | Có người dùng thật thử được | Xong (2026-12-12) |
| 3 | Lịch sử và tiến bộ qua các buổi | `specs/tien-bo/` | Lý do để quay lại | Xong (2026-12-12) |
| 4 | Giọng nói: AI hỏi bằng giọng, nghe câu trả lời, chấm cách nói | `specs/giong-noi/` | Đắt và khó hơn; làm khi chữ đã ổn | Spec nháp; chờ bài đo `spikes/voice` (cần khóa Google/ElevenLabs và ghi âm) |
| 5 | Vòng code cho IT (editor + sandbox) | `specs/vong-code/` | Dùng lại sandbox có sẵn | Xong (2026-12-15, nhánh `feat/vong-code`, chờ merge); AI hỏi xoáy vào code cần `AI_API_KEY` |
| 6 | Gói trả phí, thanh toán (payOS) | `specs/goi-tra-phi/` | Khi đã có người dùng thật | Xong (2026-12-15, nhánh `feat/goi-tra-phi`, chờ merge; đã áp DB dev). Bán thật cần: payOS nhận tài khoản, hóa đơn/thuế, thử chữ ký và webhook với payOS thật. Trang quản trị đơn và doanh thu xong 2026-12-16 (`specs/quan-tri-don/`) |
| 7 | Đặt lịch mentor | `specs/mentor/` | **Chưa chốt**: CLAUDE.md hiện không nhắc mentor | |

Dọn dẹp mô hình cũ (tổ chức, phỏng vấn viên, ứng viên của doanh nghiệp) làm thành một spec riêng sau tính năng 1,
để không vừa xây vừa đập trong cùng một thay đổi.

## Việc phải xong trước khi ra mắt (ngoài các tính năng trên)
- [x] Đổi tên giao diện sang "Luyện phỏng vấn với AI" (xong 2026-12-14, nhánh `feat/doi-ten-giao-dien`: hằng `TEN_SAN_PHAM` trong
      `frontend/src/lib/ten-san-pham.ts`, luật quét `quy-uoc.spec.ts`). Email đã đổi (FR-23 T2, `APP_NAME`).
- [x] Kiểm tra biến môi trường khi chạy production (R1, xong 2026-12-14: `specs/kiem-tra-bien-moi-truong/`).
- [x] Smoke test khởi động trong job e2e của CI (ghi 2026-12-14, khi làm R1 T3): `nest build` rồi chạy `dist/main.js` với env đủ
      (giá trị giả hợp lệ, không secret thật) và Postgres của CI, chờ `GET /health` trả 200 rồi tắt. Phủ phần "đủ biến thì khởi
      động được" mà test tiến trình con bằng tsx không kiểm được (tsx không sinh decorator metadata).
- [x] Bật lại `typescript/no-explicit-any` trong `backend/.oxlintrc.json` (đang `"off"`, trái quy ước "không dùng `any`" của
      CLAUDE.md) rồi sửa các chỗ dùng `any` mà lint báo. Ghi 2026-12-14 (review R1); chưa làm. Lưu ý: grep `: any`/`as any`
      trong `backend/src` và `backend/test` hôm nay ra 0, nhưng phải chạy lint để thấy cả `any` ngầm định.
- [x] Tách DB riêng cho e2e (ghi 2026-12-15, làm sau FR-07, chưa làm): e2e chạy trên DB `interview_test`, không chạy trên DB dev
      `interview` nữa (hiện e2e ghi/xóa dữ liệu trên DB dev, làm số dòng khi đối chiếu migration thay đổi). Script `test:e2e` tự
      tạo DB test nếu chưa có, `prisma migrate deploy`, seed (`NODE_ENV=test`), rồi mới chạy test.
- [x] Công tắc tắt AI `AI_ENABLED=false` (ghi 2026-12-15, review PR A FR-07; xong 2026-12-16, nhánh `feat/ai-enabled`, R3 của `specs/chuan-bi-ra-mat/`). Không dùng `AI_MONTHLY_BUDGET_USD=0` làm
      công tắc (0 là lỗi cấu hình). Khi tắt: log khởi động "AI đang tắt"; chặn trước khi gọi nhà cung cấp (cùng chỗ kiểm trần,
      không tốn token); người dùng nhận thông báo "Hệ thống tạm dừng luyện tập", không phải lỗi chung.


## Đường tới ra mắt (2026-12-23, bạn chốt: "Ra mắt trước đã")
Không gian phỏng vấn viên hoãn tới sau khi ra mắt (`specs/khong-gian-phong-van-vien/spec.md`, nhánh cùng tên).

**A. Đưa code vào `main`**
- [ ] Nhánh `feat/ra-mat` ghép sẵn chuỗi #14–#34 cùng #35, #36, #38; một PR vào `main` thay cho 24 lần merge.
- [ ] Không gồm #37 (Gemini): gửi thẳng file PDF của người dùng cho Google, trái chính sách dữ liệu, và làm đỏ test hạn mức.

**B. Code còn thiếu để chạy trên máy chủ (cần spec `trien-khai`)**
- [ ] Image cho backend, frontend và runner; `docker-compose` production; HTTPS; migrate và seed khi deploy.
- [ ] Runner sandbox tách riêng (ràng buộc trong `CLAUDE.md`).
- [ ] Sao lưu PostgreSQL hằng ngày, có hạn xóa và đã thử khôi phục (NFR-24).
- [ ] Font icon tải cả bộ từ Google, 4 MB (đo 6,5 giây ở mạng nhà); lúc chưa tải xong, trang ở khổ 390px có thể tràn ngang.
      Chỉ tải các icon đang dùng.

**C. Việc của chủ dự án**
- [ ] Chọn máy chủ, tên miền, dịch vụ gửi email (SMTP).
- [ ] Tự đặt biến bí mật trên máy chủ, gồm `TOTP_ENC_KEY`, `RUNNER_SECRET`, khóa AI.
- [ ] Đọc lại `/chinh-sach-du-lieu`; hỏi người có chuyên môn về hồ sơ chuyển dữ liệu ra nước ngoài (SRS v2, câu hỏi 6).
- [ ] Quyết có mở bán Pro ngay không. Chưa thì giữ `NEXT_PUBLIC_MO_BAN_PRO` trống.

**D. Kiểm trước khi mở cửa**
- [ ] Thử vài buổi với AI thật: chất lượng câu hỏi, độ trễ chữ đầu (P95 dưới 1,5 giây), chi phí mỗi buổi.
- [ ] Đi hết luồng trên máy chủ thật: đăng ký, email, luyện, nhận xét, xóa tài khoản.
