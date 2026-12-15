# Kế hoạch: Trang quản trị chi phí (FR-20)

Spec: `specs/quan-tri-chi-phi/spec.md` (đã duyệt 2026-12-15). Nhánh `feat/chuan-bi-ra-mat` (sau T3 của chuẩn bị ra mắt).

- [ ] T1. Backend: module `admin`, `GET /admin/usage` (`@Roles('ADMIN')`), e2e trước (đỏ 404).
- [ ] T2. Frontend: `adminApi.usage` trong `api.ts`, mục điều hướng theo vai trò, chuyển hướng sau đăng nhập, trang `/quan-tri`.
      Unit trước; Playwright (API giả), ảnh 1366px và 390px.
