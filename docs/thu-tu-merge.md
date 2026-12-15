# Thứ tự merge các PR xếp chồng (stacked)

Các nhánh dưới đây tách nối tiếp nhau vì PR trước chưa merge. **Merge đúng thứ tự từ trên xuống.**
Sau khi merge một PR vào `main`, đổi base của PR kế tiếp sang `main` trên GitHub (GitHub tự làm khi xóa nhánh đã merge,
nếu không thì sửa tay ở nút "Edit" cạnh tiêu đề PR). Không rebase bằng `--force`.

| Thứ tự | Nhánh | Tách từ | Nội dung | Base khi tạo PR |
|---|---|---|---|---|
| 1 | `feat/don-dep-huong-cu` | `main` (`91b1e11`) | PR 1 dọn dẹp: T1–T4 vai trò trên `users.role` | `main` |
| 2 | `feat/don-dep-xoa-bang` | `feat/don-dep-huong-cu` | PR 2 dọn dẹp: T5 (M2), T6 (M3) ⚠️ xóa bảng | `feat/don-dep-huong-cu` |
| 3 | `feat/don-dep-seed` | `feat/don-dep-xoa-bang` | PR 3 dọn dẹp: T7 seed mới | `feat/don-dep-xoa-bang` |
| 4 | `feat/don-dep-xoa-du-lieu` | `feat/don-dep-seed` | PR 4 dọn dẹp: T8–T10 job xóa dữ liệu quá hạn, `/health` | `feat/don-dep-seed` |
| 5 | `feat/e2e-backend-that` | `feat/don-dep-xoa-du-lieu` | Playwright với backend thật cho luồng chính, job CI | `feat/don-dep-xoa-du-lieu` |
| 6 | `feat/man-47-trang-loi` | `feat/e2e-backend-that` | Màn 47: trang 404 và trang lỗi chung | `feat/e2e-backend-that` |
| 7 | `feat/doi-ten-giao-dien` | `feat/man-47-trang-loi` | Đổi tên giao diện sang "Luyện phỏng vấn với AI" | `feat/man-47-trang-loi` |
| 8 | `docs/sua-danh-sach-man` | `feat/doi-ten-giao-dien` | Sửa danh-sach.md (ô thừa, màn 15, 47, 51), lộ trình | `feat/doi-ten-giao-dien` |
| 9 | `fix/sau-review` | `docs/sua-danh-sach-man` | Sửa sau review gộp: test tiến bộ đỏ ngẫu nhiên, seed chỉ tạo demo ở development/test, mock e2e, tiêu chí 12 | `docs/sua-danh-sach-man` (sau khi PR gộp merge: `main`) |
| 10 | `spec/fr07-stream` | `docs/sua-danh-sach-man` | Spec FR-07 stream + kế hoạch, câu hỏi mở 6–8 đã chốt; chưa có code | `main`, sau khi PR 9 merge (cập nhật nhánh bằng merge từ `main`, không rebase) |

**Cập nhật 2026-12-15:** người dùng chọn merge PR 1–8 bằng **một PR gộp** `main...docs/sua-danh-sach-man`. Hai nhánh 9 và 10
cùng tách từ `docs/sua-danh-sach-man` (song song, không chồng lên nhau).
| 9 | `spec/fr07-stream` | `docs/sua-danh-sach-man` | Spec cập nhật FR-07 (stream) và kế hoạch, **chờ duyệt**, chưa có code | `docs/sua-danh-sach-man` |

Lưu ý khi merge PR có migration (PR 2): DB dev đã áp M2/M3 (xem `docs/nhat-ky.md`). DB khác (CI, máy mới) tự áp bằng
`prisma migrate deploy`; nếu có DB production, làm lại quy trình sao lưu ở `specs/don-dep-huong-cu/spec.md` mục 6 trước.
