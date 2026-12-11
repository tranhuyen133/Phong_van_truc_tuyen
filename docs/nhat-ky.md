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
- Push nhánh `feat/t06-auth` lên GitHub.
- Viết `docs/lo-trinh.md` (7 tính năng theo thứ tự) và spec nháp `specs/buoi-luyen-chu/spec.md`. Chờ duyệt, chưa code.
- Chốt: bản đầu cho dân IT. Ghi vào CLAUDE.md và câu hỏi mở số 1 của spec.
- Viết `docs/srs-v2.md` (subagent `spec-writer`, Nháp): 25 FR bản đầu + 7 FR giai đoạn sau, 26 NFR.
  Đã chốt: lượt AI stream, P95 tới chữ đầu tiên < 1,5 giây; Claude Haiku 5.5 hỏi, Sonnet 5.5 chấm (≈ 0,031 USD/buổi);
  trần 20 USD/tháng; 3 buổi/ngày; giữ 180 ngày; `JOB_SEEKER`; từ 16 tuổi; xác minh email; xóa tài khoản.
  Còn mở: pháp lý Nghị định 13, vị trí máy chủ, nhà cung cấp SMTP.
- Rút hệ thống thiết kế từ Stitch (51 màn hình) vào `docs/he-thong-thiet-ke.md`; chốt 10 quy tắc thống nhất (L1–L10);
  ghi 5 chỗ nội dung thiết kế lệch SRS (thang /100, hạn mức theo tháng…). Ảnh tự chụp từ HTML Stitch,
  giữ 14 ảnh bản đầu trong `docs/thiet-ke/`.
- `CLAUDE.md`: thêm mục "Giao diện"; đổi lệnh `/ship` → `/dong-goi` (trùng lệnh có sẵn của Claude Code sẽ push).
  `.claude/settings.json`: chặn đọc từng file `.env.*` cụ thể để đọc được `.env.example`.
  Test: typecheck qua, lint qua, 10/10 test qua (chỉ sửa tài liệu và cấu hình).
- So sánh nhà cung cấp giọng nói (STT/TTS streaming) và chốt chiến lược chi phí trong `docs/srs-v2.md`:
  bản đầu chỉ trả tiền Claude, giữ Sonnet 5.5 chấm, Anthropic nạp trước và tắt tự nạp (NFR-09a);
  giai đoạn giọng nói thử phương án B (ElevenLabs STT + Google Chirp 3 HD TTS, ≈ 0,16 USD/buổi 20 phút),
  dự phòng A (Google cả hai, ≈ 0,28 USD). Test: typecheck qua, lint qua, 10/10 test qua (chỉ sửa tài liệu).
- Đối chiếu lại Stitch qua MCP (`list_screens`, `download_file`): vẫn 51 màn, không mới/đổi/xóa; token không đổi.
  34 màn lớn so từng byte: giống hệt; 16 màn nhỏ không so byte được (MCP trả thẳng vào hội thoại), màn 22 vượt giới hạn 16 MB.
  14 ảnh bản đầu chụp lại trùng khít từng điểm ảnh, không thay ảnh. Ghi chú vào `docs/he-thong-thiet-ke.md`.
