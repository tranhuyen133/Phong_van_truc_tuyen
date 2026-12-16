# Đối chiếu bản xuất Stitch mới với `docs/thiet-ke/`

Ngày: 2026-12-16. Nguồn: thư mục xuất từ Stitch `~/Downloads/stitch_interviewhub_vietnam_web_platform` (ngoài repo, chỉ đọc;
không chép vào repo). So với `docs/thiet-ke/` theo số thứ tự 01–51 của `danh-sach.md`.

Cách so: băm SHA-256 từng `code.html` của Stitch và từng file HTML trong `docs/thiet-ke/`, rồi ghép cặp theo mã băm.
Giống nhau từng byte thì là "Giống hệt"; không cần so bằng mắt.

## Kết quả

| Loại | Số màn |
|---|---|
| Mới (có trong Stitch, chưa có trong `danh-sach.md`) | 0 |
| Đổi (cùng màn, HTML khác) | 0 |
| Giống hệt | 51 |
| Có trong `danh-sach.md` nhưng không có trong Stitch | 0 |

- `interviewhub_design_system.md` của Stitch giống hệt `docs/thiet-ke/stitch-design-system.md`.
- Không màn nào cần cập nhật HTML hay ảnh; mỗi màn vẫn đúng một file HTML.
- Không có thư mục `docs/ui/` (không có bản HTML trùng nào cần bạn quyết định xóa hay giữ).
- Vì không có màn mới hay màn đổi, phần "cập nhật màn trong phạm vi theo bảng" không có việc gì để code. Các màn hướng cũ
  (doanh nghiệp, quản trị cũ) vẫn ghi "Không" ở cột "Đã có trong code" của `danh-sach.md`, đúng SRS v2.

## Bảng chi tiết

| # | Màn | Nhóm | File trong `docs/thiet-ke/` | Thư mục Stitch | Kết quả |
|---|---|---|---|---|---|
| 01 | Đăng nhập | tai-khoan | `tai-khoan/html/dang-nhap.html` | `ng_nh_p` | Giống hệt |
| 02 | Đăng ký | tai-khoan | `tai-khoan/html/dang-ky.html` | `ng_k_interviewhub` | Giống hệt |
| 03 | Xác thực email | tai-khoan | `tai-khoan/html/xac-thuc-email.html` | `x_c_th_c_email_interviewhub` | Giống hệt |
| 04 | Quên mật khẩu | tai-khoan | `tai-khoan/html/quen-mat-khau.html` | `qu_n_m_t_kh_u_interviewhub` | Giống hệt |
| 05 | Đặt lại mật khẩu | tai-khoan | `tai-khoan/html/dat-lai-mat-khau.html` | `t_l_i_m_t_kh_u_interviewhub` | Giống hệt |
| 06 | Bật xác thực 2 lớp (2FA) | tai-khoan | `tai-khoan/html/bat-xac-thuc-2-lop.html` | `b_t_x_c_th_c_2_l_p_2fa_interviewhub` | Giống hệt |
| 07 | Nhập mã 2FA khi đăng nhập | tai-khoan | `tai-khoan/html/nhap-ma-2fa.html` | `nh_p_m_2fa_khi_ng_nh_p_interviewhub` | Giống hệt |
| 08 | Tài khoản của tôi | tai-khoan | `tai-khoan/html/tai-khoan-cua-toi.html` | `t_i_kho_n_c_a_t_i_interviewhub` | Giống hệt |
| 09 | Tham gia tổ chức | tai-khoan | `tai-khoan/html/tham-gia-to-chuc.html` | `tham_gia_t_ch_c_interviewhub` | Giống hệt |
| 10 | Trang giới thiệu | luyen-ai | `luyen-ai/html/trang-gioi-thieu.html` | `trang_gi_i_thi_u_interviewhub` | Giống hệt |
| 11 | Trang chủ người tìm việc | luyen-ai | `luyen-ai/html/trang-chu-nguoi-tim-viec.html` | `trang_ch_ng_i_t_m_vi_c_interviewhub` | Giống hệt |
| 12 | Thiết lập buổi luyện với AI | luyen-ai | `luyen-ai/html/thiet-lap-buoi-luyen-voi-ai.html` | `thi_t_l_p_bu_i_luy_n_v_i_ai_interviewhub` | Giống hệt |
| 13 | Luyện phỏng vấn với AI | luyen-ai | `luyen-ai/html/luyen-phong-van-voi-ai.html` | `luy_n_ph_ng_v_n_v_i_ai_interviewhub` | Giống hệt |
| 14 | Nhận xét buổi luyện với AI | luyen-ai | `luyen-ai/html/nhan-xet-buoi-luyen-voi-ai.html` | `nh_n_x_t_bu_i_luy_n_v_i_ai_interviewhub` | Giống hệt |
| 15 | Tiến bộ | luyen-ai | `luyen-ai/html/tien-bo.html` | `ti_n_b_interviewhub` | Giống hệt |
| 16 | CV của tôi | cv | `cv/html/cv-cua-toi.html` | `cv_c_a_t_i_interviewhub` | Giống hệt |
| 17 | Soạn CV | cv | `cv/html/soan-cv.html` | `so_n_cv_interviewhub` | Giống hệt |
| 18 | Chấm CV | cv | `cv/html/cham-cv.html` | `ch_m_cv_interviewhub` | Giống hệt |
| 19 | Kiểm tra thông tin AI tách từ CV | cv | `cv/html/kiem-tra-thong-tin-ai-tach-tu-cv.html` | `ki_m_tra_th_ng_tin_ai_t_ch_t_cv_interviewhub` | Giống hệt |
| 20 | Tạo thư xin việc | cv | `cv/html/tao-thu-xin-viec.html` | `t_o_th_xin_vi_c_interviewhub` | Giống hệt |
| 21 | Gói dịch vụ | thanh-toan | `thanh-toan/html/goi-dich-vu.html` | `g_i_d_ch_v` | Giống hệt |
| 22 | Thanh toán | thanh-toan | `thanh-toan/html/thanh-toan.html` | `thanh_to_n` | Giống hệt |
| 23 | Thanh toán thành công | thanh-toan | `thanh-toan/html/thanh-toan-thanh-cong.html` | `thanh_to_n_th_nh_c_ng` | Giống hệt |
| 24 | Bảng điều khiển phỏng vấn viên | doanh-nghiep | `doanh-nghiep/html/bang-dieu-khien-phong-van-vien.html` | `b_ng_i_u_khi_n_ph_ng_v_n_vi_n_interviewhub` | Giống hệt |
| 25 | Lịch phỏng vấn tuần | doanh-nghiep | `doanh-nghiep/html/lich-phong-van-tuan.html` | `l_ch_ph_ng_v_n_tu_n_interviewhub` | Giống hệt |
| 26 | Chi tiết buổi phỏng vấn | doanh-nghiep | `doanh-nghiep/html/chi-tiet-buoi-phong-van.html` | `chi_ti_t_bu_i_ph_ng_v_n_interviewhub` | Giống hệt |
| 27 | Tạo buổi phỏng vấn | doanh-nghiep | `doanh-nghiep/html/tao-buoi-phong-van.html` | `t_o_bu_i_ph_ng_v_n_interviewhub` | Giống hệt |
| 28 | Ứng viên | doanh-nghiep | `doanh-nghiep/html/ung-vien.html` | `ng_vi_n_interviewhub` | Giống hệt |
| 29 | Hồ sơ ứng viên | doanh-nghiep | `doanh-nghiep/html/ho-so-ung-vien.html` | `h_s_ng_vi_n_interviewhub` | Giống hệt |
| 30 | Ngân hàng câu hỏi | doanh-nghiep | `doanh-nghiep/html/ngan-hang-cau-hoi.html` | `ng_n_h_ng_c_u_h_i_interviewhub` | Giống hệt |
| 31 | Soạn câu hỏi | doanh-nghiep | `doanh-nghiep/html/soan-cau-hoi.html` | `so_n_c_u_h_i_interviewhub` | Giống hệt |
| 32 | Trang mở link mời phỏng vấn | doanh-nghiep | `doanh-nghiep/html/trang-mo-link-moi.html` | `trang_m_link_m_i_ph_ng_v_n_interviewhub` | Giống hệt |
| 33 | Phòng chờ ứng viên | doanh-nghiep | `doanh-nghiep/html/phong-cho-ung-vien.html` | `ph_ng_ch_ng_vi_n_interviewhub` | Giống hệt |
| 34 | Góc nhìn phỏng vấn viên — Phòng chờ | doanh-nghiep | `doanh-nghiep/html/goc-nhin-phong-van-vien-phong-cho.html` | `g_c_nh_n_ph_ng_v_n_vi_n_ph_ng_ch` | Giống hệt |
| 35 | Phòng phỏng vấn trực tiếp | doanh-nghiep | `doanh-nghiep/html/phong-phong-van-truc-tiep.html` | `ph_ng_ph_ng_v_n_tr_c_ti_p_interviewhub` | Giống hệt |
| 36 | Phòng phỏng vấn (Thiết kế hệ thống) | doanh-nghiep | `doanh-nghiep/html/phong-phong-van-thiet-ke-he-thong.html` | `ph_ng_ph_ng_v_n_thi_t_k_h_th_ng_interviewhub` | Giống hệt |
| 37 | Kết thúc buổi phỏng vấn | doanh-nghiep | `doanh-nghiep/html/ket-thuc-buoi-phong-van.html` | `k_t_th_c_bu_i_ph_ng_v_n_interviewhub` | Giống hệt |
| 38 | Chấm đánh giá ứng viên | doanh-nghiep | `doanh-nghiep/html/cham-danh-gia-ung-vien.html` | `ch_m_nh_gi_ng_vi_n_interviewhub` | Giống hệt |
| 39 | Bảng so sánh điểm sau khi nộp | doanh-nghiep | `doanh-nghiep/html/bang-so-sanh-diem-sau-khi-nop.html` | `b_ng_so_s_nh_i_m_sau_khi_n_p_interviewhub` | Giống hệt |
| 40 | Xem lại buổi phỏng vấn | doanh-nghiep | `doanh-nghiep/html/xem-lai-buoi-phong-van.html` | `xem_l_i_bu_i_ph_ng_v_n_interviewhub` | Giống hệt |
| 41 | Báo cáo | quan-tri | `quan-tri/html/bao-cao.html` | `b_o_c_o_interviewhub` | Giống hệt |
| 42 | Cài đặt | quan-tri | `quan-tri/html/cai-dat.html` | `c_i_t_interviewhub` | Giống hệt |
| 43 | Cài đặt › Thành viên | quan-tri | `quan-tri/html/cai-dat-thanh-vien.html` | `c_i_t_th_nh_vi_n_interviewhub` | Giống hệt |
| 44 | Cài đặt › Mẫu scorecard | quan-tri | `quan-tri/html/cai-dat-mau-scorecard.html` | `c_i_t_m_u_scorecard_interviewhub` | Giống hệt |
| 45 | Cài đặt › Nhật ký thao tác | quan-tri | `quan-tri/html/cai-dat-nhat-ky-thao-tac.html` | `c_i_t_nh_t_k_thao_t_c_interviewhub` | Giống hệt |
| 46 | Bảng thông báo | chung | `chung/html/bang-thong-bao.html` | `b_ng_th_ng_b_o` | Giống hệt |
| 47 | Các trạng thái hệ thống | chung | `chung/html/cac-trang-thai-he-thong.html` | `c_c_tr_ng_th_i_h_th_ng` | Giống hệt |
| 48 | Mở link mời (Mobile) | mobile | `mobile/html/mo-link-moi-mobile.html` | `m_link_m_i_mobile` | Giống hệt |
| 49 | Lịch hôm nay (Mobile) | mobile | `mobile/html/lich-hom-nay-mobile.html` | `l_ch_h_m_nay_mobile` | Giống hệt |
| 50 | Thông báo (Mobile) | mobile | `mobile/html/thong-bao-mobile.html` | `th_ng_b_o_mobile` | Giống hệt |
| 51 | Kết quả buổi luyện AI (Mobile) | mobile | `mobile/html/ket-qua-buoi-luyen-ai-mobile.html` | `k_t_qu_bu_i_luy_n_ai_mobile` | Giống hệt |
