# Kế hoạch: FR-07 stream lượt AI

Spec: `specs/buoi-luyen-chu/spec.md`, mục "Stream lượt AI (FR-07)" và các phần ghi "(FR-07)". **Đã duyệt 2026-12-15**
(Q1 chọn giao thức chữ (b); `/opening`, `/end` gọi lại an toàn; lượt hỏi 30 giây tổng, 10 giây chữ đầu, SDK không tự thử lại).
Câu hỏi mở 8 (chạy thử Haiku bằng khóa thật) **không** nằm trong task nào: chỉ làm khi người dùng ngồi ở máy và tự đặt khóa.

Mỗi task: test trước (đỏ) → code (xanh) → typecheck, lint, test, e2e backend, Playwright → commit → `docs/nhat-ky.md` → push.
Không thêm thư viện: SDK `@anthropic-ai/sdk` đã có hàm stream (`client.beta.messages.stream`), Node có sẵn `ReadableStream`,
`TextDecoder`, `AbortController`.

Ba PR **tuần tự, không xếp chồng**: PR A merge vào `main` xong mới tách nhánh PR B từ `main`; PR C cũng vậy.

## PR A: cấu hình và dữ liệu (nhánh `feat/fr07-a-cau-hinh`)
- [x] T1. Hai biến model (không cần DB).
      Test: cấu hình đọc `AI_MODEL_TURN` (mặc định `claude-haiku-5-5`) và `AI_MODEL_FEEDBACK` (mặc định `claude-sonnet-5-5`),
      `AI_MODEL` không còn được đọc; lượt TURN gọi nhà cung cấp với model lượt hỏi, FEEDBACK với model chấm; kiểm tra biến môi
      trường (R1): production có model không nằm trong bảng giá → lỗi khởi động, dev → cảnh báo.
      Code: `AiConfig.model` → `models.turn`, `models.feedback` (`backend/src/ai/ai-config.ts`, hàm thuần dùng chung với
      env-check); adapter nhận model theo `purpose`; `.env.example` đổi `AI_MODEL`
      thành hai biến. Người dùng tự đổi trong `.env` của mình (không đọc, không sửa `.env`).
- [x] T2. Migration `ai_usage.latency_first_token_ms` (int, nullable).
      Quy trình như M2/M3: `prisma migrate diff` sinh SQL (chỉ `ALTER TABLE ... ADD COLUMN`, không DELETE), `pg_dump` vào
      `~/sao-luu-interview`, chạy thử trên `interview_thu`, đếm dòng trước/sau khớp, rồi `prisma migrate deploy` lên `interview`.
      Test e2e: cột tồn tại, nullable, dòng cũ giữ nguyên.

## PR B: backend stream (nhánh tách từ `main` sau khi PR A merge)
- [x] T3. Bộ tách dòng `ACTION` + nhà cung cấp stream.
      Test (unit): bộ tách nhận chữ cắt ở mọi vị trí (kể cả giữa `ACTION:`), `\r\n`, khoảng trắng quanh `:`; chữ trước dòng
      `ACTION`, dòng đầu quá 40 ký tự, hành động lạ hoặc không trong danh sách của lượt, không có chữ sau dòng đầu → sai khuôn;
      dòng `ACTION` không lọt ra phần chữ. `FakeAiProvider.streamTurn`: kịch bản theo giao thức (b), cắt mẩu, độ trễ, lỗi sau mẩu n,
      dòng đầu sai, treo trước chữ đầu, treo giữa chừng, nhận tín hiệu hủy. Adapter Anthropic với `MessagesApi` giả: chuyển
      `text_delta` thành mẩu, lấy token từ `message_start`/`message_delta`, `refusal` → lỗi, truyền `signal`, `maxRetries: 0`.
      Code: `AiProvider.streamTurn(req, signal)` (async iterable mẩu chữ + kết quả cuối); `complete()` giữ cho lượt chấm;
      prompt lượt hỏi đổi sang giao thức (b), liệt kê hành động cho phép của lượt.
- [x] T4. `AiService.streamTurn`.
      Test (unit, đồng hồ giả): chạm trần → 503 trước khi gọi; chỉ phát phần chữ; xong hợp lệ → `{ action, text }`; sai khuôn
      → `AI_INVALID`, không thử lại; lỗi nhà cung cấp, quá 10 giây chưa có chữ đầu, quá 30 giây cả lượt → `AI_UNAVAILABLE` và
      hủy lời gọi; mỗi lời gọi đã được nhận ghi đúng một dòng `ai_usage` (kể cả lỗi/hủy) có `latency_first_token_ms`; log không
      chứa nội dung. (Bỏ `nextTurn`: dời sang PR C, xem T7a.)
- [x] T5. API stream + gọi lại an toàn.
      **Giữ main không hỏng giữa PR B và PR C (chốt 2026-12-15, cách A):** luồng cũ chạy song song cho giao diện hiện tại.
      `answers` có `Accept: text/event-stream` thì stream, không có thì JSON như cũ (gồm tự kết thúc khi `CLOSE`);
      `/opening` là route mới; `POST /practice-sessions?opening=later` không gọi AI, không có tham số thì như cũ (gọi
      `nextTurn`). Mọi code tạm gắn chú thích `TAM-FR07: xóa ở PR C`. 142 test e2e cũ phải giữ nguyên và xanh. Các tiêu chí
      bên dưới áp cho luồng mới (`?opening=later`, `Accept: text/event-stream`).
      Commit đầu của T5 (review T3+T4): Nhẹ 1 (`return()` iterator nhà cung cấp khi dừng), Nhẹ 2 (stop_reason khác `end_turn`
      ngoài `refusal` → sai khuôn), Nhẹ 4 (test AiService: `max_tokens` → AI_INVALID, refusal → AI_UNAVAILABLE, hủy khi bên gọi
      đang dừng ở `yield`, 10 giây khi mới có mẩu thô), Nhẹ 5 (signal đã hủy → CANCELLED, không gọi nhà cung cấp).
      Nhẹ 10: hàm ghi SSE luôn đọc generator bằng `for await` và truyền signal từ sự kiện `close`; có test e2e: client đóng kết
      nối giữa chừng vẫn có đúng một dòng `ai_usage`.
      Test (e2e, đọc thân SSE bằng supertest): đủ tiêu chí API của FR-07 trong spec, gồm: `POST /practice-sessions` không gọi AI;
      `/opening` 200 stream / 404 / 409 / 503; gọi lại `/opening` khi đã có câu đầu → trả lại lượt đó, không gọi AI; hai
      `/opening` cùng lúc → một 409; `answers` khi đang có lời gọi dở → 409; `answers` stream, lỗi trước stream là JSON; AI lỗi
      sau 2 `delta` không lưu, gửi lại được; giới hạn 10 giây / 30 giây; client ngắt → hủy; `/opening` lỗi → trả lượt ngày, xóa
      buổi 0 lượt, `ai_usage` còn; sai khuôn ở `answers` → không lưu, có `ai_usage`, lượt ngày không đổi; `DELETE` buổi 0 lượt
      không trả lượt; `CLOSING` rồi `/end` → `COMPLETED`; `/end` lần hai → 200 cùng kết quả, không gọi AI; hai `/end` cùng lúc
      → một 409, một lời gọi chấm; người A/B → 404.
      Code: hàm ghi SSE dùng chung (header, `event:`/`data:`, đóng khi xong, nghe `close` để hủy); khóa theo buổi trong bộ nhớ
      cho `/opening`, `answers`, chấm ở `/end`; `practice.service` tách `create` (không AI) và `open`; `answer` nhận `onDelta`,
      không còn gọi `finish` khi `CLOSE`; `end` trả kết quả có sẵn khi buổi đã kết thúc.
      Review T5 (2026-12-15): (1) đọc buổi → lấy khóa → **đọc lại**; `/end` thấy buổi đã kết thúc thì trả kết quả có sẵn,
      `answers`/`/opening` thấy trạng thái hoặc lượt cuối đã đổi thì 409, không gọi AI; (2) nhánh JSON cũ (TAM-FR07) lấy cùng
      khóa; (3) ghi header SSE nằm trong `try`, generator luôn được đọc tới hết (khóa luôn được nhả); (5) `answers` trước khi
      có câu đầu → 409 "Câu hỏi đầu đang được tạo…"; `/end` gặp khóa → thông báo chung (không nói "Đang chấm").
      **Hạn chế đã biết (lỗi 4, chấp nhận):** `/opening` lỗi trả lượt ngày theo `vnDay(startedAt)`; lượt đã trừ theo `vnDay()`
      lúc tạo buổi. Buổi tạo sát 0h (giờ VN) có thể trả lượt vào ngày kế bên (lệch tối đa vài mili giây, một lượt).

## PR C: frontend và tài liệu (nhánh tách từ `main` sau khi PR B merge)
- [ ] T6. `frontend/src/lib/api.ts`: đọc stream.
      Test (unit, `fetch` giả trả `ReadableStream`): `practiceApi.open` / `answerStream` gọi `onDelta` theo thứ tự, trả `done`
      (có `text`); sự kiện bị cắt giữa hai mẩu vẫn đọc đúng; mã HTTP lỗi trước stream → `ApiError` như cũ (giữ 409); `error`
      trong stream → `ApiError` có `code`; hủy bằng `AbortSignal`. Test quét "chỉ `api.ts` gọi `fetch`" vẫn xanh.
- [ ] T7. Giao diện phòng luyện.
      Test (unit): "AI đang suy nghĩ" tới `delta` đầu; bong bóng dài dần, `aria-busy`; `done` thay bong bóng bằng `text` đã lưu,
      cập nhật "Câu x/n"; `error` bỏ bong bóng dở, giữ câu trả lời, nút "Thử lại", `AI_INVALID` có thông báo riêng rõ ràng;
      buổi 0 lượt thì tự gọi `/opening`; `/opening` lỗi thì báo rõ, "Thử lại" tạo buổi mới cùng thiết lập (có thể 429); 409 thì
      đợi rồi tải lại; `CLOSING` thì tự gọi `/end` rồi sang trang nhận xét; **mở lại trang khi lượt cuối là `CLOSING`, buổi
      `IN_PROGRESS` → tự gọi `/end`**; "Kết thúc" giữa stream hủy stream. Thiết lập buổi: tạo xong chuyển sang phòng luyện.
      409 ở `answers` khi buổi chưa có câu đầu ("Câu hỏi đầu đang được tạo") → đợi rồi tải lại buổi (không gợi ý "Kết thúc").
      "Kết thúc" giữa stream: `/end` có thể 409 vì khóa chưa nhả kịp → đợi rồi gọi `/end` lại.
      Playwright API giả: phản hồi SSE giả, ca mở lại trang có `CLOSING` chưa chấm, chụp lại 1366/390, so ảnh Stitch màn 13.
      Playwright backend thật (`luong-chinh.that.ts`) chạy với FakeAi stream.
- [ ] T7a. Xóa luồng cũ (sau T7, khi giao diện đã chuyển sang stream; trước khi merge PR C).
      Bỏ `nextTurn`, `buildTurnPrompt`, `TURN_SCHEMA`, `parseTurn` và nhánh JSON của `answers`; `POST /practice-sessions` luôn
      không gọi AI (bỏ tham số `opening=later`, frontend thôi gửi). Test e2e cũ của luồng JSON chuyển sang luồng stream hoặc
      xóa, ghi bảng "test cũ / test mới / điều kiểm" vào commit. **Tiêu chí: `grep -rn "TAM-FR07" backend frontend` ra 0 dòng.**
- [ ] T8. Đo và tài liệu.
      Câu SQL P95 (spec Q7) vào tài liệu vận hành, chạy thử trên DB dev; `docs/srs-v2.md` mục 9.1 ghi đã cập nhật spec;
      `docs/lo-trinh.md`, `docs/thiet-ke/danh-sach.md` màn 13 đổi "Một phần" thành "Có"; `/review` toàn bộ thay đổi FR-07.
