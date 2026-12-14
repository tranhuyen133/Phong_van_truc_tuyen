---
description: Sửa một lỗi (bug, test đỏ, vấn đề từ review): tái hiện bằng test trước, rồi mới sửa
argument-hint: <mô tả lỗi hoặc số vấn đề trong review>
---

Sửa lỗi: `$ARGUMENTS`.

1. Hiểu lỗi: đọc mô tả, log, test đang đỏ. Nói cho mình nguyên nhân gốc bạn nghĩ là gì và vì sao (chưa sửa).
2. **Tái hiện**: viết (hoặc chỉ ra) một test thể hiện đúng lỗi. Chạy, cho mình thấy nó FAIL.
3. Sửa nguyên nhân gốc, không vá triệu chứng. Không sửa hay tắt test để cho qua.
4. Chạy `pnpm typecheck` và `pnpm test` toàn bộ. Dán kết quả.
5. Báo cáo: nguyên nhân, file đã sửa, test chứng minh đã hết lỗi. Hỏi mình 2 câu kiểm tra hiểu biết. Không commit.
