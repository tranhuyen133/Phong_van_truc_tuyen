---
description: Bước cuối — chạy toàn bộ kiểm tra, commit, ghi docs/nhat-ky.md (không push)
argument-hint: [ghi chú thêm cho commit]
---

Bước cuối (quy tắc 3 trong CLAUDE.md): đóng gói task vừa xong.

1. Chạy `pnpm typecheck`, `pnpm lint`, `pnpm test`. Có lỗi nào: dừng, dán lỗi, gợi ý `/fix`. Không commit khi đỏ.
2. `git status` và `git diff`: liệt kê file sẽ commit. Không đưa vào: `.env`, khóa API, file build, file không liên quan tới task. Có file lạ thì hỏi mình.
3. Ghi một mục vào `docs/nhat-ky.md` dưới ngày hôm nay: việc đã làm, file đã sửa, kết quả test (số test qua).
4. Commit với thông điệp dạng `feat|fix|refactor|test|docs|chore(<phạm vi>): <mô tả tiếng Việt>`, thêm `$ARGUMENTS` nếu có.
5. KHÔNG push, KHÔNG deploy. Báo mã commit và hỏi mình có muốn push không (quy tắc 4).
