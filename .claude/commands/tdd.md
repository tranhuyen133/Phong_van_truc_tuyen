---
description: Bước 3 — làm một task theo TDD: test đỏ, code xanh
argument-hint: <tinh-nang> <so-task>
---

Bước 3: làm task trong `specs/<tinh-nang>/plan.md` theo TDD. Tham số: `$ARGUMENTS` (tính năng, số task).

1. Đọc spec (phải `Đã duyệt`) và plan. Không có số task thì lấy task `- [ ]` đầu tiên. Nói cho mình: sẽ làm task nào, file nào, vì sao.
2. **Đỏ**: viết test cho các tiêu chí của task.
   - Unit test đặt cạnh code (`*.spec.ts`, Vitest).
   - Cần e2e thì giao cho subagent `tester`.
   - Chạy test, dán kết quả cho mình thấy chúng FAIL, và fail đúng lý do (chưa có code), không phải do test viết sai.
3. **Xanh**: viết code ít nhất để test qua. Không sửa test để cho qua. Nếu test sai thật thì dừng, giải thích, hỏi mình.
4. Chạy `pnpm typecheck` và `pnpm test` toàn bộ. Dán kết quả.
5. Đánh dấu `- [x]` cho task trong plan.md.
6. Báo cáo theo CLAUDE.md: file đã sửa, luồng dữ liệu, cách tự kiểm tra, khái niệm mới (ví dụ đời thường), rồi hỏi mình 2 câu kiểm tra hiểu biết.
7. Dừng. Chưa commit (đó là việc của `/dong-goi`). Gợi ý tiếp: `/refactor` nếu code còn rối, hoặc `/review`.
