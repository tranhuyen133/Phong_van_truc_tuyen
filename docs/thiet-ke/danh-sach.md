# Danh sách màn hình thiết kế (Stitch)

Nguồn: Stitch project "InterviewHub Vietnam Web Platform" (`1885114863245575944`), tải ngày 2026-12-11.

- Ảnh: `docs/thiet-ke/<nhom>/<ten-man>.png`; HTML gốc: `docs/thiet-ke/<nhom>/html/<ten-man>.html`.
- HTML gốc chỉ để tra cứu (màu, khoảng cách, nội dung). Không dán vào `frontend/`; dựng bằng component trong `frontend/src/components/ui/`.
- Hình minh họa trong HTML trỏ tới link ngoài của Google, có thể không hiện; xem `docs/he-thong-thiet-ke.md` (đầu tài liệu).
- Route là dự kiến, chốt khi viết spec từng tính năng. Nhóm `doanh-nghiep`, `quan-tri` thuộc hướng cũ; đối chiếu `docs/srs-v2.md` trước khi dựng.

| # | Tên màn | Nhóm | Kích thước | Ảnh | HTML | Route dự kiến | Đã dựng |
|---|---|---|---|---|---|---|---|
| 1 | Đăng nhập | tai-khoan | 1440x1024 | [dang-nhap.png](tai-khoan/dang-nhap.png) | [html](tai-khoan/html/dang-nhap.html) | `/dang-nhap` | Có (`giao-dien-tai-khoan`) |
| 2 | Đăng ký | tai-khoan | 1280x1024 | [dang-ky.png](tai-khoan/dang-ky.png) | [html](tai-khoan/html/dang-ky.html) | `/dang-ky` | Có (`giao-dien-tai-khoan`) |
| 3 | Xác thực email | tai-khoan | 1280x1024 | [xac-thuc-email.png](tai-khoan/xac-thuc-email.png) | [html](tai-khoan/html/xac-thuc-email.html) | `/xac-thuc-email` | Có (`giao-dien-tai-khoan`) |
| 4 | Quên mật khẩu | tai-khoan | 1280x1024 | [quen-mat-khau.png](tai-khoan/quen-mat-khau.png) | [html](tai-khoan/html/quen-mat-khau.html) | `/quen-mat-khau` | Có (`giao-dien-tai-khoan`) |
| 5 | Đặt lại mật khẩu | tai-khoan | 1280x1024 | [dat-lai-mat-khau.png](tai-khoan/dat-lai-mat-khau.png) | [html](tai-khoan/html/dat-lai-mat-khau.html) | `/dat-lai-mat-khau` | Có (`giao-dien-tai-khoan`) |
| 6 | Bật xác thực 2 lớp (2FA) | tai-khoan | 1280x1024 | [bat-xac-thuc-2-lop.png](tai-khoan/bat-xac-thuc-2-lop.png) | [html](tai-khoan/html/bat-xac-thuc-2-lop.html) | `/tai-khoan/bao-mat/2fa` | |
| 7 | Nhập mã 2FA khi đăng nhập | tai-khoan | 1280x1024 | [nhap-ma-2fa.png](tai-khoan/nhap-ma-2fa.png) | [html](tai-khoan/html/nhap-ma-2fa.html) | `/dang-nhap/2fa` | |
| 8 | Tài khoản của tôi | tai-khoan | 1280x1813 | [tai-khoan-cua-toi.png](tai-khoan/tai-khoan-cua-toi.png) | [html](tai-khoan/html/tai-khoan-cua-toi.html) | `/tai-khoan` | Có (`giao-dien-tai-khoan`) |
| 9 | Tham gia tổ chức | tai-khoan | 1280x1024 | [tham-gia-to-chuc.png](tai-khoan/tham-gia-to-chuc.png) | [html](tai-khoan/html/tham-gia-to-chuc.html) | `/tham-gia/[ma] (hướng cũ)` | |
| 10 | Trang giới thiệu | luyen-ai | 1280x2234 | [trang-gioi-thieu.png](luyen-ai/trang-gioi-thieu.png) | [html](luyen-ai/html/trang-gioi-thieu.html) | `/` | Có, nội dung viết lại cho người tìm việc (`trang-gioi-thieu`) |
| 11 | Trang chủ người tìm việc | luyen-ai | 1280x1390 | [trang-chu-nguoi-tim-viec.png](luyen-ai/trang-chu-nguoi-tim-viec.png) | [html](luyen-ai/html/trang-chu-nguoi-tim-viec.html) | `/trang-chu` | Có (`buoi-luyen-chu`) |
| 12 | Thiết lập buổi luyện với AI | luyen-ai | 1280x1175 | [thiet-lap-buoi-luyen-voi-ai.png](luyen-ai/thiet-lap-buoi-luyen-voi-ai.png) | [html](luyen-ai/html/thiet-lap-buoi-luyen-voi-ai.html) | `/luyen-tap/thiet-lap` | Có, rút gọn (`buoi-luyen-chu`) |
| 13 | Luyện phỏng vấn với AI | luyen-ai | 1280x1024 | [luyen-phong-van-voi-ai.png](luyen-ai/luyen-phong-van-voi-ai.png) | [html](luyen-ai/html/luyen-phong-van-voi-ai.html) | `/luyen-tap/[id]` | Một phần: phòng luyện dạng chữ `/luyen-tap/[id]` (`buoi-luyen-chu`); giọng nói chưa làm |
| 14 | Nhận xét buổi luyện với AI | luyen-ai | 1280x2099 | [nhan-xet-buoi-luyen-voi-ai.png](luyen-ai/nhan-xet-buoi-luyen-voi-ai.png) | [html](luyen-ai/html/nhan-xet-buoi-luyen-voi-ai.html) | `/luyen-tap/[id]/nhan-xet` | Có, bỏ phần giọng nói/code (`buoi-luyen-chu`) |
| 15 | Tiến bộ | luyen-ai | 1280x1756 | [tien-bo.png](luyen-ai/tien-bo.png) | [html](luyen-ai/html/tien-bo.html) | `/tien-bo` | Có (`tien-bo`) |
| 16 | CV của tôi | cv | 1280x1223 | [cv-cua-toi.png](cv/cv-cua-toi.png) | [html](cv/html/cv-cua-toi.html) | `/cv` | |
| 17 | Soạn CV | cv | 1280x1251 | [soan-cv.png](cv/soan-cv.png) | [html](cv/html/soan-cv.html) | `/cv/[id]/soan` | |
| 18 | Chấm CV | cv | 1280x1422 | [cham-cv.png](cv/cham-cv.png) | [html](cv/html/cham-cv.html) | `/cv/[id]/cham` | |
| 19 | Kiểm tra thông tin AI tách từ CV | cv | 1280x2568 | [kiem-tra-thong-tin-ai-tach-tu-cv.png](cv/kiem-tra-thong-tin-ai-tach-tu-cv.png) | [html](cv/html/kiem-tra-thong-tin-ai-tach-tu-cv.html) | `/cv/[id]/kiem-tra` | |
| 20 | Tạo thư xin việc | cv | 1280x1097 | [tao-thu-xin-viec.png](cv/tao-thu-xin-viec.png) | [html](cv/html/tao-thu-xin-viec.html) | `/thu-xin-viec/tao` | |
| 21 | Gói dịch vụ | thanh-toan | 1280x1696 | [goi-dich-vu.png](thanh-toan/goi-dich-vu.png) | [html](thanh-toan/html/goi-dich-vu.html) | `/goi-dich-vu` | |
| 22 | Thanh toán | thanh-toan | 1280x1024 | [thanh-toan.png](thanh-toan/thanh-toan.png) | [html](thanh-toan/html/thanh-toan.html) | `/thanh-toan` | |
| 23 | Thanh toán thành công | thanh-toan | 1280x1024 | [thanh-toan-thanh-cong.png](thanh-toan/thanh-toan-thanh-cong.png) | [html](thanh-toan/html/thanh-toan-thanh-cong.html) | `/thanh-toan/thanh-cong` | |
| 24 | Bảng điều khiển phỏng vấn viên | doanh-nghiep | 1440x1024 | [bang-dieu-khien-phong-van-vien.png](doanh-nghiep/bang-dieu-khien-phong-van-vien.png) | [html](doanh-nghiep/html/bang-dieu-khien-phong-van-vien.html) | `/doanh-nghiep` | |
| 25 | Lịch phỏng vấn tuần | doanh-nghiep | 1280x1024 | [lich-phong-van-tuan.png](doanh-nghiep/lich-phong-van-tuan.png) | [html](doanh-nghiep/html/lich-phong-van-tuan.html) | `/doanh-nghiep/lich` | |
| 26 | Chi tiết buổi phỏng vấn | doanh-nghiep | 1280x1024 | [chi-tiet-buoi-phong-van.png](doanh-nghiep/chi-tiet-buoi-phong-van.png) | [html](doanh-nghiep/html/chi-tiet-buoi-phong-van.html) | `/doanh-nghiep/buoi/[id]` | |
| 27 | Tạo buổi phỏng vấn | doanh-nghiep | 1440x1310 | [tao-buoi-phong-van.png](doanh-nghiep/tao-buoi-phong-van.png) | [html](doanh-nghiep/html/tao-buoi-phong-van.html) | `/doanh-nghiep/buoi/tao` | |
| 28 | Ứng viên | doanh-nghiep | 1280x1024 | [ung-vien.png](doanh-nghiep/ung-vien.png) | [html](doanh-nghiep/html/ung-vien.html) | `/doanh-nghiep/ung-vien` | |
| 29 | Hồ sơ ứng viên | doanh-nghiep | 1280x1373 | [ho-so-ung-vien.png](doanh-nghiep/ho-so-ung-vien.png) | [html](doanh-nghiep/html/ho-so-ung-vien.html) | `/doanh-nghiep/ung-vien/[id]` | |
| 30 | Ngân hàng câu hỏi | doanh-nghiep | 1280x1024 | [ngan-hang-cau-hoi.png](doanh-nghiep/ngan-hang-cau-hoi.png) | [html](doanh-nghiep/html/ngan-hang-cau-hoi.html) | `/doanh-nghiep/cau-hoi` | |
| 31 | Soạn câu hỏi | doanh-nghiep | 1280x1142 | [soan-cau-hoi.png](doanh-nghiep/soan-cau-hoi.png) | [html](doanh-nghiep/html/soan-cau-hoi.html) | `/doanh-nghiep/cau-hoi/tao` | |
| 32 | Trang mở link mời phỏng vấn | doanh-nghiep | 1280x1024 | [trang-mo-link-moi.png](doanh-nghiep/trang-mo-link-moi.png) | [html](doanh-nghiep/html/trang-mo-link-moi.html) | `/moi/[token]` | |
| 33 | Phòng chờ ứng viên | doanh-nghiep | 1440x1024 | [phong-cho-ung-vien.png](doanh-nghiep/phong-cho-ung-vien.png) | [html](doanh-nghiep/html/phong-cho-ung-vien.html) | `/phong/[id]/cho` | |
| 34 | Góc nhìn phỏng vấn viên — Phòng chờ | doanh-nghiep | 1280x1024 | [goc-nhin-phong-van-vien-phong-cho.png](doanh-nghiep/goc-nhin-phong-van-vien-phong-cho.png) | [html](doanh-nghiep/html/goc-nhin-phong-van-vien-phong-cho.html) | `/doanh-nghiep/buoi/[id]/phong-cho` | |
| 35 | Phòng phỏng vấn trực tiếp | doanh-nghiep | 1280x1024 | [phong-phong-van-truc-tiep.png](doanh-nghiep/phong-phong-van-truc-tiep.png) | [html](doanh-nghiep/html/phong-phong-van-truc-tiep.html) | `/phong/[id]` | |
| 36 | Phòng phỏng vấn (Thiết kế hệ thống) | doanh-nghiep | 1280x1024 | [phong-phong-van-thiet-ke-he-thong.png](doanh-nghiep/phong-phong-van-thiet-ke-he-thong.png) | [html](doanh-nghiep/html/phong-phong-van-thiet-ke-he-thong.html) | `/phong/[id]?vong=thiet-ke` | |
| 37 | Kết thúc buổi phỏng vấn | doanh-nghiep | 1280x1024 | [ket-thuc-buoi-phong-van.png](doanh-nghiep/ket-thuc-buoi-phong-van.png) | [html](doanh-nghiep/html/ket-thuc-buoi-phong-van.html) | `/phong/[id]/ket-thuc` | |
| 38 | Chấm đánh giá ứng viên | doanh-nghiep | 1440x1347 | [cham-danh-gia-ung-vien.png](doanh-nghiep/cham-danh-gia-ung-vien.png) | [html](doanh-nghiep/html/cham-danh-gia-ung-vien.html) | `/doanh-nghiep/buoi/[id]/cham` | |
| 39 | Bảng so sánh điểm sau khi nộp | doanh-nghiep | 1280x1024 | [bang-so-sanh-diem-sau-khi-nop.png](doanh-nghiep/bang-so-sanh-diem-sau-khi-nop.png) | [html](doanh-nghiep/html/bang-so-sanh-diem-sau-khi-nop.html) | `/doanh-nghiep/buoi/[id]/so-sanh` | |
| 40 | Xem lại buổi phỏng vấn | doanh-nghiep | 1440x1408 | [xem-lai-buoi-phong-van.png](doanh-nghiep/xem-lai-buoi-phong-van.png) | [html](doanh-nghiep/html/xem-lai-buoi-phong-van.html) | `/doanh-nghiep/buoi/[id]/xem-lai` | |
| 41 | Báo cáo | quan-tri | 1280x1213 | [bao-cao.png](quan-tri/bao-cao.png) | [html](quan-tri/html/bao-cao.html) | `/quan-tri/bao-cao` | |
| 42 | Cài đặt | quan-tri | 1280x1396 | [cai-dat.png](quan-tri/cai-dat.png) | [html](quan-tri/html/cai-dat.html) | `/quan-tri/cai-dat` | |
| 43 | Cài đặt › Thành viên | quan-tri | 1280x1034 | [cai-dat-thanh-vien.png](quan-tri/cai-dat-thanh-vien.png) | [html](quan-tri/html/cai-dat-thanh-vien.html) | `/quan-tri/cai-dat/thanh-vien` | |
| 44 | Cài đặt › Mẫu scorecard | quan-tri | 1280x1616 | [cai-dat-mau-scorecard.png](quan-tri/cai-dat-mau-scorecard.png) | [html](quan-tri/html/cai-dat-mau-scorecard.html) | `/quan-tri/cai-dat/mau-scorecard` | |
| 45 | Cài đặt › Nhật ký thao tác | quan-tri | 1280x1024 | [cai-dat-nhat-ky-thao-tac.png](quan-tri/cai-dat-nhat-ky-thao-tac.png) | [html](quan-tri/html/cai-dat-nhat-ky-thao-tac.html) | `/quan-tri/cai-dat/nhat-ky` | |
| 46 | Bảng thông báo | chung | 420x452 | [bang-thong-bao.png](chung/bang-thong-bao.png) | [html](chung/html/bang-thong-bao.html) | `(thành phần, mở từ chuông thông báo)` | |
| 47 | Các trạng thái hệ thống | chung | 1280x1329 | [cac-trang-thai-he-thong.png](chung/cac-trang-thai-he-thong.png) | [html](chung/html/cac-trang-thai-he-thong.html) | `(thành phần: trống / lỗi / đang tải / 404)` | Một phần: trang 404 `app/not-found.tsx` và trang lỗi chung `app/error.tsx` (`trang-loi`); khối 2–6 thuộc hướng cũ |
| 48 | Mở link mời (Mobile) | mobile | 390x884 | [mo-link-moi-mobile.png](mobile/mo-link-moi-mobile.png) | [html](mobile/html/mo-link-moi-mobile.html) | `/moi/[token]` | |
| 49 | Lịch hôm nay (Mobile) | mobile | 390x884 | [lich-hom-nay-mobile.png](mobile/lich-hom-nay-mobile.png) | [html](mobile/html/lich-hom-nay-mobile.html) | `/doanh-nghiep/lich` | |
| 50 | Thông báo (Mobile) | mobile | 390x884 | [thong-bao-mobile.png](mobile/thong-bao-mobile.png) | [html](mobile/html/thong-bao-mobile.html) | `/thong-bao` | |
| 51 | Kết quả buổi luyện AI (Mobile) | mobile | 390x1160 | [ket-qua-buoi-luyen-ai-mobile.png](mobile/ket-qua-buoi-luyen-ai-mobile.png) | [html](mobile/html/ket-qua-buoi-luyen-ai-mobile.html) | `/luyen-tap/[id]/nhan-xet` | Có, dùng chung trang nhận xét của màn 14 ở 390px (`buoi-luyen-chu`) |
