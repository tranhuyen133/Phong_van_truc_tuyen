# Dọn dẹp hướng cũ: vai trò, bảng doanh nghiệp, seed, xóa dữ liệu quá hạn (FR-01, FR-15)
Trạng thái: Đã duyệt (2026-12-14, với các quyết định ở mục "Đã chốt")

Nguồn: `docs/srs-v2.md` mục 0, 2, 6, 9.2–9.3, FR-01, FR-15, NFR-10, NFR-14, NFR-20, NFR-22, NFR-23; `docs/srs-review.md` mục 3.2;
`docs/lo-trinh.md` ("Dọn dẹp mô hình cũ… spec riêng sau tính năng 1"). Số liệu DB dev đếm bằng `count(*)` ngày 2026-12-14.

## Mục tiêu
Sản phẩm đã đổi từ "phỏng vấn cho doanh nghiệp" sang "luyện phỏng vấn với AI cho người tìm việc", nhưng DB và code vẫn mang
mô hình cũ: tổ chức, thành viên, ứng viên, buổi phỏng vấn người–người, vai trò `INTERVIEWER`, và `CANDIDATE` (thực chất là người
tìm việc, dễ nhầm với "ứng viên"). Quyền `ADMIN` hiện suy ra từ bảng `memberships` của một "Công ty Demo". Việc này làm bốn điều:
(1) đổi vai trò sang `JOB_SEEKER`/`ADMIN` lưu thẳng trên `users.role`; (2) xóa bảng, enum, cột hướng cũ bằng migration mới, an toàn,
có sao lưu; (3) seed mới không còn tổ chức; (4) job xóa dữ liệu luyện tập quá 180 ngày và `ai_usage` quá 12 tháng (FR-15, Nghị định 13).
Kèm theo: `GET /health` (công khai) thôi trả số người dùng (SRS 9.3). Người hưởng lợi: người dùng thật (dữ liệu được xóa đúng hạn),
và chính chủ dự án (mô hình gọn, không còn đường quyền cũ).

## Phạm vi
Có:
- Enum mới `UserRole { JOB_SEEKER, ADMIN }`, cột `users.role` mặc định `JOB_SEEKER`; chuyển dữ liệu từ `memberships`.
- `RolesGuard` lấy vai trò từ DB (không tin vai trò trong JWT); bỏ `resolveRole`, `INTERVIEWER`, `CANDIDATE` ở backend và frontend.
- Xóa 6 bảng + 3 enum hướng doanh nghiệp, cột `users.totp_secret`; bỏ `org_id` khỏi `questions`.
- Seed mới (không "Công ty Demo"), chạy lại được, không tạo tài khoản demo ở production.
- Job xóa dữ liệu quá hạn chạy trong backend lúc 03:00 giờ Việt Nam, xóa theo lô.
- `GET /health`: bỏ trường `users`; DB lỗi trả 503 (đúng bảng API của SRS mục 7; hiện trả 500).
- Quy trình sao lưu/khôi phục cho mỗi migration xóa dữ liệu.

Không:
- Cập nhật `specs/buoi-luyen-chu/spec.md`, `specs/tai-khoan/spec.md` (còn ghi `CANDIDATE`): việc kéo theo SRS 9.1, làm riêng.
- Redis, LiveKit, biến `REDIS_URL`/`LIVEKIT_*` trong `.env.example` và `infra/docker-compose.yml`: để spec giọng nói quyết (SRS 9.4).
- Vòng code: giữ nguyên `questions`, `question_templates`, `test_cases` (chỉ bỏ `org_id`); quyết tái dùng hay bỏ ở spec vòng code.
- Trang/route quản trị (FR-20, FR-21), cách cấp ADMIN qua giao diện. Chỉ có cách cấp bằng seed (dev) và SQL tay (xem Câu hỏi mở 3).
- Chuyển FR-11 ("bỏ dở" sau 24 giờ) thành job: hiện tính lười trong `PracticeService.effectiveStatus`/`load` và đúng hành vi; giữ nguyên.
- Xóa tài khoản không hoạt động, xóa bản sao lưu cũ (NFR-24).
- Đổi tên "InterviewHub" trên giao diện (task riêng trong `docs/lo-trinh.md`).

---

## 1. Dữ liệu hướng cũ: xóa gì, giữ gì

### 1.1 Xóa (SRS mục 6 "Cũ, cần dọn")
| Bảng / đối tượng | Dòng ở DB dev | Khóa ngoại liên quan (từ `schema.prisma` + migration init) |
|---|---|---|
| `interview_questions` | 0 | → `interviews` (CASCADE), → `questions` (CASCADE) |
| `interview_participants` | 0 | → `interviews` (CASCADE), → `users` (CASCADE) |
| `interviews` | 0 | → `organizations` (CASCADE), → `candidates` (CASCADE); unique `join_token_hash` |
| `candidates` | 0 | → `organizations` (CASCADE) |
| `memberships` | 2 (ADMIN 1, INTERVIEWER 1) | → `users` (CASCADE), → `organizations` (CASCADE). **Nguồn dữ liệu cho `users.role`: chỉ xóa sau khi đã chép.** |
| `organizations` | 1 ("Công ty Demo") | Được tham chiếu bởi `memberships`, `candidates`, `interviews`, **và `questions.org_id` (ON DELETE CASCADE)** |
| Enum `OrgRole` | — | Dùng bởi `memberships.role` |
| Enum `InterviewStatus` | — | Dùng bởi `interviews.status` |
| Enum `ParticipantRole` | — | Dùng bởi `interview_participants.role` |
| Cột `users.totp_secret` | 0 dòng khác null (đếm 2026-12-14; vẫn đếm lại trước khi chạy, xem mục 6) | 2FA nằm ngoài phạm vi (SRS mục 5) |
| Quan hệ Prisma `User.memberships`, `User.participations` | — | Bỏ cùng các model |

**Bẫy khóa ngoại:** `questions.org_id` trỏ `organizations` với `ON DELETE CASCADE`; `question_templates.question_id` và
`test_cases.question_id` cũng `CASCADE` theo `questions`. Bẫy nằm ở **`DELETE`**, không ở `DROP`. Đã kiểm chứng ngày 2026-12-14 trên
bản sao `interview_thu` (mỗi thử nghiệm trong transaction rồi `ROLLBACK`; số dòng `questions`/`question_templates`/`test_cases`):

| Thử | Kết quả |
|---|---|
| Trước | 1 / 2 / 3 |
| `DROP TABLE organizations` | Lỗi: `cannot drop table organizations because other objects depend on it` |
| `DROP TABLE organizations CASCADE` | 1 / 2 / 3: chỉ gỡ 4 ràng buộc FK (`candidates`, `interviews`, `memberships`, `questions`), không xóa dòng |
| `DELETE FROM organizations` | **0 / 0 / 0**: cascade xóa 1 câu hỏi, kéo theo 2 mẫu và 3 test case |
| SQL do `prisma migrate diff` sinh từ schema sau dọn dẹp, chạy trên `interview_thu` | 1 / 2 / 3, `users` 4 |

SQL Prisma sinh ra chỉ gồm `ALTER TABLE … DROP CONSTRAINT` (10 FK) → `DROP INDEX "questions_org_id_idx"` → `DROP COLUMN`
(`questions.org_id`, `users.totp_secret`) → `DROP TABLE` (6 bảng) → `DROP TYPE` (3 enum); **không có `DELETE`**. Rủi ro còn lại: ai đó
thêm tay `DELETE FROM organizations` (ví dụ "dọn Công ty Demo") vào migration hoặc seed. Vì vậy: migration và seed **không được có
`DELETE` trên `organizations`**; vẫn giữ M2 (bỏ `questions.org_id`) **trước** M3 cho chắc. Thứ tự xóa bảng trong M3: con trước cha
(`interview_questions`, `interview_participants` → `interviews` → `candidates` → `memberships` → `organizations`), rồi mới `DROP TYPE`.

### 1.2 Giữ tạm (quyết ở spec vòng code)
| Bảng | Dòng ở DB dev | Thay đổi | Vì sao giữ |
|---|---|---|---|
| `questions` | 1 ("Tổng hai số") | **Bỏ** cột `org_id`, index `questions_org_id_idx`, FK `questions_org_id_fkey` | SRS mục 6: có thể tái dùng cho vòng code (FR-34); bỏ phụ thuộc tổ chức |
| `question_templates` | 2 | Không đổi (FK → `questions` CASCADE) | Như trên |
| `test_cases` | 3 | Không đổi (FK → `questions` CASCADE) | Như trên |
| Enum `QuestionType`, `Difficulty` | — | Không đổi | Dùng bởi `questions` |

Không có code ứng dụng nào đọc ba bảng này (chỉ `backend/prisma/seed.ts`). Quan hệ `Question.interviewQuestions` bỏ cùng `InterviewQuestion`.

### 1.3 Bảng mới đang dùng (không xóa cấu trúc)
`users` 4, `interview_tracks` 2, `rubric_criteria` 8, `practice_sessions` 1, `practice_turns` 5, `practice_feedback` 1, `ai_usage` 21,
`practice_daily_usage` 1, `email_tokens` 0, `budget_alerts` 0, `_prisma_migrations` 6. Job ở mục 5 xóa **dòng** quá hạn trong một số bảng này.

---

## 2. Code, test, seed, frontend đang dùng mô hình/vai trò cũ
Tìm bằng Grep trên `backend/src`, `backend/test`, `backend/prisma`, `frontend/src` (các từ: `CANDIDATE`, `INTERVIEWER`, `ADMIN`,
`OrgRole`, `resolveRole`, `membership`, `organization`, `orgId`/`org_id`, `Candidate`, `Interview*`, `totp`, `Role`, `.role`,
`@demo.vn`). Chỉ liệt kê file đã thấy.

### Backend (`backend/src`)
| File | Đang dùng | Việc cần làm |
|---|---|---|
| `src/auth/role.ts` | `import { OrgRole }`, `ROLES = ['ADMIN','INTERVIEWER','CANDIDATE']`, `resolveRole()`, `JwtPayload.role` | Sửa: `ROLES = ['JOB_SEEKER','ADMIN']` (khớp enum Prisma `UserRole`), bỏ `resolveRole` và import `OrgRole`; `JwtPayload` bỏ `role` (mục 3.4) |
| `src/auth/role.spec.ts` | 3 test cho `resolveRole` (`OrgRole.INTERVIEWER`, `CANDIDATE`) | **Xóa file** (hàm không còn) — hỏi người dùng trước khi xóa (CLAUDE.md) |
| `src/auth/auth.service.ts` | `userSelect.memberships`, kiểu `UserWithMemberships`, `toPublic` gọi `resolveRole`, chú thích dòng 51 ("không membership → CANDIDATE") và 137 ("membership xóa theo"), `issue()` ghi `role` vào payload | Sửa: chọn `role: true`, đổi tên kiểu, `toPublic` trả `user.role`, `issue()` không ghi `role` vào JWT, sửa chú thích |
| `src/auth/roles.guard.ts` | Kiểm `ROLES.includes(payload.role)` (lạ → 401), lấy `req.user.role` từ token | Sửa: đọc `role` từ DB trong cùng truy vấn `assertSessionAlive` (mục 3.3) |
| `src/auth/roles.guard.spec.ts` | Route `@Roles('ADMIN','INTERVIEWER')`, token `CANDIDATE`/`INTERVIEWER`, `fakePrisma` không có `role` | Sửa: DB giả có `role`; bỏ route "staff"; thêm test token cũ mang `CANDIDATE`, token khai `ADMIN` mà DB là `JOB_SEEKER` |
| `src/auth/decorators.ts` | Kiểu `Role` từ `role.ts` | Không sửa (tự theo kiểu mới) |
| `src/practice/practice.controller.ts` | `@Roles('CANDIDATE')` (dòng 14) | Sửa: `@Roles('JOB_SEEKER')` |
| `src/progress/progress.controller.ts` | `@Roles('CANDIDATE')` (dòng 8) | Sửa: `@Roles('JOB_SEEKER')` |
| `src/health.controller.ts` | `prisma.user.count()` trả ra công khai | Sửa: bỏ `users`; DB lỗi → 503 (mục "GET /health") |
| `src/practice/consent.controller.ts`, `src/practice/tracks.controller.ts`, `src/auth/auth.controller.ts` (`AccountController` `DELETE /me`) | Không có `@Roles` → mọi vai trò đã đăng nhập | Không sửa (xem Câu hỏi mở 6 về SRS ghi `/me/consent` chỉ `JOB_SEEKER`) |

### Prisma (`backend/prisma`)
| File | Việc cần làm |
|---|---|
| `prisma/schema.prisma` | Thêm `enum UserRole`, `User.role`; bỏ model `Organization`, `Membership`, `Candidate`, `Interview`, `InterviewParticipant`, `InterviewQuestion`, enum `OrgRole`, `InterviewStatus`, `ParticipantRole`, `User.totpSecret`, `User.memberships`, `User.participations`, `Question.orgId`/`org`/`interviewQuestions`, `@@index([orgId])` |
| `prisma/seed.ts` | Đang: import `OrgRole`, tạo "Công ty Demo", `pv@demo.vn`, upsert `membership`, câu hỏi gắn `orgId`. Viết lại (mục 4) |
| `prisma/migrations/*` | **Không sửa** migration đã chạy; thêm M1–M3 (mục 6) |

### Test backend (`backend/test`)
| File | Dòng | Việc cần làm |
|---|---|---|
| `test/auth.e2e-spec.ts` | 38, 92, 117: `role: 'CANDIDATE'` | Đổi `JOB_SEEKER` |
| `test/auth.e2e-spec.ts` | 101–106: `admin@demo.vn` → `ADMIN`, `pv@demo.vn` → `INTERVIEWER` | Sửa cách dựng dữ liệu (đã chốt): test tự tạo người dùng riêng bằng Prisma (email có dấu riêng của file test, dọn sau khi chạy) với `role` `ADMIN` và `JOB_SEEKER`, không dựa vào tài khoản seed hay `pv@demo.vn`. Điều test kiểm tra giữ nguyên (đăng nhập trả đúng vai trò) |
| `test/auth.e2e-spec.ts` | 121–123: `/health` chỉ kiểm 200 | Thêm kiểm body đúng `{ status, db }`, không có `users` |
| `test/progress.e2e-spec.ts` | 86–90: "vai trò khác CANDIDATE bị chặn" bằng `pv@demo.vn` | Sửa cách dựng dữ liệu (đã chốt): test tự tạo một người dùng `ADMIN` riêng, không dùng `pv@demo.vn`. Điều test kiểm tra giữ nguyên (vai trò khác người tìm việc → 403); chỉ đổi chữ `CANDIDATE` trong tên test thành `JOB_SEEKER` |
| `test/gioi-han.e2e-spec.ts` | 56: ký JWT với `role: 'CANDIDATE'` | Bỏ `role` khỏi payload (guard không đọc nữa) |
| `test/practice.e2e-spec.ts`, `test/han-muc.e2e-spec.ts`, `test/tai-khoan.e2e-spec.ts`, `test/canh-bao-chi-phi*.e2e-spec.ts`, `test/khoi-dong-production.e2e-spec.ts` | Không dùng vai trò/model cũ (chữ `ADMIN` chỉ là `ADMIN_ALERT_EMAIL`) | Không sửa |

Các e2e trên ghi "Cần Postgres đã migrate + seed" và đăng nhập bằng mật khẩu `Matkhau@123` của seed: seed mới phải giữ mật khẩu này
và `admin@demo.vn`, `timviec@demo.vn`.

### Frontend (`frontend/src`)
Không có chỗ nào kiểm quyền, ẩn/hiện menu hay chặn route theo vai trò (`ProtectedPage`, `AppShell` chỉ cần đăng nhập). Vai trò chỉ xuất hiện ở kiểu và dữ liệu mẫu:
| File | Dòng | Việc cần làm |
|---|---|---|
| `src/lib/api.ts` | 85: `type Role = 'ADMIN' \| 'INTERVIEWER' \| 'CANDIDATE'` | Sửa: `'JOB_SEEKER' \| 'ADMIN'` |
| `src/lib/api.spec.ts` | 76 | `CANDIDATE` → `JOB_SEEKER` |
| `src/features/luyen-tap/fixtures.ts` | 3 | Như trên |
| `src/features/tien-bo/fixtures.ts` | 3 | Như trên |
| `src/features/tai-khoan/account-page.spec.tsx` | 14 | Như trên |
| `src/features/tai-khoan/login-form.spec.tsx` | 14 | Như trên |
| `src/features/tai-khoan/register-form.spec.tsx` | 14 | Như trên |
| `src/features/tai-khoan/verify-email.spec.tsx` | 80 | Như trên |

Không file frontend nào nhắc tổ chức, membership, `/health`.

---

## 3. Đổi vai trò

### 3.1 Mô hình mới
```prisma
enum UserRole {
  JOB_SEEKER
  ADMIN
}
model User {
  // ...
  role UserRole @default(JOB_SEEKER)
}
```
Đăng ký công khai không truyền `role` → `JOB_SEEKER` (FR-01). `RegisterDto` đã chặn trường lạ (`role` → 400, test có sẵn).
Không có API nào đổi `role`.

### 3.2 JWT hiện tại (đọc code)
- Payload: `{ sub, email, role }` (`auth.service.ts` `issue()`), ký bằng `JWT_SECRET`, sống **12 giờ** (`auth.module.ts`
  `expiresIn: '12h'`). **Không có refresh token.** Frontend lưu token ở `localStorage`/`sessionStorage` (`frontend/src/lib/session.ts`).
- `RolesGuard` (toàn cục, mặc định đóng): verify chữ ký → **từ chối 401 nếu `payload.role` không thuộc `ROLES`** → gọi
  `assertSessionAlive` (**đã truy vấn DB mỗi request**: `user.findUnique({ select: { passwordChangedAt } })`, tài khoản mất → 401,
  token phát trước lần đổi mật khẩu → 401) → `req.user.role` **lấy từ token** → so với `@Roles`.
- Hệ quả nếu chỉ đổi `ROLES` sang `['JOB_SEEKER','ADMIN']`: mọi token đang có mang `CANDIDATE` hoặc `INTERVIEWER` → 401 → frontend
  (`ProtectedPage`) xóa token, đưa về `/dang-nhap`. Người dùng bị đăng xuất một lần; ảnh hưởng tối đa 12 giờ (sau đó token cũ tự hết hạn).
- Vấn đề có sẵn (không do việc này): vì vai trò lấy từ token, thu hồi ADMIN chỉ có hiệu lực sau tối đa 12 giờ.

### 3.3 Các cách xử lý token cũ
| Cách | Làm gì | Ưu | Nhược |
|---|---|---|---|
| A. Chấp nhận đăng nhập lại | Đổi `ROLES`, token cũ → 401 | Đơn giản nhất; SRS 9.2 đã chấp nhận; chưa có người dùng thật (dev 4 tài khoản) | Mọi người bị đăng xuất một lần; vẫn giữ vấn đề thu hồi ADMIN chậm 12 giờ |
| B. Ánh xạ tạm `CANDIDATE` → `JOB_SEEKER` | Guard nhận `CANDIDATE` trong 12–24 giờ rồi bỏ code | Không ai bị đăng xuất | Thêm code tạm phải nhớ gỡ (một PR nữa); `INTERVIEWER` vẫn phải xử lý; vẫn tin vai trò trong token |
| C. Guard đọc vai trò từ DB | Thêm `role: true` vào truy vấn **đã có** trong `assertSessionAlive`; bỏ kiểm `payload.role`; `req.user.role` = giá trị DB | Không thêm truy vấn; token cũ (`CANDIDATE`/`INTERVIEWER`) vẫn dùng được, vai trò thật lấy từ DB; cấp/thu hồi ADMIN có hiệu lực ngay; một nguồn sự thật | Vai trò trong token thành vô nghĩa (nên bỏ khỏi token mới, mục 3.4); test guard phải dựng DB giả có `role` |

**Đề xuất: C.** Lý do: guard đã đọc dòng `users` mỗi request, nên chi phí bằng 0; không ai bị đăng xuất; và vá luôn việc thu hồi
ADMIN chậm. An toàn: token vẫn phải có chữ ký hợp lệ; tài khoản đã xóa vẫn 401; vai trò chỉ đến từ DB nên token cũ khai `ADMIN`
cũng không mở được route admin nếu DB ghi `JOB_SEEKER`.

### 3.4 Thay đổi cụ thể (theo cách C)
- `role.ts`: `ROLES = ['JOB_SEEKER', 'ADMIN'] as const`; `type Role` khớp `UserRole` của Prisma (có thể `export type Role = UserRole`).
  `JwtPayload = { sub: string; email: string }` (bỏ `role`). Bỏ `resolveRole`.
- `auth.service.ts`: `issue()` chỉ ký `{ sub, email }`. `PublicUser.role` lấy từ `users.role` (`/auth/me`, đăng nhập, đăng ký vẫn trả `role`).
- `roles.guard.ts`: `assertSessionAlive` → đổi thành hàm trả `{ role }` (chọn `passwordChangedAt, role`); `req.user = { id, email, role }`
  với `role` từ DB; `@Roles` so với `role` từ DB. Token cũ có trường `role` thì bỏ qua trường đó.
- `@Roles('CANDIDATE')` → `@Roles('JOB_SEEKER')` ở hai controller. Hiện **chưa có** route nào `@Roles('ADMIN')` trong code ứng dụng;
  `ADMIN` gọi `practice-sessions`, `progress` nhận 403 (giữ như hiện tại).

### 3.5 Chuyển dữ liệu (migration M1)
- User có membership `ADMIN` ở bất kỳ tổ chức nào → `ADMIN` (dev: 1, là `admin@demo.vn`).
- Còn lại (kể cả `INTERVIEWER`, dev: `pv@demo.vn`) → `JOB_SEEKER` (giá trị mặc định của cột).
- Kiểm sau M1 trên DB dev: `SELECT role, count(*) FROM users GROUP BY role` → `ADMIN 1`, `JOB_SEEKER 3`.
- DB mới tinh (CI: migrate rồi seed): lúc M1 chạy bảng `users` rỗng, nên **seed phải tự đặt `role: ADMIN`** cho `admin@demo.vn`
  (cả nhánh `create` lẫn `update` của upsert), không dựa vào membership.

---

## 4. Seed mới (`backend/prisma/seed.ts`)

### 4.1 Hiện trạng
- Chạy bằng `prisma db seed` → `tsx prisma/seed.ts` (`backend/prisma.config.ts`).
- Mật khẩu: chuỗi cố định `Matkhau@123` trong code, băm argon2 mỗi lần chạy.
- **Idempotent một phần:** tài khoản `upsert` với `update: {}` (chạy lại không đổi mật khẩu/vai trò đã có); tổ chức và câu hỏi dùng
  `findFirst` rồi mới tạo; vị trí và tiêu chí `upsert` theo khóa duy nhất (`industry+slug`, `trackId+key`) và cập nhật tên/mô tả.
  Chạy hai lần không lỗi, không nhân đôi.
- Không chặn production: chạy `db:seed` trên production sẽ tạo `admin@demo.vn` với mật khẩu công khai trong repo.
- `timviec@demo.vn` chưa có `dataConsentAt` (phải bấm đồng ý mới tạo buổi được).

### 4.2 Seed mới
Chia hai phần trong cùng file:
1. **Dữ liệu cấu hình** (mọi môi trường, kể cả production vì `GET /tracks` cần): 2 vị trí `it/backend`, `it/frontend`, cấp độ
   `intern/fresher/junior`, 4 tiêu chí mỗi vị trí. Giữ nguyên nội dung và cách upsert hiện có (FR-03, kết quả: 2 dòng
   `interview_tracks`, 8 dòng `rubric_criteria`). Câu hỏi mẫu "Tổng hai số" (2 template, 3 test case) giữ lại, tìm trùng theo
   `title` (không còn `orgId`).
2. **Tài khoản demo** (chỉ khi `nodeEnvOf(process.env)` là `development` hoặc `test`, dùng hàm có sẵn ở `backend/src/config/env-check.ts`;
   sửa 2026-12-15 sau review gộp: trước đây là "khác `production`", nên `NODE_ENV` trống hay viết sai vẫn tạo ADMIN demo):

| Email | Vai trò | `emailVerifiedAt` | `ageConfirmedAt` | `dataConsentAt` | Dùng để |
|---|---|---|---|---|---|
| `admin@demo.vn` | `ADMIN` | có | có | null | Thử quyền quản trị (e2e: ADMIN bị 403 ở luyện tập) |
| `timviec@demo.vn` | `JOB_SEEKER` | có | có | có | Đăng nhập là luyện được ngay |

- Mật khẩu `Matkhau@123` (giữ để e2e hiện có chạy), ghi rõ trong chú thích "chỉ dùng cho dev". Upsert: `update` đặt lại `role`
  (để DB dev cũ chuyển đúng vai trò) nhưng **không** đặt lại mật khẩu.
- Không tạo tổ chức, membership, `pv@demo.vn`. Dòng `pv@demo.vn` sẵn có ở DB dev **không bị seed xóa** (xóa tài khoản = xóa dữ liệu,
  xem Câu hỏi mở 4).
- Production: in "Bỏ qua tài khoản demo (NODE_ENV=production)" rồi chỉ chạy phần cấu hình. `NODE_ENV` trống hoặc không hợp lệ:
  in "Bỏ qua tài khoản demo (NODE_ENV trống hoặc không hợp lệ; …)", cũng chỉ chạy phần cấu hình. CI đặt `NODE_ENV=test` cho bước seed.
- Dòng log cuối: `Seed xong: 2 vị trí luyện tập, 8 tiêu chí, 1 câu hỏi mẫu, 2 tài khoản demo (mật khẩu dev Matkhau@123)`
  (production: không có phần tài khoản).

---

## 5. Job xóa dữ liệu quá hạn (FR-15, NFR-20)

### 5.1 Xóa gì, mốc tính từ cột nào
"Bây giờ" (`now`) là tham số của hàm (test truyền giờ giả). Mốc 180 ngày = `now − 180 × 24 giờ`.

| Bảng | Điều kiện xóa | Nguồn | Ghi chú |
|---|---|---|---|
| `practice_sessions` (kéo theo `practice_turns`, `practice_feedback` bằng `ON DELETE CASCADE`; `jd_text` nằm trên dòng buổi) | `COALESCE(ended_at, started_at) < now − 180 ngày` | FR-15 | Trước khi xóa, `ai_usage.session_id` của các buổi đó đặt `null` (giống `PracticeService.remove`, FR-13): bản ghi chi phí giữ lại, không trỏ tới buổi không còn |
| `ai_usage` | `created_at < now − 365 ngày` | FR-15, NFR-20 ("12 tháng") | Xóa thật, không chỉ đặt null |
| `practice_daily_usage` | `day < (ngày VN hôm nay − 180 ngày)` | Đề xuất (Câu hỏi mở 7) | Dòng (người dùng, ngày) cho biết người đó luyện ngày nào; chỉ cần cho hạn mức hôm nay và đếm buổi tháng hiện tại (`BudgetAlertService`) |
| `email_tokens` | `expires_at < now − 1 ngày` | Đề xuất (Câu hỏi mở 7) | Token đã hết hạn không còn dùng được; `canSend` chỉ xét 1 giờ gần nhất |
| `budget_alerts` | Không xóa | — | Không có dữ liệu cá nhân, 12 dòng/năm |
| `users` | Không xóa | — | Ngoài phạm vi |

Cột thời gian là `TIMESTAMP(3)` không múi giờ, Prisma ghi giờ UTC. Dùng truy vấn Prisma Client (`findMany`/`deleteMany`/`updateMany`)
với `Date` của Node để Prisma tự đổi kiểu, **không** so bằng `now()` của Postgres (cùng lý do FR-23 đã gặp với `timestamptz`).
Ngày VN cho `practice_daily_usage` tính bằng `vnDay()` trong `backend/src/common/vn-time.ts`.

### 5.2 Xóa theo lô
- Mỗi lô: `findMany({ where, select: { id: true }, take: BATCH, orderBy: { id } })`, rồi `$transaction([aiUsage.updateMany({ sessionId in ids → null }), practiceSession.deleteMany({ id in ids })])`.
  Lặp tới khi lô trả về ít hơn `BATCH`. `BATCH = 500` (hằng số; test truyền nhỏ hơn). Mỗi giao dịch ngắn, không khóa cả bảng.
- `ai_usage`, `email_tokens`, `practice_daily_usage`: cùng kiểu chọn khóa rồi `deleteMany` theo khóa (Prisma `deleteMany` không có `LIMIT`).
- Giới hạn an toàn: tối đa 200 lô mỗi bảng mỗi lần chạy (100 000 dòng); còn thì lần sau xóa tiếp, ghi WARN.
- Nếu sau này cần raw SQL (ví dụ `DELETE … WHERE id IN (SELECT … LIMIT n)`), chỉ dùng `$executeRaw` dạng tagged template, có tham số.
- Lọc `practice_sessions` theo `started_at < mốc AND COALESCE(...) < mốc` (đúng vì `ended_at ≥ started_at`). Hiện chỉ có index
  `(user_id, started_at)`; với quy mô hiện tại quét bảng là đủ, chưa thêm index (Giới hạn).

### 5.3 Chạy khi nào
- Hằng ngày lúc **03:00 giờ Việt Nam** (ít người dùng). Thêm hàm `msUntilNextVnTime(now, hour)` vào `backend/src/common/vn-time.ts`
  (dùng `VN_OFFSET_MS`, không phụ thuộc múi giờ máy chủ).
- Chạy thêm một lần **60 giây sau khi khởi động** (đã chốt: khoảng 1 phút, chỉ hẹn giờ, không `await` trong lúc khởi động nên không làm
  chậm `listen`), để máy chủ tắt đúng lúc 03:00 không làm lỡ ngày. Xóa là idempotent nên chạy thừa vô hại.
- Mỗi lần chạy ghi log số dòng đã xóa từng bảng (mục 5.5), kể cả khi tất cả bằng 0.
- **Không tự chạy khi `NODE_ENV=test`** (dùng `nodeEnvOf`). Lý do: e2e dựng `AppModule` trên chính DB dev, và
  `test/progress.e2e-spec.ts` tạo buổi với ngày cố định (`2026-11-…`, `2026-12-…`) sẽ thành "quá 180 ngày" từ khoảng tháng 6/2027;
  job tự chạy giữa chừng sẽ xóa dữ liệu test của file khác.
- Không cho hai lần chạy chồng nhau trong một tiến trình (cờ `running`). Lỗi (DB mất kết nối…) → log rồi vẫn hẹn lần sau; không làm sập app.

### 5.4 Nhiều tiến trình
NFR-23: một tiến trình backend. Dù vậy job vẫn đúng khi chạy song song: mỗi lô là `DELETE … WHERE id IN (…)`; hai tiến trình chọn
trùng lô thì bên sau xóa 0 dòng, không lỗi, không xóa nhầm (điều kiện thời gian không đổi). Đặt `session_id = null` lặp lại cũng vô hại.
Không dùng khóa. Nếu sau này cần chỉ một máy chạy: `pg_try_advisory_xact_lock` **bên trong** `$transaction` tương tác (khóa cấp phiên
`pg_try_advisory_lock` không dùng được an toàn với pool kết nối của Prisma: lệnh khóa và lệnh mở khóa có thể đi hai kết nối khác nhau),
hoặc `@nestjs/locks`.

### 5.5 Quan sát
Mỗi lần chạy một dòng log: `Xóa dữ liệu quá hạn: <n> buổi, <n> dòng ai_usage, <n> hạn mức ngày, <n> token email (<ms> ms)`. Chỉ số
đếm, không có email, id người dùng, nội dung (NFR-22). Lỗi ghi `err.name`/`err.code`, không ghi `err.message` (theo quy ước FR-23).
Nếu đã liên kết NestJS Observe thì log tự đi lên đó.

### 5.6 So sánh cách lên lịch
| | (a) `@nestjs/schedule` | (b) Tự viết `setTimeout` trong service | (c) Cron hệ điều hành + script | (d) `pg_cron` |
|---|---|---|---|---|
| Cách làm | `@Cron('0 3 * * *', { timeZone: 'Asia/Ho_Chi_Minh' })` trên method | `RetentionScheduler` (`OnApplicationBootstrap` hẹn giờ, `OnModuleDestroy` hủy), tính giờ bằng `msUntilNextVnTime` | Script `pnpm --filter backend retention:run` dựng `NestFactory.createApplicationContext`, crontab gọi lúc 03:00 | Job SQL trong Postgres |
| Phụ thuộc | **Thư viện mới** (`@nestjs/schedule` + `cron`); first-party, AGENTS.md khuyên kiểm trước khi tự viết; phải hỏi người dùng | Không | Không (cần quyền sửa crontab máy chủ) | Extension Postgres; image `postgres:16` không có sẵn |
| Độ phức tạp | Thấp | Thấp (≈ 40 dòng + hàm giờ VN) | Trung bình (thêm điểm vào, cấu hình máy chủ, `.env` cho script) | Cao (logic xóa nằm ngoài code, khó review) |
| Test | Gọi method trực tiếp; lịch do thư viện | Gọi `purge(now)` trực tiếp; hàm giờ là hàm thuần; hẹn giờ test bằng `vi.useFakeTimers` | Gọi `purge` trực tiếp; crontab không test tự động | Khó test trong vitest |
| Nhiều instance | Mỗi instance đều chạy (cần khóa nếu muốn một) | Như (a) | Chỉ máy có crontab chạy | Một nơi (DB) |
| Quan sát | Log trong app; Observe có theo dõi job của Nest | Log trong app | Log riêng của cron, dễ bị quên | Bảng `cron.job_run_details` |
| Trái NFR-23 ("job chạy trong backend")? | Không | Không | Có | Có |

**Đề xuất: (b)** bây giờ: không thêm thư viện, đúng NFR-23, đủ cho một job/ngày; `RetentionService.purge(now, batch)` tách khỏi phần
hẹn giờ nên đổi sang (a) sau này chỉ thay `RetentionScheduler`. Nếu người dùng muốn (a) ngay (sẽ có thêm job, ví dụ FR-11) thì trả lời
Câu hỏi mở 1; khi đó Task T5 thêm `@nestjs/schedule` (có hỏi trước).

### 5.7 File mới
- `backend/src/retention/retention.service.ts`: `purge(now: Date, batch = 500): Promise<PurgeResult>` với
  `PurgeResult = { sessions: number; aiUsage: number; dailyUsage: number; emailTokens: number }`; hằng `RETENTION_DAYS = 180`,
  `AI_USAGE_RETENTION_DAYS = 365`.
- `backend/src/retention/retention.scheduler.ts`: hẹn giờ (cách b), `timer.unref()` để không giữ tiến trình khi tắt.
- `backend/src/retention/retention.module.ts`, đăng ký trong `backend/src/app.module.ts`.
- `backend/src/common/vn-time.ts`: thêm `msUntilNextVnTime`.
- Không API, không bảng mới, không biến môi trường mới.

---

## 6. Migration
Tạo bằng `pnpm --filter backend exec prisma migrate dev --create-only --name <tên>`, đọc lại SQL, thêm phần ghi dữ liệu bằng tay nếu có,
rồi mới áp dụng. **Không sửa 6 migration đã chạy.** Production áp bằng `prisma migrate deploy` (không hỏi xác nhận), nên bước sao lưu là bắt buộc.

| # | Tên đề xuất | Loại | Nội dung | Dữ liệu mất ở DB dev |
|---|---|---|---|---|
| M1 | `<ts>_vai_tro_nguoi_dung` | Chỉ thêm + ghi dữ liệu | `CREATE TYPE "UserRole" AS ENUM ('JOB_SEEKER','ADMIN')`; `ALTER TABLE "users" ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'JOB_SEEKER'`; `UPDATE "users" SET "role" = 'ADMIN' WHERE "id" IN (SELECT "user_id" FROM "memberships" WHERE "role" = 'ADMIN')` (dòng UPDATE thêm tay, như migration `tai_khoan` đã làm) | Không |
| M2 ⚠️ | `<ts>_bo_org_khoi_cau_hoi` | **Xóa dữ liệu (một cột)** | `ALTER TABLE "questions" DROP CONSTRAINT "questions_org_id_fkey"`; `DROP INDEX "questions_org_id_idx"`; `ALTER TABLE "questions" DROP COLUMN "org_id"` | 1 giá trị `org_id`; `questions` vẫn 1, `question_templates` 2, `test_cases` 3 |
| M3 ⚠️ | `<ts>_xoa_bang_huong_doanh_nghiep` | **Xóa dữ liệu (6 bảng, 3 enum, 1 cột)** | Bỏ các FK; `DROP TABLE` `interview_questions`, `interview_participants`, `interviews`, `candidates`, `memberships`, `organizations`; `DROP TYPE` `OrgRole`, `InterviewStatus`, `ParticipantRole`; `ALTER TABLE "users" DROP COLUMN "totp_secret"` | `organizations` 1, `memberships` 2, 4 bảng còn lại 0; `totp_secret` (đếm trước) |

Thứ tự bắt buộc: M1 (cần `memberships` còn) → code dùng `users.role` (T2) → M2 (trước khi đụng `organizations`, mục 1.1) → M3.
Trước khi áp M2/M3: đọc `migration.sql` vừa sinh, xác nhận **không có `DELETE`** (`grep -i delete` ra rỗng), chỉ có `DROP CONSTRAINT`,
`DROP INDEX`, `DROP COLUMN`, `DROP TABLE`, `DROP TYPE` như kết quả kiểm chứng ở mục 1.1.
Chưa có DB production (đã chốt): M2/M3 chỉ chạy trên DB dev (có sao lưu, chạy thử trên `interview_thu`) và DB tạm của CI (tạo mới mỗi lần).
Job 180 ngày và `/health` không cần migration.

### Quy trình cho mỗi migration ⚠️ (M2, M3)
CLAUDE.md: hỏi người dùng trước khi xóa file, không sửa migration đã chạy. Thêm: **hỏi người dùng trước khi áp M2, M3 lên DB thật**.
1. Dừng backend (`pnpm dev:be`) để không ghi dữ liệu giữa chừng.
2. Sao lưu, file đặt **ngoài repo** (chứa email, mật khẩu đã băm, câu trả lời: dữ liệu cá nhân):
   ```bash
   mkdir -p ~/sao-luu-interview
   docker compose -f infra/docker-compose.yml exec -T postgres \
     pg_dump -U app -d interview -Fc > ~/sao-luu-interview/truoc-M3-$(date +%Y%m%d-%H%M%S).dump
   docker compose -f infra/docker-compose.yml exec -T postgres pg_restore --list < ~/sao-luu-interview/truoc-M3-*.dump | head
   ```
   (`-T` để không cấp TTY, nếu không file dump bị hỏng.)
3. Đếm trước, ghi kết quả vào `docs/nhat-ky.md`:
   ```sql
   SELECT 'organizations' t, count(*) FROM organizations UNION ALL SELECT 'memberships', count(*) FROM memberships
   UNION ALL SELECT 'candidates', count(*) FROM candidates UNION ALL SELECT 'interviews', count(*) FROM interviews
   UNION ALL SELECT 'interview_participants', count(*) FROM interview_participants
   UNION ALL SELECT 'interview_questions', count(*) FROM interview_questions
   UNION ALL SELECT 'questions', count(*) FROM questions UNION ALL SELECT 'question_templates', count(*) FROM question_templates
   UNION ALL SELECT 'test_cases', count(*) FROM test_cases UNION ALL SELECT 'users', count(*) FROM users
   UNION ALL SELECT 'users.totp_secret khác null', count(*) FROM users WHERE totp_secret IS NOT NULL;
   ```
   Chạy bằng `docker compose -f infra/docker-compose.yml exec -T postgres psql -U app -d interview -c "<câu trên>"`.
   Số khác bảng ở mục 1 (ví dụ `interviews` > 0 hoặc `totp_secret` khác null > 0) → dừng, hỏi người dùng.
4. Chạy thử trên **bản sao** trước:
   ```bash
   docker compose -f infra/docker-compose.yml exec -T postgres createdb -U app interview_thu
   docker compose -f infra/docker-compose.yml exec -T postgres pg_restore -U app -d interview_thu --no-owner < ~/sao-luu-interview/truoc-M3-<giờ>.dump
   DATABASE_URL=postgresql://app:app@localhost:5432/interview_thu pnpm --filter backend exec prisma migrate deploy
   ```
   (`prisma.config.ts` nạp `dotenv/config`, không ghi đè biến đã đặt.) Đếm lại trên `interview_thu`: bảng giữ tạm và bảng mới phải
   đúng số trước; bảng bị xóa không còn (`SELECT to_regclass('organizations')` → null). Chạy e2e trỏ vào bản sao nếu cần. Xong thì `dropdb interview_thu`.
5. Áp lên DB dev (`prisma migrate deploy` hoặc `migrate dev`), đếm lại, ghi nhật ký.
6. Quay lại (không có "down" tự động trong Prisma):
   - Cách chính: dừng backend, `pg_restore -U app -d interview --clean --if-exists --no-owner < <file dump>` (khôi phục cả `_prisma_migrations`),
     rồi checkout code của commit trước migration.
   - Down thủ công (khi chỉ muốn lấy lại bảng): tạo lại bảng/enum/FK bằng đúng đoạn SQL tương ứng trong
     `20261210154948_init/migration.sql`, nạp dữ liệu bằng `pg_restore --data-only -t organizations -t memberships … <file dump>`,
     rồi `DELETE FROM _prisma_migrations WHERE migration_name = '<tên M3>'`. Ghi các lệnh này vào `specs/don-dep-huong-cu/khoi-phuc.md`
     khi làm task (không đặt file lạ trong thư mục migration).
7. File sao lưu: giữ tới khi task sau đã chạy ổn 7 ngày rồi xóa (Nghị định 13: không giữ bản sao dữ liệu cá nhân lâu hơn cần thiết). Không commit, không tải lên đâu.
8. Production (nếu đã có, Câu hỏi mở 5): làm lại bước 2–5 trên máy chủ với `pg_dump` của Postgres production.

---

## 7. Chia task
Mỗi task một nhánh/PR nhỏ, TDD, `pnpm test` + `pnpm --filter backend test:e2e` + `pnpm lint && pnpm typecheck` xanh trước khi commit.

| Task | Nội dung | Migration | Xóa dữ liệu? | Thêm thư viện? |
|---|---|---|---|---|
| T1 | Enum `UserRole`, cột `users.role`, chép ADMIN từ membership. Code chưa đọc cột này. Seed: thêm `role: ADMIN` cho `admin@demo.vn` (create + update) | M1 | Không | Không |
| T2 | Code dùng `users.role`: `role.ts`, `auth.service.ts`, `roles.guard.ts` (cách C), 2 controller, test backend (mục 2), frontend `Role` + 7 file mẫu/test. **Xóa `role.spec.ts`** (hỏi trước) | Không | Không | Không |
| T3 | Bỏ `org_id` khỏi `questions`: schema, seed tìm câu hỏi theo `title` | M2 ⚠️ | **Có** (1 cột) | Không |
| T4 | Xóa model/enum/cột hướng cũ trong schema; seed bỏ tổ chức, membership, `pv@demo.vn`; sửa test e2e dùng `pv@demo.vn` | M3 ⚠️ | **Có** (6 bảng, `totp_secret`) | Không |
| T5 | Seed mới hoàn chỉnh: tách cấu hình/tài khoản demo, chặn demo ở production, `dataConsentAt` cho `timviec@demo.vn`, test chạy hai lần | Không | Không | Không |
| T6 | Job xóa dữ liệu quá hạn (`retention/`, `msUntilNextVnTime`) | Không | **Có** (xóa dòng quá hạn theo lịch; lần chạy đầu trên DB dev có thể xóa dữ liệu cũ) | Không với cách (b); **có** `@nestjs/schedule` nếu chọn (a) — phải hỏi |
| T7 | `GET /health` bỏ `users`, DB lỗi → 503 | Không | Không | Không |

**Gộp thành 4 PR (đã chốt), trong mỗi PR vẫn làm và commit riêng từng task:**

| PR | Task | Xóa dữ liệu? | Ghi chú |
|---|---|---|---|
| PR 1 | T1 + T2: cột `role`, code dùng `role`, cách C; ADMIN không tự xóa tài khoản; test e2e bỏ phụ thuộc `pv@demo.vn` | Không | |
| PR 2 | T3 + T4: M2, M3 | **Có** | Sao lưu `pg_dump`, chạy thử trên `interview_thu`, đếm số dòng trước và sau, ghi nhật ký |
| PR 3 | T5: seed mới | Không | |
| PR 4 | T6 + T7: job xóa dữ liệu quá hạn, `/health`; `docs/deploy.md` thêm SQL cấp ADMIN | Có (theo lịch) | |

Việc "ADMIN không được tự xóa tài khoản" và "test e2e không phụ thuộc `pv@demo.vn`" làm trong T2 (PR 1). Câu lệnh mẫu cấp ADMIN ghi vào
`docs/deploy.md` trong T2 (lúc cột `role` bắt đầu có hiệu lực).

Ghi chú: T2 phải đi sau T1 (cần cột), T4 sau T2 (code không còn đọc `memberships`) và sau T3 (bẫy FK). T7 độc lập, làm lúc nào cũng
được; để cuối theo thứ tự đã định. Mỗi task ghi `docs/nhat-ky.md`; T3, T4 ghi thêm số dòng trước/sau và tên file sao lưu.

---

## GET /health (SRS 9.3)
- `@Public`, `GET /health` → 200 `{ "status": "ok", "db": "connected" }`. Bỏ `users` (lộ số người dùng cho bất kỳ ai, và tốn một
  `count(*)` mỗi lần giám sát gọi).
- `SELECT 1` lỗi → 503 `{ statusCode: 503, message: "DB không kết nối được" }` (SRS mục 7 ghi 503; hiện lỗi bị đẩy thành 500).
  Không trả thông báo lỗi thô của Prisma.

## Frontend
Chỉ đổi kiểu `Role` và dữ liệu mẫu trong test (mục 2). Không trang, thành phần hay trạng thái mới. Hành vi giữ nguyên: tài khoản
`ADMIN` đăng nhập web sẽ vào `/trang-chu` và gặp 403 ở các API luyện tập (đã như vậy từ trước; Câu hỏi mở 2).

## Bảo mật và Nghị định 13
- `RolesGuard` vẫn là `APP_GUARD` toàn cục, mặc định đóng: không token → 401, chữ ký sai → 401, tài khoản đã xóa → 401, token trước
  lần đổi mật khẩu → 401 (giữ nguyên các test hiện có). Vai trò chỉ lấy từ DB, nên token cũ hay token khai `ADMIN` không mở được route
  `@Roles('ADMIN')` khi DB ghi `JOB_SEEKER`.
- Không route nào đổi từ có `@Roles` sang không có. `@Roles('CANDIDATE')` đổi đúng tên, không bỏ trống (nếu bỏ trống, `ADMIN` sẽ gọi
  được API luyện tập).
- Không API nào cho đổi `role`; đăng ký gửi `role` → 400 (giữ test có sẵn).
- **`DELETE /me` với `ADMIN` → 403** (đã chốt), thông báo rõ: "Tài khoản quản trị không tự xóa được. Hãy chuyển quyền quản trị cho
  tài khoản khác trước." Không xóa gì (tài khoản, buổi luyện còn nguyên). Lý do: hệ thống không được mất quản trị viên. Vai trò lấy
  từ DB (cách C), không từ token. `POST /me/consent` vẫn không gắn `@Roles` (đã chốt).
  Chặn `ADMIN` **trước** bước kiểm mật khẩu (đã chốt khi làm T3): ADMIN gửi sai mật khẩu cũng nhận 403, không phải 401, để không ai
  dùng được `DELETE /me` làm chỗ dò mật khẩu admin (đúng hay sai đều cùng một câu trả lời).
- Cấp `ADMIN` chỉ bằng SQL tay, câu lệnh mẫu ở `docs/deploy.md`:
  `UPDATE "users" SET "role" = 'ADMIN' WHERE "email" = '<email>';` (kiểm lại bằng `SELECT "email", "role" FROM "users" WHERE "role" = 'ADMIN';`).
- Seed không tạo tài khoản demo (mật khẩu công khai) ở production.
- Job 180 ngày xóa thật (`DELETE`), không ẩn (NFR-20); `ai_usage` còn lại không chứa nội dung; log không có dữ liệu cá nhân (NFR-22).
- Bản sao lưu trước migration chứa dữ liệu cá nhân: đặt ngoài repo, xóa sau 7 ngày.
- Không đụng audio (chưa có).

## Cách test
- Unit `backend/src/auth/roles.guard.spec.ts`: DB giả có `role`; ký token có/không có `role`.
- e2e `backend/test/auth.e2e-spec.ts`, `progress.e2e-spec.ts`: vai trò qua API thật với DB đã migrate + seed.
- e2e mới `backend/test/vai-tro.e2e-spec.ts` (hoặc gộp vào `auth.e2e-spec.ts`): ADMIN bị 403 ở luyện tập, token cũ mang `CANDIDATE` vẫn dùng được.
- e2e mới `backend/test/schema-don-dep.e2e-spec.ts`: hỏi `information_schema`/`to_regclass`/`pg_type` để khẳng định bảng, enum, cột đã mất và bảng giữ tạm còn.
- Seed: e2e mới chạy `prisma db seed` hai lần bằng tiến trình con (giống `khoi-dong-production.e2e-spec.ts`), đếm trước/sau; một lần với `NODE_ENV=production` (env tự dựng, `DATABASE_URL` của DB test) kiểm không tạo tài khoản demo.
- Job: unit `backend/src/common/vn-time.spec.ts` cho `msUntilNextVnTime`; unit `retention.scheduler.spec.ts` bằng `vi.useFakeTimers`;
  e2e `backend/test/xoa-du-lieu-qua-han.e2e-spec.ts` với Postgres thật: gọi `purge(now)` với **`now` giả ở năm 2001** và dữ liệu mẫu ở
  năm 2000 (người dùng tiền tố `xoahan-e2e-`), để mốc cắt (giữa năm 2000) không chạm dữ liệu dev hay dữ liệu của file e2e khác đang chạy song song.
- Health: unit với Prisma giả ném lỗi (503); e2e kiểm body.
- Migration: kiểm bằng SQL theo quy trình mục 6 (đếm trước/sau trên bản sao), ghi vào nhật ký.

## Giới hạn
- Mốc "12 tháng" của `ai_usage` tính là 365 ngày (năm nhuận lệch 1 ngày, chấp nhận). Mốc 180 ngày tính theo giờ tuyệt đối, không theo ranh giới ngày VN.
- Job chạy một lần/ngày (+ lúc khởi động): dữ liệu có thể sống tối đa 180 ngày + gần 24 giờ; nếu backend tắt nhiều ngày thì xóa bù khi bật lại.
- Bản sao lưu hằng ngày (NFR-24) vẫn chứa dữ liệu đã xóa cho tới khi bản sao lưu hết hạn: ngoài phạm vi.
- Chưa có index riêng cho `COALESCE(ended_at, started_at)`; ổn ở quy mô hiện tại (vài nghìn buổi), thêm migration index khi cần.
- `pv@demo.vn` còn trong DB dev với vai trò `JOB_SEEKER` sau khi bỏ khỏi seed (trừ khi chọn khác ở Câu hỏi mở 4).
- Cấp ADMIN ở production chỉ bằng SQL tay cho tới khi có cách khác (Câu hỏi mở 3).
- Nhiều instance: đúng nhưng làm việc thừa (mỗi instance tự chạy job).
- Tài khoản `ADMIN` không tự xóa được dữ liệu của mình (phát hiện khi review PR 1, người dùng chốt 2026-12-14):
  `DELETE /me` → 403 (đã chốt), còn `DELETE /me/practice-data` và `GET /me/practice-quota` nằm dưới `@Roles('JOB_SEEKER')` cấp class
  của `PracticeController` nên cũng 403. Cách hiện tại: thu hồi `ADMIN` bằng SQL (`docs/deploy.md`) rồi tự xóa như người dùng thường.
  Xử lý ở spec quản trị (FR-20/21), không sửa trong spec này.

## Tiêu chí nghiệm thu
Vai trò (T1, T2):
- [ ] 1. Sau M1 trên bản sao DB dev: `SELECT role, count(*) FROM users GROUP BY role` → `ADMIN 1`, `JOB_SEEKER 3`; `admin@demo.vn` là `ADMIN`, `pv@demo.vn` là `JOB_SEEKER` (kiểm bằng SQL, ghi nhật ký).
- [ ] 2. `POST /auth/register` → 201, `user.role = 'JOB_SEEKER'`, dòng `users.role` trong DB là `JOB_SEEKER`.
- [ ] 3. `POST /auth/register` kèm `role: 'ADMIN'` → 400 (giữ test có sẵn).
- [ ] 4. Sau seed, `POST /auth/login` `admin@demo.vn` → `user.role = 'ADMIN'`; `timviec@demo.vn` → `JOB_SEEKER`; `GET /auth/me` trả cùng vai trò.
- [ ] 5. Token mới phát (đăng ký, đăng nhập) giải mã ra không có trường `role`.
- [ ] 6. Token còn hạn mang `role: 'CANDIDATE'` (định dạng cũ) của người dùng có `users.role = JOB_SEEKER` → `GET /practice-sessions` 200 (không bị đăng xuất).
- [ ] 7. Token mang `role: 'ADMIN'` của người dùng có `users.role = JOB_SEEKER` → route `@Roles('ADMIN')` (controller test trong `roles.guard.spec.ts`) 403.
- [ ] 8. Người dùng có `users.role = ADMIN`, token không có `role` → route `@Roles('ADMIN')` 200; route `@Roles('JOB_SEEKER')` 403.
- [ ] 9. Đổi `users.role` từ `ADMIN` sang `JOB_SEEKER` trong DB → request kế tiếp với cùng token vào route `@Roles('ADMIN')` → 403 (không chờ hết hạn token).
- [ ] 10. `ADMIN` gọi `POST /practice-sessions` → 403; `GET /progress` → 403.
- [ ] 11. Không token → 401 ở route không `@Public`; token ký khóa khác → 401; tài khoản đã xóa → 401; token trước lần đổi mật khẩu → 401 (test cũ vẫn xanh).
- [ ] 12. (Sửa 2026-12-15, người dùng chốt sau review gộp) Lệnh sau ra 0 dòng (migration cũ không tính):
      `grep -rnE '\b(CANDIDATE|INTERVIEWER)\b|resolveRole|OrgRole|memberships?\b' backend/src backend/test backend/prisma/seed.ts frontend/src frontend/e2e | grep -v -e 'vai-tro-cu' -e 'roles.guard.spec.ts' -e 'vai-tro.e2e-spec.ts' -e 'schema-don-dep.e2e-spec.ts' -e 'quy-uoc.spec.ts'`.
      Loại trừ có chủ đích: chú thích đánh dấu `(vai-tro-cu)`; test tương thích token cũ (`roles.guard.spec.ts` test 6,
      `vai-tro.e2e-spec.ts` T2); test kiểm "đã không còn" (`schema-don-dep.e2e-spec.ts`, `quy-uoc.spec.ts`). Dữ liệu giả trong
      `frontend/e2e/` dùng `JOB_SEEKER` (test quét trong `quy-uoc.spec.ts` giữ điều này).
- [ ] 13. `frontend/src/lib/api.ts` có `type Role = 'JOB_SEEKER' | 'ADMIN'`; `pnpm --filter frontend typecheck` và test frontend xanh.

Xóa bảng (T3, T4):
- [ ] 14. Sau M2: bảng `questions` không còn cột `org_id` (`information_schema.columns`); `questions` 1, `question_templates` 2, `test_cases` 3 dòng ở DB dev.
- [ ] 15. Sau M3: `to_regclass` của `organizations`, `memberships`, `candidates`, `interviews`, `interview_participants`, `interview_questions` đều null; `pg_type` không còn `OrgRole`, `InterviewStatus`, `ParticipantRole`; `users` không còn cột `totp_secret` (e2e `schema-don-dep`).
- [ ] 16. Sau M3, `questions`, `question_templates`, `test_cases` và mọi bảng ở mục 1.3 giữ nguyên số dòng so với lúc đếm trước (ghi nhật ký).
- [ ] 17. `schema.prisma` không còn model `Organization`, `Membership`, `Candidate`, `Interview`, `InterviewParticipant`, `InterviewQuestion`; `prisma migrate diff` giữa schema và DB sau M3 rỗng.
- [ ] 18. Trước M2 và M3 có file sao lưu ngoài repo, `pg_restore --list` đọc được; nhật ký ghi tên file, số dòng trước/sau; đã chạy thử trên `interview_thu`.
- [ ] 19. 6 migration cũ không đổi (`git diff main -- backend/prisma/migrations/2026121*` chỉ có thư mục mới).

Seed (T5):
- [ ] 20. Chạy `pnpm --filter backend db:seed` hai lần liên tiếp: cả hai thoát mã 0; số dòng `interview_tracks` 2, `rubric_criteria` 8, `questions` có `title = 'Tổng hai số'` 1, người dùng `@demo.vn` 2 (trên DB mới) không đổi giữa hai lần.
- [ ] 21. Trên DB mới migrate + seed: `admin@demo.vn` có `role = ADMIN`, `timviec@demo.vn` có `role = JOB_SEEKER`, cả hai có `email_verified_at`, `age_confirmed_at`; `timviec@demo.vn` có `data_consent_at` và `POST /practice-sessions` của người này không trả 403.
- [ ] 22. Seed không tạo bảng/dòng tổ chức nào; file `seed.ts` không chứa "Công ty Demo".
- [ ] 23. Seed với `NODE_ENV=production` → thoát mã 0, tạo/cập nhật vị trí và tiêu chí, **không** tạo `admin@demo.vn`/`timviec@demo.vn` (DB test không có sẵn hai tài khoản này).
- [ ] 23a. (Thêm 2026-12-15) Seed với `NODE_ENV` trống, chỉ có dấu cách, `Production`, `staging` → như 23; với `NODE_ENV=test` → có tài khoản demo.
- [ ] 24. Seed chạy lại trên DB dev có `admin@demo.vn` mà `role = JOB_SEEKER` → sau seed là `ADMIN`; mật khẩu đã đổi của tài khoản demo không bị đặt lại.

Job xóa dữ liệu quá hạn (T6):
- [ ] 25. Buổi `COMPLETED` có `ended_at = now − 181 ngày` → bị xóa, kèm mọi `practice_turns` và `practice_feedback` của nó; các dòng `ai_usage` của buổi còn nguyên số dòng nhưng `session_id` null.
- [ ] 26. Buổi có `ended_at = now − 179 ngày` → còn.
- [ ] 27. Buổi `IN_PROGRESS`, `ended_at` null, `started_at = now − 181 ngày` → bị xóa; `started_at = now − 179 ngày` → còn.
- [ ] 28. Buổi `started_at = now − 200 ngày`, `ended_at = now − 10 ngày` → còn (ưu tiên `ended_at`).
- [ ] 29. `ai_usage` `created_at = now − 366 ngày` → bị xóa; `now − 364 ngày` → còn.
- [ ] 30. `practice_daily_usage` có `day` cũ hơn 180 ngày (ngày VN) → bị xóa; dòng hôm nay → còn (tùy Câu hỏi mở 7).
- [ ] 31. `email_tokens` `expires_at = now − 2 ngày` → bị xóa; token chưa hết hạn → còn (tùy Câu hỏi mở 7).
- [ ] 32. Dữ liệu của người dùng khác và dữ liệu mới hơn mốc không đổi (đếm trước/sau).
- [ ] 33. 5 buổi quá hạn, `batch = 2` → `purge` trả `sessions: 5`, gọi `deleteMany` buổi 3 lần.
- [ ] 34. Gọi `purge(now)` lần hai → trả mọi số đếm bằng 0, không lỗi. Hai lần `purge(now)` chạy đồng thời → tổng `sessions` của hai lần bằng số buổi quá hạn, không lần nào ném lỗi.
- [ ] 35. Log của một lần chạy có đúng một dòng "Xóa dữ liệu quá hạn:" với các số đếm; không chứa email, id người dùng hay nội dung lượt (kiểm bằng giá trị lính gác).
- [ ] 36. `msUntilNextVnTime(new Date('2026-12-14T19:59:00Z'), 3)` = 60 000 (02:59 giờ VN); với `2026-12-14T20:00:00Z` (đúng 03:00 VN) = 24 giờ; với `2026-12-14T20:00:01Z` = 24 giờ − 1 giây.
- [ ] 37. `NODE_ENV=test` → scheduler không hẹn giờ nào (không gọi `purge`, kiểm bằng fake timers).
- [ ] 38. Fake timers, `NODE_ENV=development`: sau 60 giây gọi `purge` một lần; tới 03:00 VN gọi tiếp; `purge` ném lỗi → ghi log, lần hẹn kế tiếp vẫn được đặt.
- [ ] 39. `app.close()` hủy hẹn giờ (không còn timer treo; e2e không bị giữ tiến trình).

Health (T7):
- [ ] 40. `GET /health` không token → 200, body đúng `{ status: 'ok', db: 'connected' }` (không có `users`).
- [ ] 41. Prisma giả ném lỗi ở `SELECT 1` → 503, body không chứa thông báo lỗi gốc.

Chung:
- [ ] 42. `pnpm test`, `pnpm --filter backend test:e2e`, `pnpm lint && pnpm typecheck` xanh sau từng task; `backend/package.json` không thêm dependency (đã chốt cách (b), không dùng `@nestjs/schedule`).

Bổ sung khi duyệt (2026-12-14):
- [ ] 43. `DELETE /me` bằng tài khoản `ADMIN` → 403, body có thông báo "Tài khoản quản trị không tự xóa được…"; sau đó tài khoản và dữ liệu vẫn còn (e2e). `JOB_SEEKER` xóa được như cũ (giữ test có sẵn). (T2)
- [ ] 44. `test/auth.e2e-spec.ts` và `test/progress.e2e-spec.ts` không còn chuỗi `pv@demo.vn` (`grep` ra rỗng); người dùng cần cho test do chính file test tạo và dọn; số lượng và nội dung khẳng định giữ nguyên. (T2)
- [ ] 45. `docs/deploy.md` có câu lệnh mẫu cấp `ADMIN` bằng SQL và câu kiểm tra. (T2)
- [ ] 46. `migration.sql` của M2 và M3 không chứa `DELETE` (`grep -i delete` ra rỗng); sau M2/M3 trên `interview_thu`: `questions` 1, `question_templates` 2, `test_cases` 3 (như trước). (T3, T4)
- [ ] 47. Lần chạy sau khởi động được hẹn sau 60 giây và không chặn khởi động (`onApplicationBootstrap` trả về ngay, kiểm bằng fake timers); mỗi lần chạy ghi đúng một dòng log số dòng đã xóa từng bảng, kể cả khi bằng 0. (T6)

## Đã chốt (2026-12-14)
1. Lên lịch bằng `setTimeout` tự viết (cách b), không thêm thư viện. Lần chạy sau khởi động đợi khoảng 1 phút (60 giây) để không làm
   chậm khởi động. Mỗi lần xóa ghi log số dòng đã xóa.
2. Giữ: `ADMIN` gọi API luyện tập → 403. Admin muốn luyện thì dùng tài khoản riêng.
3. Cấp `ADMIN` ở production bằng SQL tay; câu lệnh mẫu ghi vào `docs/deploy.md`.
4. `pv@demo.vn` trên DB dev để nguyên (thành `JOB_SEEKER`). Sửa `test/progress.e2e-spec.ts`, `test/auth.e2e-spec.ts` để không phụ thuộc
   tài khoản này: chỉ đổi cách dựng dữ liệu, không đổi điều test kiểm tra.
5. Chưa có DB production; chỉ có DB dev và DB tạm của CI.
6. Giữ `POST /me/consent` không gắn `@Roles`. Thêm: `ADMIN` không được tự xóa tài khoản qua `DELETE /me` (403 kèm thông báo rõ), để hệ
   thống không mất quản trị viên. Có test (tiêu chí 43).
7. Đồng ý xóa thêm `practice_daily_usage` quá 180 ngày và `email_tokens` đã hết hạn quá 1 ngày.
8. 12 tháng của `ai_usage` tính là 365 ngày.
9. Job chạy 03:00 giờ VN, cộng một lần sau khởi động như mục 1.
10. Gộp 7 task thành 4 PR (mục 7); trong mỗi PR vẫn chia task và commit riêng.
11. `DROP TABLE` không chạy `ON DELETE CASCADE` (chỉ `DELETE` mới chạy); đã kiểm chứng trên `interview_thu`, kết quả ở mục 1.1. Vẫn giữ M2 trước M3.

## Câu hỏi mở (đã trả lời, xem "Đã chốt"; giữ lại để biết các phương án đã cân nhắc)
1. **Cách lên lịch job.** (a) `@nestjs/schedule` (thư viện first-party, phải thêm vào `package.json`), (b) tự viết `setTimeout`,
   (c) cron hệ điều hành, (d) `pg_cron`. Đề xuất **(b)**: không thêm thư viện, đúng NFR-23, đổi sang (a) dễ khi có thêm job.
2. **ADMIN đăng nhập web.** Hiện vào `/trang-chu` rồi gặp 403 ở API luyện tập. (a) Giữ nguyên (chỉ chủ dự án dùng, chưa có trang quản trị);
   (b) cho `ADMIN` gọi được cả API luyện tập (`@Roles('JOB_SEEKER','ADMIN')`) để tự thử sản phẩm; (c) frontend hiện thông báo "Tài khoản
   quản trị chưa có giao diện". Đề xuất **(a)** trong spec này; quyết lại khi làm FR-20/21. Thử sản phẩm thì dùng `timviec@demo.vn`.
3. **Cấp ADMIN ở production.** (a) SQL tay `UPDATE users SET role='ADMIN' WHERE email=…` ghi trong hướng dẫn deploy; (b) script
   `pnpm --filter backend admin:grant <email>`; (c) biến môi trường `ADMIN_EMAILS` đọc lúc đăng nhập. Đề xuất **(a)**: một người, ít khi làm;
   (c) biến vai trò thành cấu hình ngoài DB, khó thu hồi.
4. **`pv@demo.vn` ở DB dev.** (a) Để nguyên (thành `JOB_SEEKER`); (b) seed xóa tài khoản này nếu tồn tại; (c) xóa tay một lần. Đề xuất **(a)**:
   seed không nên xóa dữ liệu; ai muốn sạch thì `prisma migrate reset`.
5. **Đã có DB production chưa?** Nếu chưa, M2/M3 chỉ chạy trên dev và CI, quy trình sao lưu chỉ cần làm ở dev. Nếu có, cần lặp quy trình
   mục 6 trên máy chủ và báo trước cho người dùng về lần sao lưu. Đề xuất: người dùng xác nhận trước khi làm T3.
6. **`POST /me/consent`, `GET /tracks`, `DELETE /me` không có `@Roles`.** SRS mục 7 ghi `/me/consent` chỉ `JOB_SEEKER`. (a) Giữ nguyên (mọi
   vai trò đã đăng nhập); (b) thêm `@Roles('JOB_SEEKER')` cho `/me/consent`. Đề xuất **(a)**: vô hại, ngoài mục tiêu dọn dẹp; ghi lại để spec quản trị xem.
   Lưu ý: `ADMIN` hiện tự xóa được tài khoản mình qua `DELETE /me` (có thể mất quản trị duy nhất).
7. **Phạm vi xóa ngoài FR-15.** FR-15 chỉ nêu dữ liệu luyện tập và `ai_usage`. Spec đề xuất xóa thêm `practice_daily_usage` cũ hơn 180 ngày
   (dấu vết ngày nào ai luyện) và `email_tokens` hết hạn quá 1 ngày; giữ `budget_alerts`. (a) Đồng ý cả hai; (b) chỉ làm đúng FR-15.
   Đề xuất **(a)**: đều là dữ liệu gắn với người dùng không còn cần (Nghị định 13: giữ không quá thời gian cần thiết).
8. **Mốc 12 tháng của `ai_usage`.** (a) 365 ngày; (b) cùng ngày năm trước theo lịch VN. Đề xuất **(a)** (đơn giản, lệch tối đa 1 ngày).
9. **Giờ chạy job.** Đề xuất 03:00 giờ VN + một lần 60 giây sau khởi động. Người dùng muốn giờ khác hoặc không chạy lúc khởi động thì nêu.
