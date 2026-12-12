# Kế hoạch: Trang giới thiệu

Spec: `specs/trang-gioi-thieu/spec.md` (đã duyệt 2026-12-13). Mỗi task: test trước (đỏ) → code (xanh) → chạy toàn bộ test → commit → nhật ký.

- [x] T1. Frontend (unit): trang `/` (`features/gioi-thieu/`: thanh trên có nút đổi theo đăng nhập, hero + khung phòng luyện
      tĩnh, 3 thẻ, 3 bước, dữ liệu của bạn, hỏi đáp `<details>`, kêu gọi cuối, chân trang); trang `/chinh-sach-du-lieu`;
      link chính sách ở trang đăng ký và hộp đồng ý dữ liệu; meta + ảnh xem trước (màu đọc từ token trong `globals.css`).
      Email liên hệ từ `NEXT_PUBLIC_LIEN_HE_EMAIL` (chưa có thì ghi "đang cập nhật").
- [x] T2. Playwright 1366/390 (`/`, `/chinh-sach-du-lieu`, đã đăng nhập), so ảnh Stitch `luyen-ai/trang-gioi-thieu`;
      tài liệu (`danh-sach.md`, `he-thong-thiet-ke.md`, `lo-trinh.md` nếu cần, nhật ký).
