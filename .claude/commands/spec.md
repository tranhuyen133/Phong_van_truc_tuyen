---
description: Bước 1 — viết đặc tả cho một tính năng (chưa code)
argument-hint: <tinh-nang>  ví dụ: buoi-luyen-ai
---

Bước 1 của quy trình trong CLAUDE.md: viết spec cho tính năng `$ARGUMENTS`.

1. Nếu `$ARGUMENTS` trống: hỏi tên tính năng (dạng `chu-thuong-gach-noi`) rồi dừng.
2. Nếu `specs/$ARGUMENTS/spec.md` đã có: đọc nó, hỏi mình muốn sửa phần nào, không ghi đè.
3. Giao cho subagent `spec-writer` viết `specs/$ARGUMENTS/spec.md`, kèm những gì mình đã nói về tính năng này trong cuộc trò chuyện.
4. Đọc lại spec nó viết, tóm tắt cho mình: mục tiêu, phạm vi, số tiêu chí nghiệm thu, các câu hỏi mở.
5. Dừng. Không code, không viết test. Nhắc mình: duyệt bằng cách sửa dòng `Trạng thái: Nháp` thành `Trạng thái: Đã duyệt`, rồi chạy `/plan $ARGUMENTS`.
