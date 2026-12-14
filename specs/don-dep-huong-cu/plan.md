# Kế hoạch: Dọn dẹp hướng cũ
Spec: `specs/don-dep-huong-cu/spec.md` (Đã duyệt 2026-12-14). Nhánh hiện tại: `feat/don-dep-huong-cu` (từ main `91b1e11`).

Gộp theo 4 PR đã chốt. Mỗi task: TDD (test đỏ trước), rồi `pnpm typecheck`, `pnpm lint`, `pnpm test`,
`pnpm --filter backend test:e2e` xanh, ghi `docs/nhat-ky.md`, commit riêng.

**Quy tắc (rút kinh nghiệm ở T2, 2026-12-14):** task nào làm đổi hành vi thì sửa luôn các test cũ kiểm hành vi đó **trong cùng task**,
để task kết thúc với toàn bộ test xanh. Trước khi viết code, grep test cũ đang kiểm hành vi sắp đổi và ghi chúng vào mục "File" của
task. Sửa test cũ vẫn phải hỏi người dùng trước, và giữ nguyên điều test kiểm tra (chỉ đổi giá trị theo spec hoặc cách dựng dữ liệu);
hành vi không còn thì nói rõ test nào phủ thay hoặc vì sao bỏ. Mỗi PR một nhánh tách từ main mới nhất sau khi PR trước merge
(PR 1 dùng nhánh hiện tại).

**Không thêm thư viện nào** (đã chốt cách (b) cho job, không dùng `@nestjs/schedule`).
**Phải hỏi người dùng trước khi:**
- xóa `backend/src/auth/role.spec.ts` (T2);
- áp M2 (T5) và M3 (T6) lên DB dev;
- `dropdb interview_thu` (bản sao đã tạo khi kiểm chứng `DROP` và `DELETE` ngày 2026-12-14; T5 tạo lại từ bản sao lưu mới).

---

## PR 1: vai trò trên `users.role` (không xóa dữ liệu)

- [x] **T1. Migration M1: cột `users.role`, chép ADMIN; seed đặt vai trò** (≈ 45 phút)
  - Mục tiêu: có enum `UserRole` và cột `role` (mặc định `JOB_SEEKER`); người có membership ADMIN thành `ADMIN`. Code chưa đọc cột này.
  - File:
    - `backend/prisma/schema.prisma`: thêm `enum UserRole`, `User.role`.
    - Migration mới `<ts>_vai_tro_nguoi_dung` (`--create-only`; thêm tay dòng `UPDATE … FROM memberships`).
    - `backend/prisma/seed.ts`: upsert `admin@demo.vn` đặt `role: ADMIN` ở cả `create` và `update`.
  - Tiêu chí: 1, 19.
  - Test (viết trước): e2e `backend/test/vai-tro.e2e-spec.ts` (mới, giao `tester`) có test đầu tiên: cột `users.role` tồn tại với kiểu
    `UserRole`; `admin@demo.vn` là `ADMIN` sau seed. Đỏ vì chưa có cột.
  - Kiểm thêm bằng SQL trên DB dev sau khi migrate: `ADMIN 1`, `JOB_SEEKER 3`; ghi nhật ký.

- [x] **T2. Guard đọc vai trò từ DB (cách C), token không còn `role`** (≈ 90 phút)
  - Mục tiêu: một nguồn sự thật cho vai trò; token cũ mang `CANDIDATE` vẫn dùng được; thu hồi ADMIN có hiệu lực ngay.
  - File:
    - `backend/src/auth/role.ts`: `ROLES = ['JOB_SEEKER','ADMIN']`, `JwtPayload` bỏ `role`, bỏ `resolveRole`.
    - `backend/src/auth/roles.guard.ts`: truy vấn có sẵn chọn thêm `role`, `req.user.role` lấy từ DB.
    - `backend/src/auth/auth.service.ts`: `userSelect` chọn `role`, `toPublic` trả `user.role`, `issue()` ký `{ sub, email }`.
    - `backend/src/practice/practice.controller.ts`, `backend/src/progress/progress.controller.ts`: `@Roles('JOB_SEEKER')`.
    - `backend/src/auth/roles.guard.spec.ts`: sửa theo spec mục 2.
    - `backend/src/auth/role.spec.ts`: **xóa** (đã hỏi; bảng phủ thay được duyệt 2026-12-14).
    - Chuyển từ T3 lên (người dùng đồng ý 2026-12-14, vì T2 làm 5 test cũ đỏ): `backend/test/auth.e2e-spec.ts` (`CANDIDATE` →
      `JOB_SEEKER` ở 3 chỗ; test "admin ADMIN, pv INTERVIEWER" bỏ nửa `pv@demo.vn`, giữ nửa admin), `backend/test/progress.e2e-spec.ts`
      (403 bằng người dùng ADMIN do test tự tạo thay cho `pv@demo.vn`).
  - Tiêu chí: 2, 3, 4 (phần đăng nhập admin), 5, 6, 7, 8, 9, 10, 11, 44.
  - Test (viết trước):
    - Unit `roles.guard.spec.ts`: DB giả có `role`; token cũ `CANDIDATE` + DB `JOB_SEEKER` → qua; token khai `ADMIN` + DB `JOB_SEEKER`
      → 403; DB đổi `ADMIN` → `JOB_SEEKER` giữa hai request → 403 (9); các ca 401 giữ nguyên.
    - e2e `vai-tro.e2e-spec.ts`: đăng ký → `JOB_SEEKER`, JWT giải mã không có `role` (5); token tự ký định dạng cũ `role: 'CANDIDATE'`
      → `GET /practice-sessions` 200 (6); ADMIN → 403 ở `POST /practice-sessions`, `GET /progress` (10).

- [x] **T3. ADMIN không tự xóa tài khoản; hướng dẫn cấp ADMIN; token tự ký trong test bỏ `role`** (≈ 45 phút)
  - Mục tiêu: các quyết định 6, 3 ở mục "Đã chốt" của spec. (Phần bỏ phụ thuộc `pv@demo.vn` đã làm ở T2.)
  - File:
    - `backend/test/gioi-han.e2e-spec.ts`: payload tự ký bỏ `role` (test vẫn xanh vì guard bỏ qua `role`; chỉ dọn cho đúng định dạng mới).
    - `backend/src/auth/auth.controller.ts` (`DELETE /me`), có thể cả `auth.service.ts`: ADMIN → 403 với thông báo đã chốt, không xóa gì.
    - `docs/deploy.md`: câu SQL mẫu cấp ADMIN và câu kiểm tra.
  - Tiêu chí: 43, 45.
  - Test (viết trước): e2e trong `vai-tro.e2e-spec.ts`: ADMIN `DELETE /me` → 403 + thông báo, tài khoản còn nguyên; JOB_SEEKER xóa được
    (test cũ trong `tai-khoan.e2e-spec.ts`, phải vẫn xanh).

- [x] **T4. Frontend: kiểu `Role` mới** (≈ 30 phút)
  - Mục tiêu: frontend khớp API (`role` là `JOB_SEEKER` | `ADMIN`).
  - File: `frontend/src/lib/api.ts` (`type Role`), `frontend/src/lib/api.spec.ts`, `frontend/src/features/luyen-tap/fixtures.ts`,
    `frontend/src/features/tien-bo/fixtures.ts` và 4 file `frontend/src/features/tai-khoan/*.spec.tsx` (spec mục 2).
  - Tiêu chí: 13; phần frontend của 12.
  - Test: đổi kiểu trước thì `pnpm --filter frontend typecheck` đỏ ở các fixture còn `CANDIDATE` (đó là phép thử đỏ), sửa rồi xanh.
    Test hiện có giữ nguyên điều kiểm tra.

## PR 2: xóa bảng hướng doanh nghiệp (⚠️ xóa dữ liệu)
Mỗi migration theo đúng quy trình spec mục 6:
1. dừng backend;
2. `pg_dump` ra `~/sao-luu-interview` (ngoài repo);
3. đếm trước;
4. chạy thử trên `interview_thu`;
5. đếm sau;
6. hỏi người dùng rồi mới áp lên DB dev;
7. ghi nhật ký (tên file sao lưu, số dòng trước/sau).

Viết `specs/don-dep-huong-cu/khoi-phuc.md` (lệnh `pg_restore` và cách làm lại thủ công) ở T5.

- [x] **T5. Migration M2: bỏ `questions.org_id`** (≈ 60 phút)
  - File:
    - `backend/prisma/schema.prisma`: bỏ `Question.orgId`, `org`, `@@index([orgId])`.
    - Migration mới `<ts>_bo_org_khoi_cau_hoi`.
    - `backend/prisma/seed.ts`: tìm câu hỏi theo `title`, không gắn `orgId`.
    - `specs/don-dep-huong-cu/khoi-phuc.md`.
  - Tiêu chí: 14, 18, 19, 46 (phần M2).
  - Test (viết trước): e2e `backend/test/schema-don-dep.e2e-spec.ts` (mới, giao `tester`): `information_schema.columns` không có
    `questions.org_id`. Đỏ trước migration. Kiểm `migration.sql` không có `DELETE`.

- [x] **T6. Migration M3: xóa 6 bảng, 3 enum, `users.totp_secret`** (≈ 90 phút)
  - File:
    - `backend/prisma/schema.prisma`: bỏ các model, enum, cột (spec mục 2).
    - Migration mới `<ts>_xoa_bang_huong_doanh_nghiep`: so với SQL đã kiểm chứng ở spec mục 1.1.
    - `backend/prisma/seed.ts`: bỏ tổ chức, membership, `pv@demo.vn`, import `OrgRole`.
    - `backend/src/auth/auth.service.ts`: sửa chú thích còn nhắc membership.
  - Tiêu chí: 15, 16, 17, 18, 19, 46; phần backend của 12.
  - Test (viết trước): `schema-don-dep.e2e-spec.ts`: `to_regclass` 6 bảng là null, `pg_type` không còn 3 enum, `users` không còn
    `totp_secret`; `questions`, `question_templates`, `test_cases` còn dòng. `prisma migrate diff` giữa schema và DB rỗng.

## PR 3: seed mới

- [x] **T7. Seed: tách cấu hình và tài khoản demo, chặn demo ở production** (≈ 75 phút)
  - File: `backend/prisma/seed.ts`. Phần cấu hình (vị trí, tiêu chí, câu hỏi mẫu) chạy ở mọi môi trường; tài khoản demo chỉ chạy khi
    `nodeEnvOf(process.env) !== 'production'`. `timviec@demo.vn` có `dataConsentAt`. Upsert cập nhật `role` nhưng không đặt lại mật khẩu.
  - Tiêu chí: 20, 21, 22, 23, 24; hoàn tất 12 (grep ra 0).
  - Test (viết trước): e2e `backend/test/seed.e2e-spec.ts` (mới, giao `tester`) chạy `prisma db seed` bằng tiến trình con, env tối thiểu
    (không kế thừa `process.env`):
    - chạy hai lần, đếm trước và sau;
    - `NODE_ENV=production` thì không tạo tài khoản demo. Ca này dùng email riêng hoặc xóa tạm và tạo lại để không đụng DB dev: chọn
      cách cụ thể khi viết test, nếu phải xóa dữ liệu dev thì hỏi trước;
    - `admin@demo.vn` bị đổi về `JOB_SEEKER` thì seed đặt lại `ADMIN`, mật khẩu giữ nguyên.

## PR 4: job xóa dữ liệu quá hạn và `/health`

- [ ] **T8. `RetentionService.purge(now, batch)`** (≈ 90 phút)
  - File (mới): `backend/src/retention/retention.service.ts`, `backend/src/retention/retention.module.ts`.
  - Xóa theo lô, đúng bảng và mốc ở spec mục 5.1–5.2:
    - buổi quá 180 ngày (trước khi xóa, đặt `ai_usage.session_id` về null);
    - `ai_usage` quá 365 ngày;
    - `practice_daily_usage` quá 180 ngày (ngày VN);
    - `email_tokens` hết hạn quá 1 ngày.
  - Log một dòng số đếm; lỗi chỉ ghi `err.name`/`err.code`.
  - Tiêu chí: 25–35.
  - Test (viết trước): e2e `backend/test/xoa-du-lieu-qua-han.e2e-spec.ts` (mới, giao `tester`), Postgres thật:
    - `now` giả năm 2001, dữ liệu năm 2000, người dùng tiền tố `xoahan-e2e-`;
    - các ca biên 179/181 ngày, 364/366 ngày;
    - `batch = 2`;
    - chạy hai lần và chạy đồng thời;
    - log không chứa giá trị lính gác.

- [ ] **T9. Hẹn giờ: 03:00 giờ VN và một lần sau khởi động 60 giây** (≈ 60 phút)
  - File:
    - `backend/src/common/vn-time.ts`: thêm `msUntilNextVnTime`.
    - `backend/src/retention/retention.scheduler.ts` (mới): `OnApplicationBootstrap` chỉ hẹn giờ rồi trả về ngay, `OnModuleDestroy` hủy,
      dùng `timer.unref()`, cờ `running`, không chạy khi `nodeEnvOf === 'test'`.
    - Đăng ký `RetentionModule` trong `backend/src/app.module.ts`.
  - Tiêu chí: 36, 37, 38, 39, 47.
  - Test (viết trước): unit `vn-time.spec.ts` (36); unit `retention.scheduler.spec.ts` dùng `vi.useFakeTimers` (37, 38, 47);
    e2e: `app.close()` không để timer treo (39).

- [ ] **T10. `GET /health`: bỏ số người dùng, DB lỗi trả 503** (≈ 30 phút)
  - File: `backend/src/health.controller.ts`, `backend/test/auth.e2e-spec.ts` (kiểm body).
  - Tiêu chí: 40, 41.
  - Test (viết trước): unit `health.controller.spec.ts` (mới) với Prisma giả ném lỗi → 503, body không có thông báo gốc;
    e2e body đúng `{ status: 'ok', db: 'connected' }`.

---

Chung (mọi task): tiêu chí 42.

## Bảng tiêu chí → task
| Tiêu chí | Task |
|---|---|
| 1, 19 | T1 (19 kiểm lại ở T5, T6) |
| 2, 3, 4 (phần đăng nhập admin), 5–11, 44 | T2 |
| 4 (phần còn lại: `timviec@demo.vn` → `JOB_SEEKER`, `/auth/me` của ADMIN) | T7 |
| 43, 45 | T3 |
| 13 | T4 |
| 12 | T4 (frontend), T6 (backend), T7 (seed, hoàn tất) |
| 14, 18, 46 | T5 (18, 46 cả ở T6) |
| 15, 16, 17 | T6 |
| 20–24 | T7 |
| 25–35 | T8 |
| 36–39, 47 | T9 |
| 40, 41 | T10 |
| 42 | Mọi task |
