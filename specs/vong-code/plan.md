# Kế hoạch: Vòng code cho IT

Spec: `specs/vong-code/spec.md` (đã duyệt 2026-12-15). Mỗi task: test trước (đỏ) → code (xanh) → chạy toàn bộ test → commit → nhật ký.

Quyết định khi lập kế hoạch (của mình, ghi lại để bạn kiểm):
- Runner đặt trong `backend/src/runner/` với điểm vào riêng `runner-main.ts` (không import vào `AppModule`), thay cho thư mục
  `runner/` ở gốc: dùng lại tsconfig/vitest/lint của backend; script gốc `dev:runner` đã trỏ sẵn tới `backend runner:dev`.
  Vẫn là tiến trình riêng, chỉ tiến trình này gọi Docker.
- Image sandbox dựng bằng script `backend/scripts/dung-sandbox.sh` (tag `interview-sandbox-python:1`, `interview-sandbox-node:1`)
  thay cho profile docker compose (compose dành cho dịch vụ chạy lâu, image sandbox chỉ chạy từng lần).
- Code đưa vào container bằng tham số (`python3 -c`, `node -e`), input qua stdin: không cần ghi file, giữ được `--read-only`.
- So sánh output với kết quả mong đợi làm ở backend (runner chỉ chạy và trả output thô, không biết đáp án).

- [x] T1. Runner + sandbox: tham số `docker run` (thuần, unit), hàng đợi 2 lượt + chờ 20 giây (unit), máy chủ HTTP `127.0.0.1`
      có khóa `RUNNER_SECRET` (unit, bộ chạy giả), chạy thật trên Docker (`test:sandbox`: vòng lặp vô hạn, mạng, ghi file,
      `/etc/shadow`, fork bomb, 1 GB RAM, in 10 MB); job CI `sandbox`.
- [x] T2. DB (migration mới: `mode`, `question_id`, `code_language`, `questions.track_slugs/levels/active`, `code_runs`,
      `rubric_criteria.applies_to`), 12 đề mẫu, `RunnerClient` + `FakeRunner`, API `runs`/`submit`, so sánh output (e2e).
- [ ] T3. AI hỏi về code sau khi nộp, chấm theo tiêu chí CODE, nhận xét có khối bài nộp; xóa buổi xóa `code_runs` (e2e).
- [ ] T4. Frontend: chọn "Vòng code", phòng code (CodeMirror 6, 3 tab trên điện thoại, đồng hồ 45 phút tự nộp), nhận xét;
      unit + Playwright 1366/390, so ảnh màn 35.

Ghi chú khi làm T2 (quyết định nhỏ của mình):
- Đề của buổi lấy qua route riêng `GET /practice-sessions/:id/problem` thay cho thêm `problem` vào `GET /practice-sessions/:id`:
  không đụng phần chi tiết buổi mà PR C của FR-07 đang sửa; `GET /practice-sessions/:id` chỉ thêm `mode`, `codeLanguage`.
- Thêm cột `test_cases.sort_order` (cùng migration): id là uuid nên không giữ được thứ tự test.
- `RUNNER_SECRET` thành biến bắt buộc ở production (env-check, smoke test), giống `AI_API_KEY`; dev/test thiếu thì runner giả.
- Chạy và nộp dùng chung khóa buổi với lượt AI: hai lần nộp cùng lúc → một 200, một 409.
