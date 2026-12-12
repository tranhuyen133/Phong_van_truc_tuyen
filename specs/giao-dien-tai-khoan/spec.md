# Giao diện tài khoản
Trạng thái: Nháp

## Mục tiêu
Người tìm việc cần một cửa vào sản phẩm: tạo tài khoản (xác nhận đủ 16 tuổi), xác minh email, đăng nhập, lấy lại mật khẩu,
và một trang để xem tài khoản, xóa dữ liệu luyện tập hoặc xóa hẳn tài khoản (Nghị định 13). Spec này dựng giao diện frontend
cho 6 màn nhóm Tài khoản theo thiết kế Stitch, kèm nền giao diện dùng chung (design tokens, component `ui/`, `src/lib/api.ts`)
mà các màn sau (buổi luyện, tiến bộ) sẽ dùng lại. Backend còn thiếu nhiều API cho nhóm này; spec chỉ ghi rõ chỗ thiếu,
không làm backend.

## Phạm vi
Có:
- Nền giao diện: design tokens trong `frontend/src/app/globals.css` (theo `docs/he-thong-thiet-ke.md` mục 1–4), font,
  component dùng chung trong `frontend/src/components/ui/`, khung trang xác thực và khung ứng dụng (thanh bên, thanh trên).
- `frontend/src/lib/api.ts` (mới): lớp gọi backend duy nhất, kiểu lỗi chung, gắn JWT.
- Lưu phiên đăng nhập phía trình duyệt, chặn trang cần đăng nhập, đăng xuất.
- 6 màn: Đăng nhập, Đăng ký, Xác thực email, Quên mật khẩu, Đặt lại mật khẩu, Tài khoản của tôi.
- Mỗi màn: hiển thị, validate form, đang gửi, lỗi từ API, điều hướng sau thành công; bố cục 1366px và 390px.
- Test component và Playwright chụp màn hình (API giả cho màn chưa có backend).

Không:
- Mọi thay đổi backend (API, bảng, gửi email, giới hạn tần suất). Ghi ở mục "Phụ thuộc backend"; đề xuất spec backend riêng `specs/tai-khoan/`
  (SRS v2 mục 4.1 đã gán FR-01a, FR-01b, FR-22 cho spec `tai-khoan`).
- Màn Bật 2FA, Nhập mã 2FA, Tham gia tổ chức (SRS v2 mục 5; `docs/thiet-ke/danh-sach.md` #6, #7, #9).
- Đăng nhập/đăng ký Google, GitHub (SRS v2 mục 5), trừ khi D8 chọn khác.
- Trang giới thiệu `/`, trang chủ người tìm việc `/trang-chu`, bảng thông báo, hộp đồng ý xử lý dữ liệu (FR-02, thuộc `buoi-luyen-chu`).
- Giao diện tiếng Anh (SRS v2 mục 5).
- Tạo màn mới trên Stitch (quyết định của người dùng).

## Quyết định cần chọn (Stitch lệch SRS v2 / quy tắc đã chốt)
Mặc định theo CLAUDE.md: lệch thì theo quy tắc/SRS. Người dùng muốn bám Stitch nên mỗi điểm dưới đây chọn riêng.
Ghi lựa chọn vào cột "Chọn" (S = theo Stitch, R = theo SRS/quy tắc, hoặc phương án khác). Tiêu chí nghiệm thu viết theo khuyến nghị;
chọn khác thì sửa tiêu chí tương ứng trước khi duyệt.

### Chung cho cả nhóm (quy tắc `docs/he-thong-thiet-ke.md` mục 7)
| # | Điểm lệch | Theo Stitch | Theo quy tắc/SRS | Khuyến nghị | Chọn |
|---|---|---|---|---|---|
| D1 | Viền nút chính (L1) | Viền đậm `outline-strong` ở mọi nút chính của 6 màn | Không viền | R | |
| D2 | Ô logo (L2) | Ô xanh `primary` | Ô vàng `accent`, viền đậm | R | |
| D3 | Ô nhập (L4, L5) | Nền `surface` (#F8FAFC), cao ≈ 40–44px (py-2/py-2.5) | Nền trắng `surface-container`, cao 40px, bo 10px | R | |
| D4 | Thẻ (L7) | Khung đăng nhập/đăng ký và thẻ Tài khoản có `shadow-sm` | Bo 14px, không bóng (bóng chỉ cho hộp thoại) | R | |
| D5 | Khoảng cách lẻ (L8) | `gap-3.5`, `gap-1.5`, `py-2.5`, `px-3.5` | Lưới 4px | R | |
| D6 | Mục menu đang chọn (L3), màn Tài khoản | Nền xanh đặc, chữ trắng | Nền vàng, viền đậm | R | |
| D7 | Màn Xác thực email, Quên mật khẩu, Đặt lại mật khẩu | Vẽ 2–3 thẻ trạng thái cạnh nhau trên một trang | (Không có quy tắc) Mỗi route chỉ hiện một thẻ theo trạng thái hiện tại, căn giữa, rộng bằng một cột Stitch (≈ 432px / 368px) | Một thẻ | |

### Đăng nhập (`dang-nhap.png`)
| # | Điểm lệch | Theo Stitch | Theo SRS | Khuyến nghị | Chọn |
|---|---|---|---|---|---|
| D8 | Đăng nhập/đăng ký bằng Google, GitHub (cả màn Đăng ký) | Dòng "hoặc" + 2 nút | Ngoài phạm vi (mục 5; he-thong-thiet-ke N3) | R: bỏ dòng "hoặc" và 2 nút | |
| D9 | Panel giới thiệu bên trái (cả màn Đăng ký) | "Phỏng vấn kỹ thuật như một buổi cùng viết code với đồng nghiệp", khung code có con trỏ "Trần Minh/Nguyễn Lan", "Phòng #04"; câu phụ form "vào phòng phỏng vấn hoặc luyện tập cùng AI"; Đăng ký: "...cải thiện CV theo JD" | Sản phẩm là luyện phỏng vấn với AI (mục 1); CV ngoài phạm vi | Giữ bố cục 2 cột, badge, nét gạch chân `accent`; thay tiêu đề, mô tả bằng câu chữ người dùng duyệt (xem câu hỏi Q1); bỏ khung code cộng tác | |
| D10 | Ô "Ghi nhớ đăng nhập" | Có, tích sẵn | SRS không nói; JWT hết hạn sau 12 giờ, không có refresh (`backend/src/auth/auth.module.ts`) | S, không tích sẵn: tích → lưu token `localStorage`, không tích → `sessionStorage`. Phiên tối đa 12 giờ dù có tích | |

### Đăng ký (`dang-ky.png`, HTML bước 2 ẩn trong `html/dang-ky.html`)
| # | Điểm lệch | Theo Stitch | Theo SRS | Khuyến nghị | Chọn |
|---|---|---|---|---|---|
| D11 | Bước 1/2 "Bạn là ai?" (nhà tuyển dụng / người tìm việc), ô "Tên công ty" | Có | Mọi tài khoản đăng ký là người tìm việc (FR-01; N3) | R: vào thẳng form bước 2, bỏ thanh "Bước x/2", bỏ ô Tên công ty, bỏ nút "Quay lại" | |
| D12 | Ô "Tôi đủ 16 tuổi" | Không có | Bắt buộc (FR-01a, NFR-20a) | R: thêm ô riêng, không tích sẵn, bắt buộc; dùng cùng component Checkbox với ô điều khoản | |
| D13 | Ô "Tôi đồng ý Điều khoản sử dụng và Chính sách bảo vệ dữ liệu cá nhân" | Có, **tích sẵn** | Đồng ý xử lý dữ liệu xin ở lần tạo buổi đầu (FR-02); chưa có trang Điều khoản/Chính sách; đồng ý không được tích sẵn (NFR-18) | Bỏ ở bản này, thêm lại khi có văn bản (Q2). Nếu giữ: không tích sẵn, bắt buộc, có link tới trang thật | |
| D14 | Quy tắc mật khẩu | Gợi ý "Ít nhất 8 ký tự, có chữ hoa và số" + thanh độ mạnh 3 nấc | Backend chỉ yêu cầu 8–128 ký tự (`backend/src/auth/auth.dto.ts`) | Gợi ý "Ít nhất 8 ký tự"; giữ thanh độ mạnh như gợi ý, không chặn gửi. Muốn bắt chữ hoa và số thì phải sửa cả backend | |
| D15 | Câu phụ "Bắt đầu luyện phỏng vấn AI và chấm điểm CV" | Có | CV ngoài phạm vi | Bỏ "và chấm điểm CV" | |

### Xác thực email (`xac-thuc-email.png`)
| # | Điểm lệch | Theo Stitch | Theo SRS | Khuyến nghị | Chọn |
|---|---|---|---|---|---|
| D16 | Nút chính "Mở Gmail" (mở `mail.google.com`) | Luôn hiện | Không nói | Chỉ hiện khi email đuôi `@gmail.com`; email khác không có nút chính, chỉ còn "Gửi lại email" | |
| D17 | Link "Đổi email" về trang Đăng ký | Có | Không có API đổi email; đăng ký lại tạo tài khoản thứ hai, email cũ vẫn bị chiếm | Bỏ | |
| D18 | Trạng thái link hết hạn / không hợp lệ | Không có | Link hết hạn sau 24 giờ, gửi lại được (FR-01b) | Thêm thẻ lỗi dựng lại từ thẻ "Link đã hết hạn" của màn Đặt lại mật khẩu (cùng component), chữ "24 giờ", nút "Gửi lại email xác thực" | |
| D19 | Đếm ngược "Gửi lại email (sau 45 giây)" | Có | Chỉ nói có giới hạn tần suất (NFR-15) | S: khóa nút 45 giây phía trình duyệt; backend vẫn là nơi chặn thật (429) | |

### Quên mật khẩu, Đặt lại mật khẩu (`quen-mat-khau.png`, `dat-lai-mat-khau.png`)
| # | Điểm lệch | Theo Stitch | Theo SRS | Khuyến nghị | Chọn |
|---|---|---|---|---|---|
| D20 | Cả luồng quên/đặt lại mật khẩu | Có 2 màn, link hiệu lực 30 phút, dùng một lần | **Không có FR, không có API** trong SRS v2 | S: dựng 2 màn; cần bổ sung FR vào SRS và API vào spec backend (thời hạn link: Q6) | |
| D21 | Thẻ form hiện email tài khoản + nhãn "Liên kết hợp lệ" | Có | (Không có) | Không hiện email, không nhãn: biết link hỏng khi gửi form (đỡ một API kiểm tra token) | |

### Tài khoản của tôi (`tai-khoan-cua-toi.png`)
| # | Điểm lệch | Theo Stitch | Theo SRS/quy tắc | Khuyến nghị | Chọn |
|---|---|---|---|---|---|
| D22 | Khung ứng dụng | Thanh bên phỏng vấn viên (Bảng điều khiển, Lịch phỏng vấn, Ngân hàng câu hỏi, Ứng viên, Báo cáo, Cài đặt), ô tìm "ứng viên", vai trò "Phỏng vấn viên", chuông, thẻ "Nhịp phỏng vấn tuần này" | Menu người tìm việc (he-thong-thiet-ke 5.4): Trang chủ · Luyện phỏng vấn · CV của tôi · Tiến bộ · Gói dịch vụ; CV và Gói dịch vụ ngoài phạm vi | Thanh bên: Trang chủ, Luyện phỏng vấn, Tiến bộ, Tài khoản (mục trỏ tới trang chưa có: Q4). Thanh trên: bỏ ô tìm kiếm, bỏ chuông; giữ tên + ảnh chữ cái đầu, menu có "Đăng xuất". Bỏ thẻ "Nhịp phỏng vấn" | |
| D23 | Hồ sơ: ảnh đại diện (Đổi/Gỡ ảnh), Số điện thoại, Chức danh, câu "hiển thị với ứng viên và đồng nghiệp trong Công ty Demo", nút "Lưu hồ sơ" | Có | Không có FR; Nghị định 13 nên thu tối thiểu dữ liệu; không có API sửa hồ sơ | Chỉ Họ tên và Email (chỉ đọc), nhãn "Đã xác thực"/"Chưa xác thực" + nút gửi lại. Sửa họ tên: Q5 | |
| D24 | Đổi mật khẩu (3 ô + "Cập nhật mật khẩu") | Có | Không có FR, không có API | Giữ nếu D20 chọn S (cùng đợt backend); nếu không thì bỏ | |
| D25 | Xác thực 2 lớp (badge "Đang bật", công tắc, "Quản lý mã dự phòng") | Có | Ngoài phạm vi (mục 5) | R: bỏ | |
| D26 | Phiên đăng nhập (danh sách thiết bị, vị trí, "Đăng xuất" từ xa) | Có | Không có FR; JWT không trạng thái nên không liệt kê/thu hồi được; lưu thiết bị + vị trí là thêm dữ liệu cá nhân | R: bỏ; chỉ có "Đăng xuất" thiết bị này | |
| D27 | Tài khoản liên kết Google/GitHub | Có | Ngoài phạm vi | R: bỏ | |
| D28 | Menu phụ "Thông báo", "Ngôn ngữ" | Có mục menu, không có nội dung | Giao diện chỉ tiếng Việt (mục 5); chưa có thông báo | R: bỏ cả hai | |
| D29 | Vùng nguy hiểm | Chỉ "Xóa tài khoản", chữ nói "lịch sử phỏng vấn, nhận xét scorecard", không hộp xác nhận, không nhập lại mật khẩu | FR-22: nhập lại mật khẩu; FR-14: "Xóa toàn bộ dữ liệu luyện tập"; he-thong-thiet-ke 9 ghi đây là nơi đặt nút xóa dữ liệu | Hai hàng: "Xóa toàn bộ dữ liệu luyện tập" (hộp xác nhận) và "Xóa tài khoản" (hộp xác nhận có ô mật khẩu); hộp thoại theo he-thong-thiet-ke 5.5; chữ mô tả theo FR-13/FR-22 | |

### Bố cục 390px (Stitch nhóm này chỉ có bản desktop)
| # | Điểm | Theo HTML Stitch | Khuyến nghị | Chọn |
|---|---|---|---|---|
| D30 | Đăng nhập, Đăng ký dưới 1024px | `grid-cols-1 lg:grid-cols-12`: panel giới thiệu xếp chồng **trên** form | Ẩn panel giới thiệu dưới `lg`, chỉ giữ logo trên form, để form nằm trong màn đầu | |
| D31 | Tài khoản của tôi ở 390px | Không có | Theo he-thong-thiet-ke 5.4 và L10: thanh trên 56px + thanh dưới cố định thay thanh bên; menu phụ thành hàng tab cuộn ngang; các khối xếp 1 cột | |

## Luồng người dùng
Trang mặc định sau đăng nhập gọi là `TRANG_SAU_DANG_NHAP` (một hằng số; giá trị: Q3).

1. **Đăng ký** `/dang-ky`: nhập Họ tên, Email, Mật khẩu, Nhập lại mật khẩu, tích "Tôi đủ 16 tuổi" → "Tạo tài khoản".
   - Validate tại trình duyệt trước khi gọi API: họ tên không rỗng sau khi bỏ khoảng trắng, ≤ 120 ký tự; email hợp lệ, ≤ 255;
     mật khẩu 8–128 ký tự; nhập lại khớp; đã tích 16 tuổi. Sai → báo dưới ô, không gọi API.
   - Thành công (201): lưu token, chuyển `/xac-thuc-email`.
   - 409 → lỗi ở ô Email "Email đã được sử dụng" kèm link Đăng nhập. 400 → hiện từng thông điệp backend. 429/mạng/5xx → thông báo chung.
2. **Xác thực email** `/xac-thuc-email`:
   - Không có `?token`, đã đăng nhập, chưa xác thực → thẻ "Kiểm tra hộp thư của bạn", email lấy từ `GET /auth/me` (không đưa email lên URL).
     Nút "Gửi lại email" khóa 45 giây kể từ lúc vào trang và sau mỗi lần gửi (D19). 429 → "Bạn đã gửi quá nhiều lần, thử lại sau".
   - Không có token, đã xác thực → chuyển `TRANG_SAU_DANG_NHAP`. Chưa đăng nhập → `/dang-nhap?next=/xac-thuc-email`.
   - Có `?token` (người dùng bấm link trong email): xóa token khỏi URL (`router.replace`), gọi `POST /auth/verify-email` đúng một lần, hiện "Đang xác thực…".
     Thành công → thẻ "Email đã được xác thực", nút "Tiếp tục" → `TRANG_SAU_DANG_NHAP` (chưa đăng nhập → `/dang-nhap`).
     400 → thẻ "Link đã hết hạn hoặc không hợp lệ" (D18), nút gửi lại (đã đăng nhập) hoặc "Đăng nhập để gửi lại".
3. **Đăng nhập** `/dang-nhap`: Email, Mật khẩu (nút hiện/ẩn), "Ghi nhớ đăng nhập" (D10), link "Quên mật khẩu?", link "Đăng ký".
   - Validate: email hợp lệ, mật khẩu không rỗng.
   - 200 → lưu token, chuyển `?next` nếu là đường dẫn nội bộ an toàn, ngược lại `TRANG_SAU_DANG_NHAP`.
   - 401 → khối lỗi "Email hoặc mật khẩu không đúng" dưới ô mật khẩu, hai ô viền `error` (như Stitch); giữ email.
   - Đã đăng nhập mà mở `/dang-nhap` hoặc `/dang-ky` → chuyển `TRANG_SAU_DANG_NHAP`.
4. **Quên mật khẩu** `/quen-mat-khau`: nhập email → "Gửi link đặt lại". Thành công → thẻ "Đã gửi hướng dẫn đặt lại", câu
   "Nếu email tồn tại, bạn sẽ nhận được link trong vài phút" và khối "Mẹo nhỏ" (không lộ email có tồn tại hay không). 429/mạng → thông báo.
5. **Đặt lại mật khẩu** `/dat-lai-mat-khau?token=…`: xóa token khỏi URL nhưng giữ trong bộ nhớ trang; form Mật khẩu mới + Nhập lại + thanh độ mạnh.
   - Không có token → thẻ "Link đã hết hạn hoặc đã được dùng", nút "Gửi link mới" → `/quen-mat-khau`.
   - Thành công → thẻ "Đổi mật khẩu thành công", nút "Đăng nhập" → `/dang-nhap`. 400 token → thẻ hết hạn như trên. 400 mật khẩu → lỗi dưới ô.
6. **Tài khoản của tôi** `/tai-khoan` (cần đăng nhập): khung ứng dụng (D22); mục Hồ sơ (D23), Bảo mật (D24–D27), Vùng nguy hiểm (D29).
   - Đang tải → khung chờ. 401 → xóa token, `/dang-nhap?next=/tai-khoan`.
   - "Xóa toàn bộ dữ liệu luyện tập" → hộp xác nhận → `DELETE /me/practice-data` → thông báo "Đã xóa toàn bộ dữ liệu luyện tập".
   - "Xóa tài khoản" → hộp xác nhận có ô mật khẩu (nút xác nhận khóa khi ô trống) → `DELETE /me` → xóa token → `/dang-nhap` kèm thông báo
     "Tài khoản đã được xóa". Sai mật khẩu → lỗi trong hộp, vẫn đăng nhập (xem Q7 về mã lỗi).
   - "Đăng xuất" → xóa token → `/dang-nhap`.

Lỗi chung mọi màn: mất mạng hoặc 5xx → "Không kết nối được máy chủ, vui lòng thử lại"; nút gửi bật lại; dữ liệu đã nhập giữ nguyên.
Token hết hạn (401) ở trang cần đăng nhập → xóa token, chuyển `/dang-nhap?next=<đường dẫn hiện tại>`.

## Dữ liệu
Spec này **không** thay đổi Prisma, không có migration.

Phía trình duyệt: chỉ lưu `accessToken` (D10: `localStorage` hoặc `sessionStorage`). Không lưu mật khẩu, không lưu email riêng,
không đặt email hay token vào URL lâu hơn lúc đọc.

Backend cần (thuộc spec backend, SRS v2 mục 6): `users.age_confirmed_at`, `users.email_verified_at`; nơi lưu token xác minh email
và token đặt lại mật khẩu (băm, có hạn, dùng một lần).

## API
Frontend chỉ gọi qua `frontend/src/lib/api.ts`. Lỗi backend dạng NestJS `{ statusCode, message }`, `message` là chuỗi hoặc mảng chuỗi
(ValidationPipe trong `backend/src/app.setup.ts`).

| Method | Đường dẫn | Vai trò | Request | Response | Lỗi | Tình trạng |
|---|---|---|---|---|---|---|
| POST | `/auth/register` | @Public | `{ name, email, password, ageConfirmed: true }` | 201 `{ accessToken, user }` | 400, 409, 429 | **Có**, nhưng **thiếu** `ageConfirmed` (FR-01a). Hiện `forbidNonWhitelisted` làm request có `ageConfirmed` bị **400** |
| POST | `/auth/login` | @Public | `{ email, password }` | 200 `{ accessToken, user }` | 400, 401, 429 | **Có** (`backend/src/auth/auth.controller.ts`); 429 chưa có (NFR-15) |
| GET | `/auth/me` | mọi vai trò | — | 200 `{ id, email, name, role }` | 401 | **Có**; **thiếu** trường trạng thái xác minh email (đề xuất `emailVerified: boolean`) |
| POST | `/auth/verify-email` | @Public | `{ token }` | 200 (đề xuất `{ email }`) | 400 token sai/hết hạn | **Thiếu** (SRS mục 7) |
| POST | `/auth/resend-verification` | mọi vai trò | — | 204 (đề xuất) | 429, (đề xuất 409 đã xác minh) | **Thiếu** (SRS mục 7) |
| POST | `/auth/forgot-password` | @Public | `{ email }` | 204 dù email có tồn tại hay không | 400, 429 | **Thiếu**, **không có trong SRS** (D20) |
| POST | `/auth/reset-password` | @Public | `{ token, password }` | 204 | 400 | **Thiếu**, **không có trong SRS** (D20) |
| DELETE | `/me` | JOB_SEEKER | `{ password }` | 204 | 401 sai mật khẩu (Q7) | **Thiếu** (FR-22) |
| DELETE | `/me/practice-data` | JOB_SEEKER | — | 204 | | **Thiếu** (FR-14, spec `buoi-luyen-chu`; bảng luyện tập chưa có) |
| PATCH | `/me` | JOB_SEEKER | `{ name }` | 200 `PublicUser` | 400 | **Thiếu**, không có trong SRS; chỉ cần nếu Q5 chọn sửa họ tên |
| POST | `/me/password` | JOB_SEEKER | `{ currentPassword, newPassword }` | 204 | 400, 401 (Q7) | **Thiếu**, không có trong SRS; chỉ cần nếu D24 giữ |

Màn và API:

| Màn | API đã có | API thiếu |
|---|---|---|
| Đăng nhập | login | (429) |
| Đăng ký | register | trường `ageConfirmed` |
| Xác thực email | me | verify-email, resend-verification, trạng thái xác minh trong me |
| Quên mật khẩu | — | forgot-password |
| Đặt lại mật khẩu | — | reset-password |
| Tài khoản của tôi | me | DELETE /me, DELETE /me/practice-data, (PATCH /me, POST /me/password tùy D23/D24) |

### Phụ thuộc backend
1. **CORS**: `backend/src/main.ts` chưa bật CORS; trình duyệt ở :3000 gọi :4000 sẽ bị chặn. Không làm được màn nào nếu chưa xử lý (Q8).
2. Spec backend `specs/tai-khoan/spec.md` (chưa có): FR-01a, FR-01b, FR-22, quên/đặt lại mật khẩu (nếu D20 = S), trạng thái xác minh trong `/auth/me`,
   giới hạn tần suất (NFR-15), gửi email (SRS câu hỏi 12: chưa chọn nhà cung cấp SMTP).
3. `DELETE /me/practice-data` thuộc spec `buoi-luyen-chu`.
4. Trong lúc chờ: màn và test frontend dùng API giả (mock `fetch` trong test component, `page.route` trong Playwright).
   Đăng ký thật với backend hiện tại sẽ trả 400 vì `ageConfirmed` (Q9).

## Frontend

### Dùng lại / sửa
- `frontend/src/app/layout.tsx` (sửa): `lang="vi"`, metadata tiếng Việt, font Plus Jakarta Sans, Be Vietnam Pro, JetBrains Mono qua `next/font/google`
  (có sẵn trong Next, subset `latin` + `vietnamese`), bỏ Geist.
- `frontend/src/app/globals.css` (sửa): bỏ biến mẫu và chế độ tối; khai báo token bằng `@theme` của Tailwind 4 (đã cài `tailwindcss` 4.3.3):
  16 màu + các màu `on-*` (he-thong-thiet-ke mục 1 và HTML Stitch), 12 cỡ chữ kèm dòng/giãn chữ/độ đậm (mục 2),
  7 khoảng cách (mục 3), bo góc `sm` 6 / mặc định 10 / `lg` 14 / `full` (mục 4), thời gian chuyển động 120ms và 200ms.
- `frontend/src/app/page.tsx`: trang mẫu Next hiện tại; cách xử lý ở Q3.

### Mới
- `src/lib/api.ts`: `ApiError { status: number; messages: string[] }` (lỗi mạng: `status = 0`), hàm `request<T>()` gắn `Authorization: Bearer`
  khi có token, base URL từ `NEXT_PUBLIC_API_URL` (đã có trong `.env.example`) hoặc proxy (Q8); các hàm có kiểu:
  `login`, `register`, `getMe`, `verifyEmail`, `resendVerification`, `forgotPassword`, `resetPassword`, `deleteAccount`, `deletePracticeData`
  (+ `updateProfile`, `changePassword` tùy D23/D24). Kiểu `PublicUser`, `AuthResult` khai báo lại ở frontend, khớp `backend/src/auth/auth.service.ts`.
- `src/lib/session.ts`: đọc/ghi/xóa token; `safeNext(path)` chỉ nhận đường dẫn bắt đầu bằng `/`, không bắt đầu bằng `//`, không chứa `\`.
- Route group: `src/app/(xac-thuc)/` cho 5 màn công khai, `src/app/(ung-dung)/` cho `/tai-khoan` với layout kiểm tra đăng nhập phía client
  (token ở storage nên không chặn được bằng middleware).
- `src/components/ui/` (theo he-thong-thiet-ke mục 5 và quy tắc mục 7):
  - `Button`: biến thể `primary | secondary | danger | link`, cỡ `sm 32px | md 40px | lg 44px`, `loading` (khóa nút, `aria-busy`), icon trước chữ cách 8px.
  - `TextField`, `PasswordField` (nút hiện/ẩn có `aria-label`), `Checkbox`: có `label` gắn `htmlFor`, `hint`, `error` (`aria-invalid`, `aria-describedby`).
  - `PasswordStrength`: 3 nấc (Yếu/Trung bình/Mạnh) theo HTML Stitch, chỉ gợi ý.
  - `Alert`: `error | success | info | tip` (nền `*-container`, icon).
  - `Badge`, `Card`, `Logo`, `Icon` (Material Symbols Outlined; cách tải chốt ở `/plan`), `StatusIcon` (vòng tròn icon thành công/lỗi như Stitch),
    `Divider`, `Dialog` (lớp phủ 40%, `max-w-md`, Esc đóng, giữ focus trong hộp, trả focus về nút mở), `Skeleton`.
  - Bố cục: `AuthSplitLayout` (đăng nhập/đăng ký), `AuthStatusLayout` (logo + link "Quay lại đăng nhập" + một thẻ), `AppShell` (`Sidebar`, `Topbar`, `MobileNav`).
- Trang: `/dang-nhap`, `/dang-ky`, `/xac-thuc-email`, `/quen-mat-khau`, `/dat-lai-mat-khau`, `/tai-khoan` (route theo `docs/thiet-ke/danh-sach.md`).

### Trạng thái mỗi trang
| Trang | Trạng thái |
|---|---|
| Đăng nhập | nhập, lỗi validate, đang gửi, lỗi 401, lỗi chung |
| Đăng ký | nhập, lỗi validate, đang gửi, lỗi 409, lỗi 400 từ API, lỗi chung |
| Xác thực email | chờ xác thực (đếm ngược/gửi lại/đã gửi/429), đang xác thực, thành công, link hết hạn |
| Quên mật khẩu | nhập, lỗi validate, đang gửi, đã gửi, lỗi chung |
| Đặt lại mật khẩu | nhập, lỗi validate, đang gửi, thành công, link hết hạn |
| Tài khoản | đang tải, đã tải, hộp xóa dữ liệu (mở/đang xóa/thành công/lỗi), hộp xóa tài khoản (mở/đang xóa/sai mật khẩu/lỗi) |

### Kiểm tra giao diện
- Playwright chụp từng route ở **1366px** và **390px**, mỗi trạng thái chính một ảnh, API giả bằng `page.route`.
- **1366px**: đặt cạnh ảnh Stitch (Đăng nhập 1440px, còn lại 1280px; khác bề rộng nên so bố cục, thứ tự, chữ, token, không so từng điểm ảnh).
- **390px**: không có ảnh Stitch. So với: (a) thứ tự nội dung của ảnh desktop, (b) quy tắc mobile của he-thong-thiet-ke (L10, 5.4) và D30, D31.
  Kiểm tra thêm: không cuộn ngang, nút và ô nhập cao ≥ 40px, chữ không tràn.
- Liệt kê mọi chỗ khác biệt (kể cả khác do D1–D31) trong `docs/nhat-ky.md`; nơi lưu ảnh chụp chốt ở `/plan`.

## Ràng buộc
- **Chi phí AI**: không gọi AI; không ảnh hưởng hạn mức hay trần.
- **Nghị định 13**: xác nhận 16 tuổi trước khi tạo tài khoản (NFR-20a); xóa dữ liệu luyện tập và xóa tài khoản dễ tìm, có xác nhận (FR-14, FR-22);
  không thu thêm dữ liệu cá nhân ngoài họ tên + email (D23, D26); ô đồng ý (nếu có) không tích sẵn; không có audio.
- **Bảo mật**: không log mật khẩu, token (NFR-22); xóa token xác minh/đặt lại khỏi URL ngay khi đọc; `?next` chống chuyển hướng ra ngoài;
  không dùng `dangerouslySetInnerHTML`; `autocomplete` đúng (`email`, `current-password`, `new-password`); link ngoài có `rel="noopener noreferrer"`;
  thông báo quên mật khẩu không lộ email có tồn tại; token trong `localStorage` đọc được bởi script nếu có XSS (Q10).
- **Kỹ thuật**: TypeScript strict, không `any`; chỉ dùng design tokens, không mã màu, không cỡ chữ/màu tùy ý (`text-[…]`, `bg-[…]`), không màu/cỡ chữ
  Tailwind gốc; không dán HTML Stitch; component/trang không gọi `fetch` trực tiếp.
- **Thư viện test**: frontend chưa có công cụ test (`frontend/package.json` không có script `test`; script gốc `test:e2e` trỏ tới `frontend test:e2e` chưa tồn tại).
  Cần thêm Vitest + Testing Library + jsdom và Playwright: phải hỏi người dùng trước (CLAUDE.md quy trình 4), xem Q11.

## Tiêu chí nghiệm thu
Viết theo khuyến nghị của D1–D31. API giả trừ khi ghi "backend thật".

Nền giao diện
- [ ] `globals.css` khai báo đủ 16 token màu nền ở he-thong-thiet-ke mục 1 (kèm `on-*`), 12 token cỡ chữ, 7 token khoảng cách, 4 bo góc (test đọc file kiểm tra từng tên).
- [ ] Test quét `frontend/src/**/*.{ts,tsx,css}` (trừ khối `@theme`): không có mã màu hex/rgb, không có lớp giá trị tùy ý `text-[`, `bg-[`, `border-[`, không có màu Tailwind gốc (`blue-`, `zinc-`, `gray-`…) hay cỡ chữ gốc (`text-sm`, `text-lg`…).
- [ ] Test quét: chỉ `src/lib/api.ts` chứa lời gọi `fetch(`.
- [ ] `pnpm typecheck` và `pnpm lint` pass; ESLint bật `@typescript-eslint/no-explicit-any` ở mức lỗi.
- [ ] Trang render ra `<html lang="vi">`, tiêu đề không còn "Create Next App".
- [ ] `Button` khi `loading`: có `disabled` và `aria-busy="true"`; bấm hai lần chỉ gọi `onClick`/submit một lần.
- [ ] `TextField` có `error`: ô có `aria-invalid="true"` và `aria-describedby` trỏ tới phần tử chứa câu lỗi.
- [ ] `PasswordField`: bấm nút hiện/ẩn đổi `type` giữa `password` và `text`.
- [ ] `Dialog`: mở thì focus vào phần tử đầu tiên trong hộp; Esc đóng; đóng xong focus về nút đã mở hộp.

`api.ts` và phiên
- [ ] Response 409 `{ message: "Email đã được sử dụng" }` → `ApiError` có `status 409`, `messages ["Email đã được sử dụng"]`; response 400 có `message` là mảng → `messages` đúng mảng đó.
- [ ] `fetch` ném lỗi mạng → `ApiError` có `status 0`.
- [ ] Có token → request có header `Authorization: Bearer <token>`; không có token → không có header này.
- [ ] `safeNext`: `/tai-khoan` → giữ; `https://x.com`, `//x.com`, `/\x.com`, rỗng → trả `TRANG_SAU_DANG_NHAP`.
- [ ] Trang cần đăng nhập nhận 401 từ `GET /auth/me` → token bị xóa, chuyển `/dang-nhap?next=/tai-khoan`.

Đăng nhập
- [ ] Hiển thị tiêu đề "Chào mừng trở lại", ô Email, ô Mật khẩu, ô "Ghi nhớ đăng nhập" chưa tích, nút "Đăng nhập", link "Quên mật khẩu?" tới `/quen-mat-khau`, link "Đăng ký" tới `/dang-ky`; không có nút Google/GitHub.
- [ ] Email "abc" → hiện "Email không hợp lệ", không gọi API; mật khẩu trống → báo lỗi, không gọi API.
- [ ] Đang gửi: nút khóa, chữ "Đang đăng nhập…"; bấm thêm không tạo request thứ hai.
- [ ] API trả 401 → hiện "Email hoặc mật khẩu không đúng", hai ô có `aria-invalid="true"`, ô email giữ giá trị.
- [ ] API trả 200, "Ghi nhớ" tích → token ở `localStorage`; không tích → token ở `sessionStorage`, `localStorage` không có.
- [ ] 200 với `?next=/tai-khoan` → chuyển `/tai-khoan`; với `?next=//x.com` → chuyển `TRANG_SAU_DANG_NHAP`.
- [ ] Đã có token hợp lệ mở `/dang-nhap` hoặc `/dang-ky` → chuyển `TRANG_SAU_DANG_NHAP`.
- [ ] Lỗi mạng hoặc 500 → hiện "Không kết nối được máy chủ, vui lòng thử lại", nút bật lại.
- [ ] (Backend thật) đăng nhập bằng tài khoản seed thành công và vào được `/tai-khoan`.

Đăng ký
- [ ] Hiển thị ô Họ tên, Email, Mật khẩu, Nhập lại mật khẩu, ô "Tôi đủ 16 tuổi" chưa tích, nút "Tạo tài khoản", link "Đăng nhập"; không có "Bước 1/2", thẻ chọn vai trò, ô "Tên công ty", nút Google/GitHub.
- [ ] Không tích "Tôi đủ 16 tuổi" → lỗi tại ô đó, không gọi API.
- [ ] Nhập lại mật khẩu khác → "Mật khẩu nhập lại không khớp", không gọi API.
- [ ] Mật khẩu 7 ký tự → "Mật khẩu tối thiểu 8 ký tự", không gọi API; mật khẩu 129 ký tự bị chặn.
- [ ] Họ tên chỉ có khoảng trắng → "Tên không được để trống", không gọi API.
- [ ] Body gửi đi đúng `{ name, email, password, ageConfirmed: true }`, không có trường nhập lại mật khẩu.
- [ ] Thanh độ mạnh đổi nấc khi gõ (`abcdefgh` thấp hơn `Abcdefg1!x`) và không chặn gửi.
- [ ] API trả 409 → lỗi "Email đã được sử dụng" ở ô Email kèm link Đăng nhập.
- [ ] API trả 400 với mảng thông điệp → hiện đủ từng thông điệp.
- [ ] API trả 201 → token được lưu, chuyển `/xac-thuc-email`.

Xác thực email
- [ ] Không token, `GET /auth/me` trả chưa xác thực → thẻ "Kiểm tra hộp thư của bạn" có email của người dùng; URL không chứa email.
- [ ] Nút "Gửi lại email" khóa và hiện số giây còn lại; sau 45 giây bấm được, gọi `POST /auth/resend-verification` đúng một lần rồi khóa lại 45 giây.
- [ ] Gửi lại trả 429 → hiện "Bạn đã gửi quá nhiều lần, thử lại sau".
- [ ] Nút "Mở Gmail" chỉ có khi email đuôi `@gmail.com`, mở `https://mail.google.com` ở tab mới với `rel="noopener noreferrer"`; không có link "Đổi email".
- [ ] Mở `/xac-thuc-email?token=abc` → URL còn `/xac-thuc-email`, `POST /auth/verify-email` được gọi đúng một lần với `{ token: "abc" }` (kể cả chế độ Strict Mode).
- [ ] verify trả 200 → thẻ "Email đã được xác thực", nút "Tiếp tục" chuyển `TRANG_SAU_DANG_NHAP`.
- [ ] verify trả 400 → thẻ "Link đã hết hạn hoặc không hợp lệ" có nút gửi lại email.
- [ ] Chưa đăng nhập, không token → chuyển `/dang-nhap?next=/xac-thuc-email`.

Quên mật khẩu
- [ ] Email sai định dạng → lỗi tại ô, không gọi API.
- [ ] Đang gửi: nút khóa; API trả 204 → thẻ "Đã gửi hướng dẫn đặt lại" có câu "Nếu email tồn tại" và khối mẹo; form ẩn.
- [ ] API trả 429 → thông báo lỗi, form giữ email đã nhập.

Đặt lại mật khẩu
- [ ] Mở không có `token` → thẻ "Link đã hết hạn hoặc đã được dùng", nút "Gửi link mới" tới `/quen-mat-khau`.
- [ ] Mở `?token=xyz` → URL không còn token; form có Mật khẩu mới, Nhập lại, thanh độ mạnh; không hiện email.
- [ ] Mật khẩu < 8 ký tự hoặc nhập lại không khớp → lỗi tại ô, không gọi API.
- [ ] Gửi đúng `{ token: "xyz", password }`; 204 → thẻ "Đổi mật khẩu thành công", nút "Đăng nhập" tới `/dang-nhap`.
- [ ] API trả 400 do token → thẻ link hết hạn.

Tài khoản của tôi
- [ ] Không có token → chuyển `/dang-nhap?next=/tai-khoan`.
- [ ] Đang chờ `GET /auth/me` → hiện khung chờ; xong → hiện họ tên, email (chỉ đọc), nhãn "Đã xác thực" hoặc "Chưa xác thực" theo dữ liệu API; "Chưa xác thực" có nút gửi lại email.
- [ ] Không có: ảnh đại diện, số điện thoại, chức danh, 2FA, phiên đăng nhập, tài khoản liên kết, menu "Thông báo", "Ngôn ngữ", ô tìm kiếm, chuông.
- [ ] Thanh bên có Trang chủ, Luyện phỏng vấn, Tiến bộ, Tài khoản; mục Tài khoản ở trạng thái đang chọn (`aria-current="page"`).
- [ ] "Xóa toàn bộ dữ liệu luyện tập" → hộp xác nhận; "Hủy" không gọi API; "Xóa" gọi `DELETE /me/practice-data` một lần; 204 → thông báo thành công.
- [ ] "Xóa tài khoản" → hộp có ô mật khẩu; nút xác nhận khóa khi ô trống; gửi `DELETE /me` với `{ password }`.
- [ ] `DELETE /me` báo sai mật khẩu → lỗi hiện trong hộp, token vẫn còn, không bị chuyển trang.
- [ ] `DELETE /me` trả 204 → token bị xóa, chuyển `/dang-nhap` có thông báo "Tài khoản đã được xóa".
- [ ] "Đăng xuất" → token bị xóa khỏi cả hai storage, chuyển `/dang-nhap`; mở lại `/tai-khoan` bị chuyển về đăng nhập.

Bố cục và đối chiếu thiết kế
- [ ] Playwright chụp 6 route ở 1366px và 390px cho các trạng thái ở bảng "Trạng thái mỗi trang"; không có lỗi trong console.
- [ ] Ở 390px, mọi trang có `document.documentElement.scrollWidth` ≤ 390.
- [ ] Ở 390px, Đăng nhập/Đăng ký không hiện panel giới thiệu; form nằm trong 884px đầu.
- [ ] Ở 390px, `/tai-khoan` không hiện thanh bên; có thanh trên 56px và thanh dưới cố định.
- [ ] Danh sách khác biệt so với ảnh Stitch (từng màn, cả 1366px và 390px) được ghi vào `docs/nhat-ky.md`.

## Câu hỏi mở
1. Câu chữ panel giới thiệu Đăng nhập/Đăng ký (D9): tiêu đề, mô tả, badge "Phỏng vấn không áp lực". Bạn viết hay để mình đề xuất nháp cho bạn sửa?
2. Có trang Điều khoản sử dụng / Chính sách bảo vệ dữ liệu cá nhân chưa? Ai viết, và có cần ô đồng ý khi đăng ký không (D13)? Liên quan SRS câu hỏi 6.
3. `TRANG_SAU_DANG_NHAP` là gì khi `/trang-chu` chưa có? Đề xuất tạm `/tai-khoan`, đổi sang `/trang-chu` khi có. Còn `/` (đang là trang mẫu Next): chuyển tới `/dang-nhap` hoặc `TRANG_SAU_DANG_NHAP` theo trạng thái đăng nhập?
4. Mục thanh bên trỏ tới trang chưa có (Trang chủ, Luyện phỏng vấn, Tiến bộ): ẩn, hiện nhưng khóa, hay hiện và dẫn tới trang 404?
5. Cho sửa họ tên ở Tài khoản không (cần `PATCH /me`, không có trong SRS)?
6. Quên/đặt lại mật khẩu (D20): có đưa vào bản đầu không? Nếu có, link hiệu lực bao lâu (Stitch ghi 30 phút)? Sau khi đặt lại, token JWT cũ (còn tới 12 giờ) vẫn dùng được: có chấp nhận không?
7. `DELETE /me` sai mật khẩu: SRS ghi 401, nhưng 401 cũng là "token hết hạn". Đề xuất backend trả 403 (hoặc 400) cho sai mật khẩu để frontend không đăng xuất nhầm; nếu giữ 401 thì `api.ts` phải xử lý riêng route này. Chọn cách nào? (Cùng câu hỏi cho `POST /me/password`.)
8. CORS: (a) thêm `rewrites` trong `frontend/next.config.ts` để gọi `/api/*` cùng nguồn (không sửa backend), hay (b) bật `enableCors` ở `backend/src/main.ts` với nguồn từ biến môi trường (sửa backend nhỏ)? Đề xuất (a) cho spec này.
9. Thứ tự làm: viết và làm spec backend `tai-khoan` trước, hay làm giao diện trước với API giả? Nếu giao diện trước, các link "Quên mật khẩu?" và nút xóa có hiện trên bản chạy thật khi API chưa có không (bấm sẽ lỗi 404)?
10. Lưu token ở `localStorage`/`sessionStorage` (đơn giản, nhưng XSS đọc được) hay chuyển sang cookie `httpOnly` (an toàn hơn, cần sửa backend và xử lý CSRF)? Spec này giả định storage.
11. Đồng ý thêm devDependencies cho frontend: `vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`, `@playwright/test` (kèm tải trình duyệt Playwright)? Đây là "thư viện lớn" theo CLAUDE.md.
12. Icon Material Symbols: tải font từ Google Fonts (một request ngoài, ~vài trăm KB) hay chỉ nhúng vài icon SVG cần dùng? Ảnh hưởng tốc độ tải và quyền riêng tư (request tới Google).
