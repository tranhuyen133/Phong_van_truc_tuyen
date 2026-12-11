# Hệ thống thiết kế (rút từ Stitch)

Trạng thái: **Đã chốt** các lựa chọn ở mục 7 (2026-12-11, theo đề xuất).
Ngày: 2026-12-11.

**Nguồn:**
- Project Stitch "InterviewHub Vietnam Web Platform" (`1885114863245575944`), 51 màn hình.
- Bộ hệ thống thiết kế "InterviewHub - Design System" khai báo trong project.

**Ảnh chụp:** `docs/thiet-ke/NN-ten-man-hinh.png`. Repo chỉ giữ **14 ảnh thuộc bản đầu** (01, 08, 10, 13–17, 21, 38, 39, 46, 47, 51); số thứ tự theo Stitch nên có khoảng trống. 37 ảnh còn lại không lưu, tạo lại được từ Stitch.
- Stitch không lưu ảnh chụp cho các màn hình này. Vì vậy ảnh được **tự chụp** từ HTML của từng màn hình bằng Chrome chạy ẩn, đúng kích thước khai báo (1440 hoặc 1280 px, mobile 390 px). Ảnh có thể lệch vài pixel so với khung vẽ trong Stitch.
- HTML gốc không lưu vào repo. Muốn lấy lại thì gọi Stitch: `get_screen` → `download_file`.
  Lưu ý: màn 22 (Lịch phỏng vấn tuần, ~9 MB vì nhúng ảnh) vượt giới hạn 16 MB của Stitch MCP, không tải được qua MCP.
  Màn nhỏ (dưới ~30 KB) được MCP trả thẳng vào hội thoại, không tự lưu ra file.

**Đối chiếu lại (2026-12-11, lần 2):** Stitch vẫn 51 màn, cùng id, tên, kích thước, thứ tự. Không có màn mới, không có màn bị xóa.
34 màn tải lại so từng byte với lần trước: giống hệt. Cấu hình Tailwind (token) giống nhau ở cả 51 màn và không đổi.
14 ảnh bản đầu chụp lại trùng khít từng điểm ảnh với ảnh trong `docs/thiet-ke/`. Các màn còn thiếu ở mục 9 vẫn chưa có trên Stitch.

Chưa có dòng code nào. Tài liệu này mô tả **những gì các màn hình đang dùng**, đối chiếu với **những gì bộ thiết kế khai báo**.

---

## 0. Tóm tắt

1. **Tầng token rất kỷ luật.**
   - Cả 51 màn hình dùng chung một file cấu hình Tailwind, giống hệt nhau từng dòng.
   - Không có màu Tailwind gốc (`blue-600`…), không có cỡ chữ mặc định (`text-sm`…), không có mã màu viết thẳng trong `style`.
   - Mọi màu và cỡ chữ đều đi qua tên token.
2. **Chỗ lệch nằm ở cách ráp component:**
   - Nút chính lúc có viền đậm, lúc không.
   - Ô nhập có 2 màu nền và 4 chiều cao.
   - Thẻ có 2 mức bo góc, lúc có bóng lúc không.
   - Logo có 5 biến thể.
3. **Khoảng 30/51 màn hình thuộc hướng doanh nghiệp cũ** (phỏng vấn viên, ứng viên, tổ chức, scorecard), nằm ngoài phạm vi SRS v2 (mục 8). Nhiều chỗ lệch sẽ tự biến mất khi bỏ nhóm này.
4. **Thiếu thiết kế cho phần lõi của bản đầu:**
   - Chưa có màn hình **phòng luyện dạng chữ**. Màn hình 09 là giọng nói cộng code, thuộc giai đoạn sau.
   - Chưa có hộp đồng ý xử lý dữ liệu (Nghị định 13), xác nhận xóa dữ liệu, trạng thái hết lượt trong ngày, trạng thái hệ thống tạm ngưng, và trạng thái AI lỗi kèm nút thử lại.

---

## 1. Màu

Tỷ lệ dự định theo bộ thiết kế: **70% nền sáng trung tính, 20% xanh cobalt, 10% vàng hổ phách**. Màu đỏ chỉ dùng cho lỗi, nút kết thúc và chấm ghi hình.

| Token | Mã màu | Chữ trên nền này | Dùng cho |
|---|---|---|---|
| `primary` | `#2563EB` | `#FFFFFF` | Nút chính, liên kết, mục đang chọn |
| `primary-text` | `#1D4ED8` | | Chữ liên kết hoặc nhấn màu xanh trên nền sáng |
| `primary-container` | `#EFF6FF` | `#1E3A8A` | Vùng chọn, khối gợi ý AI |
| `accent` | `#F59E0B` | `#0F172A` | Điểm nhấn, huy hiệu "Đang diễn ra", nét gạch chân tiêu đề |
| `accent-container` | `#FEF3C7` | `#78350F` | Khối nhấn, thông báo, mục tiêu tuần |
| `error` | `#DC2626` | `#FFFFFF` | Lỗi, "Kết thúc buổi", test không đạt |
| `error-container` | `#FEE2E2` | `#991B1B` | Nền thông báo lỗi |
| `success` | `#10B981` | `#054232` | Thành công, test đạt |
| `success-container` | `#D1FAE5` | `#065F46` | Nền nhãn điểm tốt |
| `surface` | `#F8FAFC` | `#0F172A` | Nền trang |
| `surface-container` | `#FFFFFF` | | Thẻ, thanh bên, thanh trên |
| `surface-container-low` | `#F1F5F9` | | Nền phụ, đầu bảng |
| `on-surface-variant` | `#475569` | | Chữ phụ |
| `outline` | `#E2E8F0` | | Viền mảnh 1px |
| `outline-strong` | `#0F172A` | | Viền đậm 1px (khối nhấn, một số nút) |
| `code-surface` | `#0F172A` | `#F8FAFC` | Khung code |

## 2. Font và cỡ chữ

Có 3 font, đều tải từ Google Fonts, cả 51 màn hình dùng giống nhau:
- **Plus Jakarta Sans** cho tiêu đề.
- **Be Vietnam Pro** cho nội dung và nhãn.
- **JetBrains Mono** cho code và số liệu.

Icon dùng **Material Symbols Outlined**; logo và hình minh họa vẽ bằng SVG.

| Token | Font | Cỡ / dòng | Độ đậm | Dùng trong màn hình (số lần) |
|---|---|---|---|---|
| `display-lg` | Plus Jakarta Sans | 36 / 44, giãn chữ -0.6 | 700 | Tiêu đề trang lớn (26) |
| `display-lg-mobile` | Plus Jakarta Sans | 28 / 36 | 700 | Tiêu đề trên mobile (1) |
| `headline-lg` | Plus Jakarta Sans | 26 / 34 | 700 | Tiêu đề trang (51) |
| `headline-md` | Plus Jakarta Sans | 20 / 28 | 600 | Tiêu đề khối (142) |
| `title-md` | Be Vietnam Pro | 16 / 24 | 600 | Tiêu đề thẻ, mục (675) |
| `body-lg` | Be Vietnam Pro | 16 / 26 | 400 | Đoạn dẫn (6) |
| `body-md` | Be Vietnam Pro | 15 / 24 | 400 | Nội dung, ô nhập (227) |
| `body-sm` | Be Vietnam Pro | 13 / 20 | 400 | Mô tả phụ (493) |
| `label-lg` | Be Vietnam Pro | 14 / 20 | 600 | Chữ trên nút, menu (455) |
| `label-sm` | Be Vietnam Pro | 12 / 16, giãn chữ 0.2 | 600 | Nhãn nhỏ, huy hiệu (840) |
| `mono-md` | JetBrains Mono | 14 / 20 | 500 | Code (91) |
| `mono-sm` | JetBrains Mono | 12 / 16 | 500 | Số liệu, thời gian, điểm (445) |

Có một lệch nhỏ: bảng token Stitch xuất ra **không có** `display-lg-mobile`, nhưng file cấu hình Tailwind và bản mô tả thì có.

## 3. Khoảng cách

| Token | Giá trị | Dùng cho |
|---|---|---|
| `gutter-xs` | 4px | Khoảng cách trong cụm nhỏ |
| `gutter-sm` | 8px | Giữa icon và chữ, giữa các nhãn |
| `gutter-md` | 16px | Đệm thẻ nhỏ, khoảng cách giữa các phần tử (dùng nhiều nhất: 768 lần) |
| `gutter-lg` | 24px | Đệm thẻ lớn, khoảng cách giữa các thẻ (405) |
| `gutter-xl` | 32px | Khoảng cách giữa các khối (136) |
| `page-margin` | 32px | Lề trang |
| `section` | 40px | Khoảng cách giữa các section (7) |

Bố cục chia theo cách:
- **Desktop:** khung 1440px, thanh bên 256px, thanh trên 64px.
- **Mobile:** khung 390px, có thanh dưới cố định.

Token khoảng cách được dùng 1.565 lần, chủ yếu cho bố cục lớn. **Bên trong component lại dùng số Tailwind thường** 4.525 lần, ví dụ `px-3`, `gap-2`, `py-2.5`, `gap-1.5`. Trong đó nhiều giá trị lệch lưới 8px như 2, 6, 10, 14px. Xem lựa chọn L8.

## 4. Bo góc, viền, đổ bóng

| Token | Giá trị | Ý định (theo bộ thiết kế) | Thực tế (số lần) |
|---|---|---|---|
| `rounded-sm` | 6px | Nhãn nhỏ | 622: nhãn, nút nhỏ, ô nhập nhỏ |
| `rounded` / `md` | 10px | Nút và thẻ tiêu chuẩn | 754 |
| `rounded-lg` | 14px | Khối lớn | 119 |
| `rounded-full` | 9999px | Huy hiệu tròn, ảnh đại diện, chấm | 290 |

- **Viền:** luôn 1px. Thường dùng `outline` (`#E2E8F0`); dùng `outline-strong` (`#0F172A`) cho khối nhấn và một nhóm nút.
- **Đổ bóng:** chỉ có `shadow-sm`, xuất hiện ở 38/51 màn hình. Bộ thiết kế nói bóng dành cho "thẻ nổi bật và hộp thoại", nhưng thực tế bóng được dùng cho cả thẻ thường.
- **Chuyển động:** 120ms (ease-out) khi đổi trạng thái; 200ms khi một khối xuất hiện. Chỉ tạo hiệu ứng trên `transform`, `opacity` và màu.

## 5. Component lặp lại

### 5.1 Nút
Đếm trên 51 màn hình: 105 nút chính, 257 nút phụ (có viền), 202 nút chỉ có icon hoặc chữ, 18 nút màu vàng, 6 nút màu đỏ.

| Biến thể | Kiểu phổ biến nhất | Chiều cao |
|---|---|---|
| Chính | `bg-primary text-on-primary rounded text-label-lg px-3 py-2.5` | ≈ 40px |
| Chính, CTA rộng hết khung | `… px-gutter-lg py-3 w-full` | ≈ 44px |
| Chính, nhỏ | `bg-primary rounded-sm text-label-sm px-3 py-1.5` | ≈ 28px |
| Phụ | `bg-surface-container border border-outline rounded h-10` | 40px |
| Phụ, nhỏ | `bg-surface border border-outline rounded-sm text-label-sm px-3 py-1.5` | ≈ 28px |
| Nhấn (vàng) | `bg-accent border border-outline-strong rounded text-label-lg` | ≈ 40px |
| Nguy hiểm | `bg-error text-on-error` (cỡ và bo góc không cố định) | 28–48px |
| Chỉ icon | `h-9` hoặc `h-8`, bo `rounded-sm` hoặc `rounded` | 32–36px |

Nút có icon thì icon đứng trước chữ, cách 8px.

### 5.2 Ô nhập
- Kiểu phổ biến nhất: `border border-outline rounded text-body-md text-on-surface` cộng padding.
- Khi bấm vào (focus): `focus:border-primary focus:ring-0 focus:outline-none`, tức viền đổi sang xanh và không có vòng sáng. 150 trên 169 ô dùng kiểu này.
- Ô nhập mã (OTP, 2FA): ô lớn 48–56px, chữ căn giữa, cỡ `headline-md` hoặc `headline-lg`.
- Khi lỗi: viền `error`, kèm một khối `error-container` ngay dưới ô, có icon và câu báo lỗi (xem màn hình 01).

### 5.3 Thẻ
- Nền trắng (`surface-container`), viền 1px `outline`.
- Bo 10px (67 lần) hoặc 14px (65 lần). Khoảng một nửa số thẻ có `shadow-sm`.
- **Thẻ nhấn:** nền `accent-container` hoặc `primary-container`, viền đậm `outline-strong`. Ví dụ: "CV của tôi", "Mục tiêu tuần", ô điểm tổng ở màn hình Nhận xét.
- **Thẻ có tiêu đề riêng:** đầu thẻ nền `surface-container-low`, chữ `label-lg`, bên phải là nhãn `mono-sm` (xem màn hình 47).

### 5.4 Điều hướng
| Kiểu | Cấu tạo | Màn hình |
|---|---|---|
| Ứng dụng (desktop) | Thanh bên trái `w-64` nền trắng, viền phải; thanh trên `h-16` nền `surface`: ô tìm kiếm, chuông thông báo, ảnh đại diện | 02, 03, 05–08, 10–12, 21–26, 32–37, 39–43 |
| Theo bước (tập trung) | Chỉ thanh trên: nút "Quay lại", logo, tên luồng; nút hành động chính đặt ở thanh dưới cố định | 09, 27, 31, 38, 44, 45 |
| Phòng phỏng vấn | Thanh trên `h-14`, có thể thêm thanh icon dọc `w-12` | 28–30 |
| Mobile | Thanh trên cộng thanh dưới cố định | 49–51 |

- **Menu người tìm việc** (9 màn hình, thống nhất): Trang chủ · Luyện phỏng vấn · CV của tôi · Tiến bộ · Gói dịch vụ.
- Cuối thanh bên có thẻ "Mục tiêu tuần" kèm thanh tiến độ.

### 5.5 Hộp thoại và bảng nổi
- **Hộp thoại:** nền trắng, `rounded-lg`, `shadow-sm`, đệm 24px, rộng tối đa `max-w-md`. Lớp phủ phía sau là `on-surface` độ mờ 40%. Bên trái có icon trong ô vuông màu; nút "Để sau" (phụ) và nút hành động (chính) xếp bên phải. Xem màn hình 47 mục 6 và màn hình 24.
- **Bảng thông báo** (46): rộng 420px, thả xuống từ biểu tượng chuông.

### 5.6 Thành phần nhỏ khác
- **Huy hiệu và nhãn:** `rounded-sm` hoặc `rounded-full`, chữ `label-sm`; nền là các màu `*-container`, có khi thêm viền.
- **Nhãn điểm:** chữ `mono-sm`, màu theo mức (xanh lá là tốt, vàng là trung bình).
- **Khung code:** nền `code-surface`; đầu khung có tên file (`mono-sm`); cuối khung có dòng trạng thái màu xanh lá.
- **Trạng thái trống:** icon trong ô vuông, tiêu đề `headline-md`, mô tả, một nút chính (màn hình 47 mục 5).
- **Tiêu đề trang:** dùng `display-lg` hoặc `headline-lg`, thường gạch chân một cụm từ bằng nét cong màu `accent`.

---

## 6. Logo
Hình logo giống nhau ở mọi màn hình: ký hiệu `</>` trong một ô vuông 32px. **Màu ô thì có 5 biến thể** (xem L2).

---

## 7. Chỗ không thống nhất và quy tắc đã chốt

Cột "Đã chốt" là quy tắc phải theo khi code. Nếu màn hình Stitch khác quy tắc thì **theo quy tắc**, không theo màn hình.

Phần đếm trong ngoặc tính trên cả 51 màn hình.

| # | Chỗ lệch | Hiện có | Đã chốt |
|---|---|---|---|
| L1 | **Viền của nút chính** | (a) có viền đậm `#0F172A`: 21 màn hình, gồm đăng nhập, đăng ký, giới thiệu, quên mật khẩu, tài khoản. (b) không viền: 22 màn hình, gồm hầu hết màn hình người tìm việc (08, 09, 10, 38, 39) | **Không viền.** Viền đậm chỉ dành cho khối nhấn màu vàng, để nó còn tác dụng làm "điểm nhấn" |
| L2 | **Màu ô logo** | Xanh có viền đậm (trang đăng nhập và giới thiệu: 01, 13–20). Vàng nhạt (phỏng vấn viên). Vàng có viền đậm (người tìm việc: 08–12, 38–45, 47, 48). Xanh nhạt (phòng phỏng vấn). Không có logo (46, 49–51) | **Vàng có viền đậm** ở mọi nơi, vì người tìm việc là người dùng duy nhất của bản đầu |
| L3 | **Mục menu đang chọn** | Nền xanh đặc, chữ trắng (02). Nền vàng có viền đậm (08, 10, 39). Một số màn hình phỏng vấn viên chỉ in đậm chữ | **Nền vàng có viền đậm** (đang dùng ở menu người tìm việc) |
| L4 | **Nền ô nhập** | `#F8FAFC` (20 màn hình) và trắng (26 màn hình). Có màn hình dùng cả hai | **Trắng.** Ô nhập nổi rõ trên nền trang `#F8FAFC` |
| L5 | **Chiều cao và bo góc ô nhập** | Cao ≈ 32/36/40/44px; bo 6px hoặc 10px | **40px, bo 10px** cho ô thường; **32px, bo 6px** cho ô lọc trong bảng |
| L6 | **Cỡ nút** | 28, 32, 36, 40, 44, 48px; đệm ngang 12px hoặc 24px | **3 cỡ:** nhỏ 32px (bo 6px), vừa 40px (bo 10px), lớn 44px (bo 10px, cho nút hành động chính hoặc nút rộng hết khung) |
| L7 | **Thẻ: bo góc và bóng** | Bo 10px (67) hoặc 14px (65); khoảng một nửa có bóng | **Bo 14px, không bóng** cho thẻ thường. **Có bóng** chỉ cho hộp thoại và bảng nổi, đúng như bộ thiết kế viết. Khối nhỏ bên trong thẻ bo 10px |
| L8 | **Lưới khoảng cách** | Bộ thiết kế nói lưới 8px, nhưng bên trong component dùng nhiều 2, 6, 10, 14px | **Lưới 4px** (4, 8, 12, 16, 24, 32, 40). Bỏ các bước lẻ 2, 6, 10, 14px, trừ nhãn rất nhỏ |
| L9 | **Thứ tự menu phỏng vấn viên** | 03, 05, 06, 21 đảo "Ngân hàng câu hỏi" và "Ứng viên" so với 13 màn hình còn lại | Không áp dụng: bỏ nhóm doanh nghiệp |
| L10 | **Chiều cao thanh trên** | 64px (đa số), 56px (28–30, 48), tự động (09, 46, 49–51) | **64px** trên desktop, **56px** trên mobile |

## 8. Nội dung trong thiết kế lệch với SRS v2

Đây không phải lỗi thiết kế, nhưng sẽ dẫn tới code sai nếu làm đúng theo màn hình.

| # | Trong thiết kế | SRS v2 / CLAUDE.md | Gợi ý |
|---|---|---|---|
| N1 | **Thang điểm /100**: 08, 11, 13, 23, 25, 40, 42. Ví dụ "84/100" ở trang chủ | Nhận xét theo **thang 1–4**. Các màn hình 10, 39, 51 đã dùng "/4" | Đổi về /4. Riêng điểm CV (11, 40) để giai đoạn sau |
| N2 | **"3 buổi miễn phí mỗi tháng"** và gói Pro: 38, 43, 47 | **3 buổi/người/ngày**; chưa có thanh toán | Sửa câu chữ; bỏ "Nâng cấp Pro" |
| N3 | Đăng nhập/đăng ký bằng **Google, GitHub**; đăng ký hỏi "nhà tuyển dụng hay người tìm việc" (14) | Chỉ email và mật khẩu; mọi tài khoản đăng ký là `JOB_SEEKER` | Bỏ nút Google/GitHub và bước chọn vai trò |
| N4 | Vị trí Fullstack, Data, Mobile; cấp độ Middle, Senior (38) | Bản đầu: Backend, Frontend; Intern, Fresher, Junior | Danh sách vị trí đọc từ cấu hình (`GET /tracks`) |
| N5 | Thiết lập buổi chọn giọng nói, viết code, thời lượng (38); phòng luyện có giọng nói và code (09); nhận xét có phân tích giọng nói và so sánh code (10) | Bản đầu chỉ có dạng chữ | Giữ thiết kế cho giai đoạn sau; ẩn các phần này ở bản đầu |

## 9. Danh mục 51 màn hình theo phạm vi SRS v2

- **Bản đầu** (dùng được, có thể cần sửa theo mục 8): 01 Đăng nhập · 08 Trang chủ người tìm việc · 10 Nhận xét (bỏ phần giọng nói/code) · 13 Trang giới thiệu · 14 Đăng ký · 15 Xác thực email (nếu chốt câu hỏi 9 của SRS) · 16 Quên mật khẩu · 17 Đặt lại mật khẩu · 21 Tài khoản của tôi (nơi đặt nút xóa dữ liệu) · 38 Thiết lập buổi luyện · 39 Tiến bộ · 46 Bảng thông báo · 47 Các trạng thái hệ thống · 51 Kết quả buổi luyện (mobile).
- **Giai đoạn sau:** 09 Luyện với AI (giọng nói và code) · 11 Chấm CV · 12 Soạn CV · 40 CV của tôi · 41 Kiểm tra thông tin tách từ CV · 42 Thư xin việc · 43 Gói dịch vụ · 44 Thanh toán · 45 Thanh toán thành công · 18, 19 Xác thực 2 lớp.
- **Ngoài phạm vi** (hướng doanh nghiệp): 02–07 · 20 Tham gia tổ chức · 22–37 · 48 Mở link mời (mobile) · 49 Lịch hôm nay (mobile) · 50 Thông báo (mobile, đang theo ngữ cảnh phỏng vấn viên).
- **Còn thiếu cho bản đầu:**
  - Phòng luyện **dạng chữ**: chat, "Câu 2/5", "AI đang suy nghĩ", chữ hiện dần.
  - Hộp đồng ý xử lý dữ liệu.
  - Hộp xác nhận "Xóa toàn bộ dữ liệu luyện tập".
  - Trạng thái "hết 3 buổi hôm nay".
  - Trạng thái "hệ thống tạm ngưng" khi chạm trần chi phí.
  - Trạng thái "AI lỗi", kèm nút thử lại.
  - Danh sách buổi đã luyện, có nút xóa từng buổi.
