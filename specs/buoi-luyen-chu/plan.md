# Kế hoạch: Buổi luyện AI dạng chữ

Spec: `specs/buoi-luyen-chu/spec.md` (đã duyệt 2026-12-12). Mỗi task: test trước (đỏ) → code (xanh) → chạy toàn bộ test → commit → nhật ký.

- [x] T1. Dữ liệu: migration mới (tracks, rubric_criteria, practice_sessions, practice_turns, practice_feedback, ai_usage,
      users.data_consent_at); seed IT backend/frontend + 4 tiêu chí. `GET /tracks`, `POST /me/consent` (e2e).
- [ ] T2. AI Service: interface `AiService`, `FakeAiService`, kiểm tra schema JSON, ghi `ai_usage`, chặn trần tháng,
      khối dữ liệu chống prompt injection (unit test). Adapter Anthropic (`@anthropic-ai/sdk`) — cần duyệt thêm thư viện.
- [x] T3. API buổi luyện: tạo (403/429/503), gửi câu trả lời (hỏi tiếp tối đa 2, 400/409/502), kết thúc, nhận xét,
      danh sách, xem, xóa buổi, xóa toàn bộ (e2e với FakeAi, người A/B → 404).
- [x] T4. Frontend: `lib/api.ts` thêm hàm; component (Select, Textarea, ChatBubble, ScoreBadge 1–4, ProgressBar);
      trang Thiết lập buổi + hộp đồng ý + hết lượt (unit test).
- [x] T5. Frontend: Phòng luyện dạng chat (AI đang suy nghĩ, lỗi thử lại, Câu x/y, Kết thúc), Nhận xét, Danh sách buổi
      (xóa một buổi), Trang chủ; mở khóa menu Trang chủ / Luyện phỏng vấn.
- [ ] T6. Playwright đi hết một buổi (API giả), chụp 1366/390 so ảnh Stitch; tài liệu, `lo-trinh.md` cập nhật trạng thái.
