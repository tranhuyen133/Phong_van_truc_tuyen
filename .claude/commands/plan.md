---
description: Bước 2 — chia spec đã duyệt thành các task nhỏ (chưa code)
argument-hint: <tinh-nang>
---

Bước 2: lập kế hoạch cho `$ARGUMENTS`.

1. Đọc `specs/$ARGUMENTS/spec.md`. Nếu không có, hoặc dòng trạng thái chưa phải `Trạng thái: Đã duyệt`: báo lại và dừng (quy tắc 1 trong CLAUDE.md).
2. Đọc code liên quan để biết dùng lại được gì.
3. Viết `specs/$ARGUMENTS/plan.md` gồm các task đánh số, mỗi task:
   - làm xong trong khoảng 30–90 phút, chạy test độc lập được;
   - ghi: mục tiêu, file sẽ tạo/sửa, tiêu chí nghiệm thu nào của spec nó phủ, test sẽ viết (unit hay e2e);
   - ô `- [ ]` để đánh dấu khi xong.
   Thứ tự: dữ liệu (migration) -> backend -> frontend. Ghi rõ task nào cần thêm thư viện lớn (phải hỏi mình trước).
4. Trình bày kế hoạch, giải thích vì sao chia như vậy. Dừng. Không code.
5. Nhắc mình: bắt đầu bằng `/tdd $ARGUMENTS 1`.
