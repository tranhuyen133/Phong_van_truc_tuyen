# Nhật ký công việc

Mỗi task: ngày, việc đã làm, file đã sửa, kết quả test.

## 2026-12-11
- Thêm SRS: `docs/srs.docx`, `docs/srs.md`, `docs/images/`; nhận xét ở `docs/srs-review.md`.
- Viết lại `CLAUDE.md` theo hướng mới: luyện phỏng vấn với AI cho người tìm việc.
- Test: không chạy (chỉ sửa tài liệu).
- Gỡ `backend/tsconfig.build.tsbuildinfo` khỏi git, thêm `*.tsbuildinfo` vào `.gitignore` (file build tự sinh).
- Dựng harness: `.claude/settings.json` (quyền, chặn đọc .env, hook), `.claude/hooks/check-after-edit.sh`,
  3 subagent (`spec-writer`, `reviewer`, `tester`), 7 lệnh tắt, cập nhật CI.
  Thêm script `typecheck` cho backend và frontend (trước đó `pnpm typecheck` bị lỗi vì thiếu script).
  Test: lint qua, typecheck qua, 10/10 test qua. Hook đã thử bằng dữ liệu giả: bắt được lỗi kiểu và test đỏ.
