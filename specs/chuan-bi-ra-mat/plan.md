# Kế hoạch: Chuẩn bị ra mắt

Spec: `specs/chuan-bi-ra-mat/spec.md` (đã duyệt 2026-12-15). Mỗi task: test trước (đỏ) → code (xanh) → chạy toàn bộ test → commit → nhật ký.
Nhánh `feat/chuan-bi-ra-mat`.

- [ ] T1 (R5). Bật `typescript/no-explicit-any` ở backend; kiểm frontend. Kiểm tay: thêm thử một `any` thì lint báo.
- [ ] T2 (R4). `backend/scripts/smoke-khoi-dong.sh` + bước CI. Đỏ trước: thiếu một biến bắt buộc thì script báo đỏ.
- [ ] T3 (R2). Hàm đổi tên DB test và hàm chặn (unit, đỏ trước), `test/setup-db-e2e.ts` làm `globalSetup`; đếm dòng DB dev
      trước/sau khi chạy e2e.
- [ ] T4 (R3). Công tắc `AI_ENABLED`. **Sau khi PR C của FR-07 vào main.**
