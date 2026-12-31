# Báo cáo mới nhất 2026-12-16 (khuya): Bước 3 đang làm — xong FR-44, FR-38, FR-39, FR-43, FR-37, FR-40, FR-46, FR-21 UI, FR-45, FR-48, FR-41, FR-47

**Tóm tắt:** bạn đã duyệt "theo đề xuất". Hai yêu cầu đầu tiên trong thứ tự đã xong, mỗi cái một nhánh đã push:
- `feat/fr44-trang-thai` (FR-44, chỉ frontend):
  - dải "Mất kết nối" ở phòng luyện và phòng code;
  - chữ đang gõ còn sau khi tải lại trang;
  - khối "chưa có gì" dùng chung;
  - hộp "Hết lượt hôm nay" (gói miễn phí có link Xem gói Pro).
- `feat/fr38-tai-cv` (FR-38): trang "CV của tôi".
  - Tải PDF/DOCX; email và số điện thoại được ẩn trước khi gửi AI; không lưu file gốc.
  - AI tách thành mục; bạn kiểm tra, sửa rồi lưu. Có nút xóa; CV tự xóa sau 180 ngày không sửa.
  - **Có migration** (bảng `resumes`). Đã sao lưu và chạy thử trên `interview_thu` trước khi áp DB dev.
- `feat/fr39-hoi-theo-cv` (FR-39): trang thiết lập có mục "Dùng CV"; AI hỏi về dự án trong CV.
  - Buổi giữ bản chép tóm tắt CV, sửa hay xóa CV sau đó không đổi buổi cũ. Nhận xét cuối buổi không chấm CV.
  - **Có migration** (chỉ thêm cột `resume_snapshot`), làm đúng quy trình sao lưu và chạy thử.
  - Sửa luôn một test chập chờn do FR-38 gây ra (job xóa CV chạy với giờ thật làm hỏng test xóa dữ liệu quá hạn).
- `feat/fr43-thong-bao` (FR-43): chuông thông báo và trang `/thong-bao`.
  - 5 loại: chấm xong, buổi bỏ dở, thanh toán thành công, Pro còn ≤ 3 ngày, Pro đã hết hạn. Không email mới.
  - **Có migration** (bảng `notifications`), làm đúng quy trình sao lưu và chạy thử.
  - Mình tự chốt: chuông là link tới trang `/thong-bao` ở mọi cỡ màn (không làm bảng nổi riêng cho máy tính).
  - Tìm ra và sửa một lỗi thật: job hằng ngày dừng giữa chừng nếu có người xóa tài khoản đúng lúc job chạy.
- `feat/fr37-2fa` (FR-37): xác thực 2 lớp bằng ứng dụng xác thực (Google Authenticator, Authy, 1Password).
  - Bật ở `/tai-khoan/2fa` (3 bước), đăng nhập 2 bước, tắt ở trang Tài khoản, 10 mã dự phòng dùng một lần.
  - Quản trị viên chưa bật thì không vào được trang quản trị (bị chuyển tới trang bật).
  - **Có migration**, làm đúng quy trình sao lưu và chạy thử. Thêm thư viện `qrcode` (đã duyệt).
  - Mình tự chốt: bước nhập mã nằm ngay trong trang đăng nhập (không có trang `/dang-nhap/2fa` riêng); một ô nhập mã thay
    cho 6 ô rời của Stitch; sai mã 5 lần thì khóa 15 phút theo tài khoản.
- `feat/fr40-gop-y-cv` (FR-40): trang "Góp ý CV" (`/cv/[id]/gop-y`, mở từ trang kiểm tra CV hoặc danh sách CV).
  - Dán JD nếu muốn; AI chỉ ra câu mơ hồ, lỗi chính tả, câu thiếu số liệu, chỗ chưa khớp JD; mỗi góp ý trích đúng một câu trong
    CV (câu được tô màu) và gợi ý cách viết lại. Không có điểm /100.
  - Câu AI "trích" mà không có trong CV bị bỏ trước khi lưu. Xem lại được các lần góp ý cũ; xóa CV thì xóa theo.
  - Hạn mức riêng: miễn phí 2, Pro 10 lần/ngày; hết lượt → báo lỗi, giữ kết quả cũ. FR-41 (thư xin việc) sẽ dùng chung.
  - **Có migration** (2 bảng mới), làm đúng quy trình sao lưu và chạy thử.
  - Mình tự chốt: đường dẫn `/gop-y` thay cho `/cham` của Stitch (không chấm điểm); hạn mức là hằng số trong code.
- `feat/fr46-nhat-ky-admin` (FR-46): trang "Nhật ký thao tác" (`/quan-tri/nhat-ky`, mục "Nhật ký" trong menu quản trị).
  - Ghi ai làm, loại thao tác, mã đối tượng, lúc nào. Không email, không lý do, không nội dung. Không ai sửa/xóa được qua API;
    job tự xóa dòng quá 12 tháng.
  - Hiện chỉ "cấp Pro thủ công" là thao tác ghi của quản trị; FR-21 và FR-45 sẽ gọi cùng hàm ghi (loại đã khai báo sẵn).
  - **Có migration** (bảng `admin_audit_logs`), làm đúng quy trình sao lưu và chạy thử.
  - Mình tự chốt: bỏ "Xuất CSV" và cột "Địa chỉ IP" của Stitch (IP là dữ liệu cá nhân, SRS không yêu cầu); xóa tài khoản
    quản trị viên thì dòng nhật ký còn, hiện "Tài khoản đã xóa".
  - Sửa kèm: thanh dưới của quản trị viên trên điện thoại bị xuống dòng khi có 4 mục.
- `feat/fr21-cau-hinh` (FR-21 giao diện): trang "Cấu hình vị trí" (`/quan-tri/cau-hinh`, mục "Cấu hình" trong menu quản trị).
  - Thêm vị trí mới (mặc định tắt), sửa tên và cấp độ, bật/tắt; tiêu chí: thêm, sửa tại chỗ, bật/tắt, nút lên/xuống.
  - Bật vị trí cần ≥ 3 tiêu chí hỏi đáp đang bật; tối đa 8. Không xóa hẳn được, chỉ tắt.
  - Nhận xét cũ giữ tên tiêu chí lúc chấm (đổi tên sau không ảnh hưởng). Tiêu chí tắt không chấm buổi mới.
  - **Có migration** (cột `active` cho tiêu chí). **Seed không ghi đè nữa**: chạy lại seed giữ chỉnh sửa của bạn.
  - Mình tự chốt: bỏ "Nhân bản mẫu", mô tả 4 mức cho từng tiêu chí, công tắc "Bắt buộc", kéo thả của Stitch màn 44.
- `feat/fr45-de-code` (FR-45): trang "Đề vòng code" (`/quan-tri/de`; trên điện thoại vào từ trang Cấu hình).
  - Thêm/sửa đề, test công khai và test ẩn, code khởi đầu và đáp án mẫu cho Python/JavaScript.
  - Nút "Chạy thử đáp án" cho đáp án mẫu chạy qua mọi test. Chỉ đề qua hết mới bật được; sửa nội dung thì phải chạy lại.
  - Đề đang có người làm dở: không sửa nội dung, vẫn tắt được. Người tìm việc không bao giờ nhận đáp án mẫu.
  - **Có migration** (bảng đáp án mẫu, 2 cột thời gian). **Seed chỉ tạo đề chưa có**: chạy lại seed giữ chỉnh sửa của bạn.
- `feat/fr48-thiet-ke-he-thong` (FR-48): vị trí luyện mới "Thiết kế hệ thống (Backend)", cấp Junior.
  - AI đưa một bài (ví dụ rút gọn link) rồi hỏi sâu 4 mặt: làm rõ yêu cầu, ước lượng quy mô, chọn thành phần, điểm nghẽn.
  - Nhận xét chấm đúng 4 tiêu chí đó. Không có bảng vẽ, không có vòng code cho vị trí này.
  - **Có migration** (thêm một cột "hướng dẫn cho người phỏng vấn AI" của vị trí; bạn sửa được ở trang Cấu hình).
    SRS ghi "chỉ thêm dữ liệu"; mình thêm cột vì chỉ có tên vị trí thì AI không chắc ra một bài thiết kế.
  - **Cần chạy seed** trên DB dev/production để có vị trí mới.
- `feat/fr41-thu-xin-viec` (FR-41): trang "Viết thư xin việc" (`/cv/thu-xin-viec`, nút ở trang CV của tôi).
  - Chọn CV đã lưu, dán JD, chọn ngôn ngữ, giọng văn, độ dài; AI viết bản nháp, bạn sửa tại chỗ rồi bấm "Sao chép".
  - AI chỉ được dùng điều có trong CV. Không gửi họ tên, email, số điện thoại: thư để chỗ trống `[Họ và tên]`.
  - Thư không lưu ở đâu cả. Dùng chung lượt với góp ý CV (miễn phí 2, Pro 10 lần/ngày).
  - Không có migration, không cần seed. Mình tự chốt: bỏ "Viết lại đoạn này", "Tải DOCX" của Stitch màn 20.
- `feat/fr47-bao-cao` (FR-47): trang "Báo cáo theo khoảng ngày" (`/quan-tri/bao-cao`, link ở trang Quản trị).
  - Chọn 7 ngày, 30 ngày, tháng này hoặc tự chọn (tối đa 366 ngày); ngày tính theo giờ Việt Nam.
  - Số buổi theo ngày, tỷ lệ hoàn thành, chi phí AI theo ngày, số người hoạt động; nút "Xuất CSV" chỉ có số.
  - Có migration nhỏ: chỉ thêm chỉ mục `practice_sessions(started_at)` cho truy vấn theo khoảng ngày.
  - Mình tự chốt: trang riêng thay vì nhét vào `/quan-tri` (trang đó lọc theo tháng).
- Đã làm thêm theo yêu cầu "làm đầy đủ hết":
  - sửa câu SQL P95 trong spec `buoi-luyen-chu` mục Q7 (lệch 14 giờ), đã chạy thử;
  - chạy migrate và seed trên DB dev `interview` (có sao lưu): DB dev đã có vị trí "Thiết kế hệ thống" và đáp án mẫu đề code.
- Kiểm (sau FR-47): backend unit 379, e2e 323; frontend unit 461, Playwright 96 (2 cỡ màn). Lint/typecheck sạch.

**Dễ hiểu:** tải CV giống đưa CV cho một người đọc hộ. Trước khi đưa, mình bôi đen số điện thoại và email. Người đọc ghi lại
ý chính vào một tờ phiếu, bạn sửa tờ phiếu đó, còn bản CV gốc thì không giữ lại.

**Một chỗ mình tự chốt (bạn đổi được):** thanh dưới trên điện thoại chỉ đủ chỗ 5 mục nên có "CV", bỏ "Gói". "Gói" vẫn có ở
menu máy tính, trang Tài khoản và hộp hết lượt.

**Còn lại theo thứ tự:** hết danh sách FR-37–FR-48 (FR-42 soạn CV đã hoãn).

**Bạn cần làm:**
- Tạo PR theo `docs/thu-tu-merge.md` (dòng 9–19).
- Trước khi ra mắt: đặt `TOTP_ENC_KEY` trên máy chủ (`openssl rand -base64 32`); thiếu thì production không khởi động.
- Tài khoản quản trị (kể cả `admin@demo.vn` ở máy dev) phải bật 2FA khi vào trang quản trị lần tới.
- Tài khoản demo `timviec@demo.vn` trên DB `interview_test` đã bấm đồng ý CV khi mình thử; CV thử đã xóa; có thêm 1 buổi luyện thử (dùng CV) trên tài khoản đó.

---

# Báo cáo mới nhất 2026-12-16 (tối): "lấy hết giao diện" — Bước 1 và Bước 2

**Tóm tắt:** đã phân loại 35 màn Stitch chưa dựng và viết yêu cầu bổ sung. **Chưa code.** Đang dừng chờ bạn duyệt hai file:
- `docs/thiet-ke/phan-loai-man.md`: mỗi màn một dòng, loại A (làm được cho người tìm việc), A nửa (lấy một phần), B (chỉ cho
  doanh nghiệp cũ, không làm). Kết quả: A 6 màn, A nửa 12 màn, B 17 màn.
- `docs/srs-v2-bo-sung.md`: 12 yêu cầu mới FR-37–FR-48, mỗi cái có tiêu chí chấp nhận, ảnh hưởng DB, chi phí AI, ưu tiên, công.
  Tổng khoảng 33 ngày công (chưa tính soạn CV, đề xuất hoãn).

**Dễ hiểu:** giống dọn tủ quần áo. Đồ hợp với mình (A) giữ lại; đồ sửa lại mặc được (A nửa) thì sửa; đồ của người khác
(B: lịch phỏng vấn, scorecard, phòng chờ của nhà tuyển dụng) thì không giữ.

**Bạn cần làm:** trả lời 10 câu D1–D10 ở mục 4 của `docs/srs-v2-bo-sung.md` (trả lời "theo đề xuất" là đủ). Ba câu có thư viện
mới cần bạn duyệt: `unpdf`, `mammoth` (đọc CV), `qrcode` (mã QR cho 2FA).

**Bước 3 của yêu cầu:** 3.1 (FR-07 PR C) và 3.4 (hạ tầng) đã xong ở các nhánh chờ merge; 3.2 màn 13 vẫn chặn bởi bài đo
giọng nói. Nhánh: `docs/bo-sung-yeu-cau` (PR 9 trong `docs/thu-tu-merge.md`).

---

# Báo cáo lượt chạy 2026-12-16: phần còn lại theo `docs/srs-v2.md`

Tóm tắt một câu: phần code trong phạm vi đã xong và đã push lên 4 nhánh mới (cùng 3 nhánh có từ trước), **chưa nhánh nào vào
`main`**. Bạn cần tạo PR và merge theo thứ tự ở `docs/thu-tu-merge.md` (mục "Đợt 2026-12-16").

## 1. Việc đã xong

| Phần trong yêu cầu | Kết quả | Nhánh |
|---|---|---|
| Bước 0: PR B đã vào main chưa, test main có xanh không | Đã vào (PR 12). Main xanh: typecheck, lint, unit backend 245, frontend 216, e2e 180/180 | — |
| Bước 1: đối chiếu Stitch | 51/51 màn giống hệt từng byte; không có màn mới, màn đổi hay màn thiếu; không có thư mục `docs/ui/` | `docs/doi-chieu-stitch` |
| 1. PR C của FR-07 (T6, T7, T7a, T8) | Xong. `grep -rn TAM-FR07 backend frontend` ra 0 dòng | `feat/fr07-c-giao-dien` |
| 2. Cập nhật màn trong phạm vi theo bảng Bước 1 | Không có việc: không màn nào đổi | — |
| 3. DB e2e riêng (`interview_test`) | Đã làm từ trước | `feat/chuan-bi-ra-mat` |
| 4. Công tắc `AI_ENABLED` | Xong (spec R3 đã duyệt) | `feat/ai-enabled` |
| 5. Smoke test trên CI | Đã làm từ trước | `feat/chuan-bi-ra-mat` |
| 6. Bật lại `no-explicit-any` | Đã làm từ trước | `feat/chuan-bi-ra-mat` |
| 7. FR-20, FR-21: chỉ viết spec | FR-20 đã có spec và code từ trước (`quan-tri-chi-phi`). FR-21: spec nháp `specs/quan-tri-cau-hinh/spec.md`, **chờ bạn duyệt** | `spec/fr21-cau-hinh` |

### Giải thích dễ hiểu
- **Stream (FR-07)**: trước đây bạn gửi câu trả lời rồi chờ AI viết xong cả câu mới thấy. Giờ chữ hiện dần như người đang gõ,
  giống xem tin nhắn được gõ trực tiếp. Phần "luồng cũ" (chờ cả câu) đã bị xóa hẳn khỏi code.
- **Công tắc `AI_ENABLED`**: giống cầu dao điện. Đặt `AI_ENABLED=false` rồi khởi động lại máy chủ thì mọi việc tốn tiền AI (tạo
  buổi, AI hỏi, chấm điểm) dừng ngay, người dùng thấy "Hệ thống đang tạm dừng luyện tập. Bạn quay lại sau nhé." Xem lịch sử,
  nhận xét cũ, tiến bộ vẫn dùng được. Không trừ lượt ngày, không tốn đồng nào.

### Review và sửa lỗi (PR C)
Review tìm ra 2 lỗi nặng, đã sửa và có test:
1. Nếu mạng chập đúng lúc tải lại trang sau khi AI trả lời xong, nút "Thử lại" gửi câu trả lời **lần hai** vào câu hỏi mới,
   làm sai bài. Giờ "Thử lại" chỉ tải lại.
2. Câu hỏi đầu lỗi vì mạng hoặc vì chạm trần thì "Thử lại" tạo buổi mới, **mất thêm một lượt ngày**. Giờ nó kiểm tra trước: buổi
   còn thì hỏi lại trên buổi đó.
Cũng đã sửa: rời trang giữa lúc AI đang viết thì hủy luôn (không trả tiền cho chữ không ai đọc); JD không còn nằm lại trong trình duyệt.
Lỗi nhỏ còn lại (bong bóng chat nháy một nhịp sau khi AI trả lời xong; trường chết `allowedActions`) đã sửa ở nhánh
`fix/sau-review-c` (PR 8).

## 2. CI có xanh không
- Máy này **không cài `gh`**, nên mình không xem được kết quả CI trên GitHub. Bạn mở tab "Actions" hoặc phần cuối PR để xem.
- Kiểm trên máy (nhánh cuối `feat/ai-enabled`): lint, typecheck sạch; unit backend 292, frontend 312; Playwright 64/64 và luồng
  chính với backend thật 1/1 (chạy ở PR C); e2e backend 241/242.
- Về 1 test đỏ trong e2e: máy rất tải (load khoảng 20, do tiến trình hệ thống `contactsd` và các ứng dụng khác). Đồng hồ máy ảo
  Docker chạy chậm hơn máy thật vài phút, nên test cấp Pro (`goi-tra-phi-quan-tri`) so giờ bị lệch. Chạy lại riêng thì 4/4 xanh.
  Chạy e2e song song lúc máy tải cao thì nhiều test quá giờ; chạy tuần tự (`--no-file-parallelism`) thì xanh.

## 3. Link tạo PR (theo thứ tự)
1. https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/main...feat/chuan-bi-ra-mat
2. https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/chuan-bi-ra-mat...feat/vong-code
3. https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/vong-code...feat/goi-tra-phi
4. https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/goi-tra-phi...feat/fr07-c-giao-dien
5. https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr07-c-giao-dien...docs/doi-chieu-stitch
6. https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/docs/doi-chieu-stitch...feat/ai-enabled
7. https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/ai-enabled...spec/fr21-cau-hinh
8. https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/spec/fr21-cau-hinh...fix/sau-review-c

Mô tả PR và số commit cần thấy ở tab Commits: `docs/thu-tu-merge.md`.

## 4. Chỗ dừng và việc bạn cần quyết
Không có điểm dừng bắt buộc nào (không migration xóa dữ liệu, không thêm thư viện, không test đỏ quá 3 lần sửa). Còn các việc
cần bạn quyết:
1. ~~Duyệt spec FR-21~~: **đã duyệt theo đề xuất** (2026-12-16). Bản ra mắt giữ seed; làm FR-21 khi cần ngành thứ hai.
2. **Sửa câu SQL P95 trong spec đã duyệt** `specs/buoi-luyen-chu/spec.md` mục Q7: câu hiện tại nhóm sai ngày, lệch 14 giờ (cột
   `created_at` lưu giờ UTC không kèm múi giờ). Bản đúng đã có ở `docs/deploy.md`. Spec đã duyệt nên mình không tự sửa.
3. **`AI_ENABLED` làm trước khi PR C vào `main`**: spec R3 ghi "làm sau khi PR C vào main" để tránh xung đột. Mình xếp nhánh này
   chồng lên PR C nên không có xung đột, nhưng nếu bạn muốn đúng từng chữ thì chỉ merge PR 6 sau PR 4.
4. **Commit 1e325cc** (sửa test trần ngân sách) chưa có trong `main`; nó nằm ở nhánh `fix/e2e-tran-ngan-sach` của phiên khác.
5. ~~**Dọn đồ tạm của lần kiểm main**~~ **đã xóa** (bạn đồng ý 2026-12-16): worktree
   `/private/tmp/claude-501/s/726255035516/scratchpad/main-kiem` và DB `interview_kiem_main`; DB cũ `interview_vong_code`,
   `interview_thu` cũng còn.

## 5. Việc chỉ bạn làm được
1. Tạo PR và merge theo thứ tự trên (mình không tự merge vào `main`).
2. Chạy khoảng 10 buổi với khóa AI thật để đo độ trễ chữ đầu (P95, chỉ tiêu dưới 1,5 giây) và chi phí thật; câu SQL ở
   `docs/deploy.md`. Mình chỉ chạy AI giả, không tốn tiền.
3. Bài đo giọng nói (`spikes/voice`) vẫn chờ khóa dịch vụ giọng nói và file ghi âm; màn 13 phần giọng nói chưa làm.
4. HTML trùng: lần này không có thư mục `docs/ui/` nên không có gì để quyết.
5. Ứng dụng chưa nối NestJS Observe (`OBSERVE_APP_KEY` chưa đặt). Muốn xem lỗi production thì chạy `npx @nestjs/observe link` trong
   `backend/`.
