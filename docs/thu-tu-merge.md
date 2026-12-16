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


## Đợt 2026-12-16: các nhánh chờ merge (xếp chồng, merge từ trên xuống)

`main` hiện có PR B của FR-07. Các nhánh dưới đây nối tiếp nhau: mỗi nhánh tách từ nhánh ngay trên nó. Tạo PR theo đúng
thứ tự, **base của PR là nhánh ngay trên**; merge xong một PR thì đổi base của PR kế tiếp sang `main` (nút "Edit" cạnh tiêu đề
PR, hoặc GitHub tự đổi khi bạn xóa nhánh đã merge). Không rebase, không `--force`. Cột "Số commit" là số commit bạn sẽ thấy ở
tab Commits khi base là nhánh ngay trên (đếm bằng `git rev-list --count <base>..<nhánh>`).

| Thứ tự | Nhánh | Base khi tạo PR | Số commit | Link tạo PR |
|---|---|---|---|---|
| 1 | `feat/chuan-bi-ra-mat` | `main` | 6 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/main...feat/chuan-bi-ra-mat |
| 2 | `feat/vong-code` | `feat/chuan-bi-ra-mat` | 10 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/chuan-bi-ra-mat...feat/vong-code |
| 3 | `feat/goi-tra-phi` | `feat/vong-code` | 12 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/vong-code...feat/goi-tra-phi |
| 4 | `feat/fr07-c-giao-dien` | `feat/goi-tra-phi` | 4 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/goi-tra-phi...feat/fr07-c-giao-dien |
| 5 | `docs/doi-chieu-stitch` | `feat/fr07-c-giao-dien` | 1 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr07-c-giao-dien...docs/doi-chieu-stitch |
| 6 | `feat/ai-enabled` | `docs/doi-chieu-stitch` | 1 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/docs/doi-chieu-stitch...feat/ai-enabled |
| 7 | `spec/fr21-cau-hinh` | `feat/ai-enabled` | 4 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/ai-enabled...spec/fr21-cau-hinh |
| 8 | `fix/sau-review-c` | `spec/fr21-cau-hinh` | 2 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/spec/fr21-cau-hinh...fix/sau-review-c |
| 9 | `docs/bo-sung-yeu-cau` | `fix/sau-review-c` | 2 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/fix/sau-review-c...docs/bo-sung-yeu-cau |
| 10 | `feat/fr44-trang-thai` | `docs/bo-sung-yeu-cau` | 1 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/docs/bo-sung-yeu-cau...feat/fr44-trang-thai |
| 11 | `feat/fr38-tai-cv` | `feat/fr44-trang-thai` | 6 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr44-trang-thai...feat/fr38-tai-cv |
| 12 | `feat/fr39-hoi-theo-cv` | `feat/fr38-tai-cv` | 4 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr38-tai-cv...feat/fr39-hoi-theo-cv |
| 13 | `feat/fr43-thong-bao` | `feat/fr39-hoi-theo-cv` | 5 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr39-hoi-theo-cv...feat/fr43-thong-bao |
| 14 | `feat/fr37-2fa` | `feat/fr43-thong-bao` | 3 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr43-thong-bao...feat/fr37-2fa |
| 15 | `feat/fr40-gop-y-cv` | `feat/fr37-2fa` | 3 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr37-2fa...feat/fr40-gop-y-cv |
| 16 | `feat/fr46-nhat-ky-admin` | `feat/fr40-gop-y-cv` | 3 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr40-gop-y-cv...feat/fr46-nhat-ky-admin |
| 17 | `feat/fr21-cau-hinh` | `feat/fr46-nhat-ky-admin` | 3 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr46-nhat-ky-admin...feat/fr21-cau-hinh |
| 18 | `feat/fr45-de-code` | `feat/fr21-cau-hinh` | 3 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr21-cau-hinh...feat/fr45-de-code |
| 19 | `feat/fr48-thiet-ke-he-thong` | `feat/fr45-de-code` | 3 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr45-de-code...feat/fr48-thiet-ke-he-thong |
| 20 | `feat/fr41-thu-xin-viec` | `feat/fr48-thiet-ke-he-thong` | 3 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr48-thiet-ke-he-thong...feat/fr41-thu-xin-viec |
| 21 | `feat/fr47-bao-cao` | `feat/fr41-thu-xin-viec` | 6 | https://github.com/tranhuyen133/Phong_van_truc_tuyen/compare/feat/fr41-thu-xin-viec...feat/fr47-bao-cao |

### Mô tả PR (dán vào ô mô tả)

1. **feat/chuan-bi-ra-mat**: Chuẩn bị ra mắt (spec `chuan-bi-ra-mat`): bật lại `no-explicit-any` (R5), smoke test khởi động
   trong CI (R4), e2e chạy trên DB riêng `<tên>_test` (R2), trang quản trị chi phí AI `/quan-tri` (FR-20, spec `quan-tri-chi-phi`).
2. **feat/vong-code**: Vòng code cho IT (spec `vong-code`): editor, chạy thử/nộp trên sandbox, AI hỏi xoáy vào code, chấm theo
   tiêu chí vòng code.
3. **feat/goi-tra-phi**: Gói trả phí qua payOS (spec `goi-tra-phi`), trang quản trị đơn và doanh thu (spec `quan-tri-don`),
   bổ sung màn Stitch 21 và 23. Có migration bảng gói/đơn (đã áp DB dev theo quy trình sao lưu).
4. **feat/fr07-c-giao-dien**: FR-07 PR C: phòng luyện hiện dần lượt AI qua SSE (T6, T7), xóa luồng JSON cũ (T7a, `TAM-FR07` = 0),
   tài liệu đo P95 (T8), sửa sau review (thử lại không gửi lần hai, không mất lượt ngày, hủy stream khi rời trang).
5. **docs/doi-chieu-stitch**: Bảng đối chiếu bản xuất Stitch mới: 51/51 màn giống hệt, không có màn mới hay đổi.
6. **feat/ai-enabled**: Công tắc `AI_ENABLED` (R3 của `chuan-bi-ra-mat`): `false` thì tạo buổi, lượt hỏi, chấm trả 503
   `AI_DISABLED` trước khi gọi AI, không ghi chi phí, không trừ lượt; production chặn giá trị sai; quản trị hiện trạng thái.
7. **spec/fr21-cau-hinh**: Chỉ spec FR-21 (đã duyệt, bản ra mắt giữ seed) quản trị ngành/vị trí/tiêu chí (`specs/quan-tri-cau-hinh/spec.md`), không có code; kèm thứ tự merge và báo cáo đêm.
8. **fix/sau-review-c**: Sửa nốt sau review PR C: bong bóng chat không còn nháy sau khi AI trả lời xong; bỏ trường chết
   `allowedActions` của AI giả; bảng trạng thái SRS v2.
9. **docs/bo-sung-yeu-cau**: Chỉ tài liệu, **đã duyệt** (commit thứ 2): phân loại 35 màn Stitch chưa dựng (A/B) và yêu cầu bổ sung
   FR-37–FR-48 (CV, 2FA, thông báo, trạng thái hệ thống, quản lý đề, nhật ký, báo cáo). Chưa có code.
10. **feat/fr44-trang-thai**: FR-44 trạng thái hệ thống (chỉ frontend): dải báo mất mạng ở phòng luyện và phòng code, giữ chữ
    đang gõ khi tải lại trang, khối "chưa có gì" dùng chung (`EmptyState`), hộp "Hết lượt hôm nay" khi tạo buổi bị 429.
11. **feat/fr38-tai-cv**: FR-38 tải CV (PDF/DOCX ≤ 2 MB): ẩn email và số điện thoại trước khi gửi AI, AI tách mục, màn kiểm
    tra/sửa/lưu, xóa; menu "CV của tôi". Thư viện mới `unpdf`, `mammoth` (đã duyệt D3). **Có migration** `20261216120000_tai_cv`
    (bảng `resumes`, cột `users.resume_consent_at`, thêm giá trị enum `AiPurpose`; đã áp DB dev theo quy trình sao lưu).
12. **feat/fr39-hoi-theo-cv**: FR-39 AI hỏi theo CV: chọn CV đã lưu ở trang thiết lập; buổi giữ bản chép tóm tắt CV
    (≤ 3.600 ký tự, sửa/xóa CV không đổi buổi cũ); prompt lượt hỏi có khối CV, prompt chấm không có. **Có migration**
    `20261216150000_hoi_theo_cv` (chỉ thêm cột `practice_sessions.resume_snapshot`; đã áp DB dev theo quy trình sao lưu).
13. **feat/fr43-thong-bao**: FR-43 thông báo trong ứng dụng: chuông có số chưa đọc, trang `/thong-bao` (Tất cả/Chưa đọc,
    đánh dấu đã đọc). Sự kiện: chấm xong, buổi bỏ dở (cả việc quét hằng ngày), thanh toán thành công, Pro sắp/đã hết hạn.
    **Có migration** `20261216170000_thong_bao` (bảng `notifications`; đã áp DB dev theo quy trình sao lưu).
14. **feat/fr37-2fa**: FR-37 xác thực 2 lớp bằng ứng dụng xác thực (TOTP): bật ở `/tai-khoan/2fa` (QR, mã 6 số, 10 mã dự
    phòng), đăng nhập 2 bước, tắt ở trang Tài khoản; quản trị viên chưa bật bị chuyển tới trang bật.
    **Có migration** `20261216190000_xac_thuc_2_lop` (3 cột `users.totp_*`, bảng `totp_backup_codes`).
    **Biến môi trường mới bắt buộc ở production:** `TOTP_ENC_KEY` (`openssl rand -base64 32`). Thư viện mới `qrcode` (đã duyệt).
15. **feat/fr40-gop-y-cv**: FR-40 AI góp ý CV (`/cv/[id]/gop-y`): góp ý theo 4 loại (câu mơ hồ, lỗi chính tả, thiếu số liệu,
    không khớp JD), mỗi góp ý trích đúng một câu có thật trong CV và gợi ý viết lại; không chấm điểm. Hạn mức riêng: miễn phí
    2, Pro 10 lần/ngày (giờ VN), dùng chung với FR-41. **Có migration** `20261216200000_gop_y_cv` (bảng `resume_reviews`,
    `resume_ai_daily_usage`). Mỗi lần gọi AI ≈ 0,028 USD (Sonnet, D4).
16. **feat/fr46-nhat-ky-admin**: FR-46 nhật ký thao tác quản trị (`/quan-tri/nhat-ky`): ghi ai làm gì, đối tượng nào (chỉ id),
    lúc nào; lọc theo loại và khoảng ngày; không có API sửa/xóa; tự xóa sau 365 ngày. Cấp Pro thủ công đã ghi nhật ký.
    **Có migration** `20261216210000_nhat_ky_quan_tri` (bảng `admin_audit_logs`, 2 enum). Sửa kèm thanh dưới của quản trị
    viên trên điện thoại (4 cột). Đổi 3 test cũ của job xóa dữ liệu (bảng trong commit 26312cb).
17. **feat/fr21-cau-hinh**: FR-21 giao diện cấu hình vị trí và tiêu chí (`/quan-tri/cau-hinh`, `/quan-tri/cau-hinh/[id]`):
    thêm/sửa/bật/tắt vị trí và tiêu chí, đổi thứ tự; luật tối thiểu 3 / tối đa 8 tiêu chí hỏi đáp; mỗi thao tác ghi nhật ký
    FR-46. **Có migration** `20261216220000_tieu_chi_bat_tat` (cột `rubric_criteria.active`). Chấm buổi bỏ tiêu chí đã tắt
    và lưu tên tiêu chí vào nhận xét. **Seed thôi ghi đè** vị trí/tiêu chí đã có (xem `docs/deploy.md`). Đổi 1 test cũ
    Playwright (thanh dưới quản trị 4 → 5 mục; bảng trong commit 6cfea66).
18. **feat/fr45-de-code**: FR-45 quản trị đề vòng code (`/quan-tri/de`, `/quan-tri/de/moi`, `/quan-tri/de/[id]`): danh
    sách lọc loại/độ khó; soạn đề (nội dung, xem trước, ngôn ngữ, code khởi đầu, đáp án mẫu chỉ quản trị viên thấy, tối đa
    20 test); "Chạy thử đáp án" qua runner có sẵn; chỉ bật được đề đã kiểm, sửa nội dung thì mất kiểm; đề có buổi đang làm
    thì không sửa được nội dung nhưng vẫn tắt được. Ghi nhật ký FR-46. **Có migration** `20261216230000_de_vong_code`
    (bảng `question_references`, cột `questions.updated_at`, `verified_at`). **Seed chỉ tạo đề chưa có** và bổ sung đáp án
    mẫu (xem `docs/deploy.md`). Không đổi test cũ.
19. **feat/fr48-thiet-ke-he-thong**: FR-48 buổi "Thiết kế hệ thống (Backend)" (Junior) bằng dữ liệu cấu hình: 4 tiêu chí riêng
    và hướng dẫn cho người phỏng vấn AI (seed). **Có migration** `20261217000000_huong_dan_vi_tri` (cột
    `interview_tracks.interviewer_brief`; lệch SRS "chỉ thêm dữ liệu", lý do trong spec). Quản trị viên sửa hướng dẫn ở trang
    Cấu hình vị trí. `GET /tracks` có `codeRound`: trang chọn buổi chỉ hiện "Vòng code" khi vị trí có đề code. Đổi số đếm ở
    4 test seed cũ (bảng trong commit 54217a5) và dữ liệu giả `codeRound` ở 3 file Playwright, 1 fixture (bảng trong commit
    frontend).
20. **feat/fr41-thu-xin-viec**: FR-41 viết nháp thư xin việc (`/cv/thu-xin-viec`, nút ở trang CV của tôi). Chỉ CV đã lưu;
    gửi AI bản chép từ phần đã tách, không có họ tên, liên hệ; thư dùng chỗ trống `[Họ và tên]`. Lời nhắc cấm bịa. Thư
    không lưu. Hạn mức dùng chung với góp ý CV (tách `CvAiQuotaService`, hành vi FR-40 không đổi); `GET /me/cv-ai-quota`.
    **Không có migration, không cần seed.** Không đổi test cũ.
21. **feat/fr47-bao-cao**: FR-47 báo cáo quản trị theo khoảng ngày (`/quan-tri/bao-cao`, link ở `/quan-tri`).
    `GET /admin/report?from&to`: số buổi, hoàn thành, tỷ lệ, chi phí AI, người hoạt động theo ngày giờ VN, tối đa 366
    ngày, chỉ số tổng. "Xuất CSV" dựng ở trình duyệt. **Có migration** `20261218000000_chi_muc_bao_cao` (chỉ thêm chỉ mục
    `practice_sessions(started_at)`). Kèm sửa câu SQL P95 trong spec `buoi-luyen-chu` mục Q7 (lệch 14 giờ). Không đổi test cũ.

Lưu ý:
- Nhánh `fix/e2e-tran-ngan-sach` (phiên khác) chứa commit 1e325cc sửa test trần ngân sách, chưa vào `main`; nên merge riêng.
- PR 3 có migration: DB khác (CI, máy mới) tự áp bằng `prisma migrate deploy`.
