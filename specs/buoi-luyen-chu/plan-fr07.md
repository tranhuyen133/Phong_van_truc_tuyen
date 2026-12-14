# Kế hoạch: FR-07 stream lượt AI

Spec: `specs/buoi-luyen-chu/spec.md`, mục "Stream lượt AI (FR-07)" và các phần ghi "(FR-07)". Bản cập nhật **chờ duyệt**:
chưa làm task nào. Câu hỏi mở 6–8 đã chốt 2026-12-14 (xem spec); kế hoạch dưới đây đã theo các quyết định đó.
Câu 8 (chạy thử Haiku bằng khóa thật) **không** nằm trong task nào: chỉ làm khi người dùng ngồi ở máy và tự đặt khóa.

Mỗi task: test trước (đỏ) → code (xanh) → typecheck, lint, test, e2e backend, Playwright → commit → `docs/nhat-ky.md` → push.
Không thêm thư viện: SDK `@anthropic-ai/sdk` đã có hàm stream (`client.beta.messages.stream`), Node có sẵn `ReadableStream`,
`TextDecoder`, `AbortController`.

- [ ] T1. Hai biến model (không cần DB).
      Test: `ai.module`/factory đọc `AI_MODEL_TURN` (mặc định `claude-haiku-5-5`) và `AI_MODEL_FEEDBACK` (mặc định
      `claude-sonnet-5-5`); lượt TURN gọi model lượt hỏi, FEEDBACK gọi model chấm (FakeAi ghi model nhận được); kiểm tra biến
      môi trường R1: production có model không nằm trong bảng giá → lỗi khởi động, dev → cảnh báo.
      Code: `AiConfig.model` → `modelTurn`, `modelFeedback`; adapter nhận model theo `purpose`; `.env.example` đổi
      `AI_MODEL` thành hai biến. Người dùng tự đổi trong `.env` của mình (không đọc, không sửa `.env`).
- [ ] T2. Migration `ai_usage.latency_first_token_ms` (int, nullable).
      Quy trình như M2/M3: `prisma migrate diff` sinh SQL (chỉ `ALTER TABLE ... ADD COLUMN`, không DELETE), `pg_dump` vào
      `~/sao-luu-interview`, chạy thử trên `interview_thu`, đếm dòng trước/sau khớp, rồi `prisma migrate deploy` lên `interview`.
      Test e2e: cột tồn tại, nullable, dòng cũ giữ nguyên.
- [ ] T3. Bộ đọc JSON dần + nhà cung cấp stream.
      Test (unit): bộ đọc nhận JSON cắt ở mọi vị trí (kể cả giữa `\"`, `\n`, `\uXXXX`), `text` đứng trước hoặc sau `action`,
      khóa `text` xuất hiện trong giá trị chuỗi khác không bị nhầm; `FakeAiProvider.stream` cắt mẩu, độ trễ, lỗi sau mẩu n,
      sai khuôn, treo, nhận tín hiệu hủy; adapter Anthropic với `MessagesApi` giả: chuyển `text_delta` thành mẩu, lấy token
      từ `message_start`/`message_delta`, `stop_reason: refusal` → lỗi, truyền `signal`.
      Code: `AiProvider.streamTurn(req, signal)` trả async iterable các mẩu chữ thô + kết quả cuối (json, model, token);
      `complete()` giữ cho lượt chấm.
- [ ] T4. `AiService.streamTurn`.
      Test (unit): chạm trần → 503 trước khi gọi nhà cung cấp; schema theo lượt (`action.enum` = `allowedActions`); chỉ phát
      chữ của `text`; xong hợp lệ → kết quả `{ action, text }`; sai khuôn → lỗi `AI_INVALID`, không thử lại; nhà cung cấp lỗi
      hoặc quá 30 giây → `AI_UNAVAILABLE`; mỗi lời gọi đã được nhận ghi đúng một dòng `ai_usage` (kể cả lỗi/hủy) có
      `latency_first_token_ms`; log không chứa nội dung. Bỏ `nextTurn` khi T5 xong.
- [ ] T5. API stream (backend).
      Test (e2e, đọc thân SSE bằng supertest): đủ tiêu chí nghiệm thu FR-07 phần API trong spec (`POST /practice-sessions`
      không gọi AI; `/opening` 200 stream/409/404/503; `answers` stream, lỗi trước stream là JSON; AI lỗi sau 2 `delta` không lưu,
      gửi lại được; timeout; client ngắt → hủy; `CLOSING` rồi `/end` → `COMPLETED`; hai `/opening` cùng lúc → một `CONFLICT`;
      người A/B → 404; `/opening` lỗi → trả lượt ngày đúng ngày đã trừ, xóa buổi 0 lượt, `ai_usage` còn; sai khuôn ở `answers`
      → không lưu, có `ai_usage`, lượt ngày không đổi; `DELETE` buổi 0 lượt không trả lượt).
      Code: hàm ghi SSE dùng chung (đặt header, ghi `event:`/`data:`, đóng khi xong, nghe `close` để hủy); `practice.service`
      tách `create` (không AI) và `open`, `answer` nhận `onDelta`; `answer` không còn gọi `finish` khi `CLOSE`.
- [ ] T6. `frontend/src/lib/api.ts`: đọc stream.
      Test (unit, `fetch` giả trả `ReadableStream`): `practiceApi.open`/`answerStream` gọi `onDelta` theo thứ tự, trả `done`;
      sự kiện bị cắt giữa hai mẩu vẫn đọc đúng; mã HTTP lỗi trước stream → `ApiError` như cũ; `error` trong stream →
      `ApiError` có `code`; hủy bằng `AbortSignal`. Test quét "chỉ `api.ts` gọi `fetch`" vẫn xanh.
- [ ] T7. Giao diện phòng luyện.
      Test (unit): "AI đang suy nghĩ" tới `delta` đầu; bong bóng dài dần, `aria-busy`; `done` cập nhật "Câu x/n"; `error` bỏ
      bong bóng dở, giữ câu trả lời, nút "Thử lại"; buổi 0 lượt thì tự gọi `/opening`; `/opening` lỗi thì báo rõ, "Thử lại" tạo buổi mới cùng thiết lập (có thể gặp 429);
      `AI_INVALID` có thông báo riêng, rõ ràng; `CLOSING` thì tự gọi `/end` rồi sang
      trang nhận xét; "Kết thúc" giữa stream hủy stream. Thiết lập buổi: tạo xong chuyển sang phòng luyện (không chờ câu 1).
      Playwright API giả: thêm phản hồi SSE giả, chụp lại 1366/390, so ảnh Stitch màn 13. Playwright backend thật
      (`luong-chinh.that.ts`) chạy với FakeAi stream.
- [ ] T8. Đo và tài liệu.
      Câu SQL P95 (spec Q7) vào tài liệu vận hành, chạy thử trên DB dev; `docs/srs-v2.md` mục 9.1 ghi đã cập nhật spec;
      `docs/lo-trinh.md`, `docs/thiet-ke/danh-sach.md` màn 13 đổi "Một phần" thành "Có"; `/review` toàn bộ nhánh.

Thứ tự: T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8 (T6 làm song song được với T3–T5 vì chỉ cần định dạng sự kiện đã chốt trong spec).
Đề xuất mỗi PR: PR A = T1–T2 (cấu hình, DB), PR B = T3–T5 (backend stream), PR C = T6–T8 (frontend, tài liệu).
