---
description: Bước 5 — review diff theo checklist, chỉ báo cáo, không sửa
argument-hint: [phạm vi]  mặc định: main...HEAD cộng thay đổi chưa commit
---

Bước 5: review.

1. Giao cho subagent `reviewer`, phạm vi: `$ARGUMENTS` (trống = `git diff main...HEAD` cộng thay đổi chưa commit).
2. Trình bày lại báo cáo của nó cho mình: bảng checklist (đúng spec, bảo mật, dữ liệu cá nhân, chi phí AI, đủ test, chất lượng) và danh sách vấn đề từ nặng tới nhẹ.
3. Không sửa gì. Có vấn đề thì gợi ý mình chạy `/fix <mô tả vấn đề>`; không có thì gợi ý `/dong-goi`.
