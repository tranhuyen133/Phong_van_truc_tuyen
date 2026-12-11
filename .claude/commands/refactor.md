---
description: Bước 4 — dọn code vừa viết, giữ nguyên hành vi, test vẫn xanh
argument-hint: [file hoặc thư mục]  mặc định: các file đang thay đổi
---

Bước 4: refactor. Phạm vi: `$ARGUMENTS` (trống = các file trong `git diff` và `git diff --cached`).

1. Chạy `pnpm test`. Nếu đang đỏ: dừng, nói mình dùng `/fix` trước. Refactor chỉ làm khi test xanh.
2. Liệt kê chỗ muốn dọn và lý do: trùng lặp, hàm dài, tên khó hiểu, kiểu `any`, logic đặt sai lớp. Không thêm tính năng, không đổi API hay hành vi.
3. Sửa từng chỗ nhỏ một; sau mỗi chỗ chạy test liên quan.
4. Cuối cùng chạy `pnpm typecheck`, `pnpm lint`, `pnpm test`. Dán kết quả.
5. Báo cáo: trước/sau của từng chỗ, vì sao dễ đọc hơn. Hỏi mình 2 câu kiểm tra hiểu biết. Không commit.
