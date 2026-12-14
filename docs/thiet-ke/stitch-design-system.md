---
name: "InterviewHub Modern Tech Craft"
description: "Hệ thống thiết kế hiện đại, năng động và thông minh cho nền tảng phỏng vấn kỹ thuật và trợ lý AI InterviewHub."
---

## Overview

InterviewHub là nền tảng phỏng vấn kỹ thuật trực tuyến kết hợp trợ lý nghề nghiệp AI dành cho người Việt. Giao diện mang tinh thần **hiện đại, năng động và thông minh**: nền sáng thoáng `#F8FAFC`, thẻ trắng tinh `#FFFFFF` với viền mảnh `#E2E8F0` và đổ bóng nhẹ tinh tế, tiêu đề **Plus Jakarta Sans** sắc nét kết hợp **Be Vietnam Pro** và **JetBrains Mono** cho dữ liệu và mã nguồn.

Hệ thống giữ cấu trúc rõ ràng, nhiều khoảng thở và tránh các hiệu ứng rườm rà. Tỷ lệ màu cân bằng với **70% nền sáng trung tính**, **20% xanh cobalt thông minh** (`#2563EB` cho hành động chính, `#EFF6FF` cho vùng chọn & gợi ý AI), **10% vàng hổ phách năng động** (`#F59E0B` và `#FEF3C7` cho điểm nhấn, tiến trình, streak); đỏ `#DC2626` chỉ dùng cho ghi hình, kết thúc buổi hoặc cảnh báo.

## Colors

Bảng màu hiện đại, độ tương phản cao đạt chuẩn WCAG AA trên mọi bề mặt.

- **Primary (`#2563EB` & `#EFF6FF`):** Xanh cobalt cho nút chính, liên kết, trạng thái đang chọn và khối trợ lý thông minh; nền nhạt `#EFF6FF` cho vùng chọn và thẻ nổi bật.
- **Accent (`#F59E0B` & `#FEF3C7`):** Vàng hổ phách năng động cho điểm nhấn, huy hiệu, trạng thái "Đang diễn ra", nét gạch chân hiện đại; nền `#FEF3C7` cho khối nhấn và thông báo.
- **Error (`#DC2626` & `#FEE2E2`):** Đỏ sắc nét chỉ dùng cho chấm ghi hình, nút "Kết thúc buổi", lỗi, test không đạt; nền nhạt `#FEE2E2`.
- **Success (`#10B981` & `#D1FAE5`):** Xanh ngọc chỉ dùng cho thành công (test đạt, "Hire").
- **Surface (`#F8FAFC` & `#FFFFFF`):** Nền trang `#F8FAFC`, thẻ trắng `#FFFFFF`, nền phụ `#F1F5F9`, chữ chính `#0F172A`, chữ phụ `#475569`, viền `#E2E8F0`. Khung soạn code nền `#0F172A` với cú pháp sáng rõ.

```yaml
colors:
  primary: "#2563EB"
  on-primary: "#FFFFFF"
  primary-text: "#1D4ED8"
  primary-container: "#EFF6FF"
  on-primary-container: "#1E3A8A"
  accent: "#F59E0B"
  on-accent: "#0F172A"
  accent-container: "#FEF3C7"
  on-accent-container: "#78350F"
  error: "#DC2626"
  on-error: "#FFFFFF"
  error-container: "#FEE2E2"
  on-error-container: "#991B1B"
  success: "#10B981"
  on-success: "#054232"
  success-container: "#D1FAE5"
  on-success-container: "#065F46"
  surface: "#F8FAFC"
  on-surface: "#0F172A"
  surface-container: "#FFFFFF"
  surface-container-low: "#F1F5F9"
  on-surface-variant: "#475569"
  outline: "#E2E8F0"
  outline-strong: "#0F172A"
  code-surface: "#0F172A"
  on-code-surface: "#F8FAFC"
```

## Typography

Tiêu đề dùng **Plus Jakarta Sans** sắc nét, hiện đại; nội dung dùng **Be Vietnam Pro** cỡ 15–16px thoáng mắt; mã nguồn và số liệu dùng **JetBrains Mono**.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.6px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Be Vietnam Pro"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Be Vietnam Pro"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Bố cục máy tính chuẩn rộng **1440px** theo lưới **8px**. Giao diện ứng dụng dùng thanh điều hướng bên trái cố định (`256px`) gồm 6 mục (hoặc 4 mục cho người tìm việc); phía trên là thanh tìm kiếm, thông báo và ảnh đại diện.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 32px
```

## Elevation & Depth

Chiều sâu được tạo bằng **tương phản bề mặt sáng** (`#F8FAFC` vs `#FFFFFF` vs `#EFF6FF` / `#FEF3C7`) và **viền mảnh 1px** (`#E2E8F0`), kết hợp đổ bóng nhẹ cho thẻ nổi bật và hộp thoại.

## Shapes

Bo góc hiện đại **10px** cho nút và thẻ tiêu chuẩn, **14px** cho khối lớn, **6px** cho nhãn nhỏ.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 10px
  lg: 14px
  full: 9999px
```

## Motion & Micro-interaction

Chuyển động nhanh, mượt và dứt khoát. Chỉ hoạt ảnh trên `transform`, `opacity` và màu sắc; không lặp vô tận trừ chấm ghi hình đang hoạt động.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Giọng điệu:** Thân thiện, rõ ràng, có hơi người như một đồng nghiệp tin cậy ("Sẵn sàng chưa? Mình bắt đầu nhé", "Chờ ứng viên vào phòng", "Đã chấm xong 4/5 tiêu chí").
- **Dữ liệu thật:** Luôn dùng tên người Việt tự nhiên (Nguyễn Lan, Trần Minh, Lê Hoàng Phúc, Phạm Thu Hà), vị trí thực tế ("Backend Developer", "Frontend Engineer", "Product Designer"), và số liệu cụ thể.
- **Nhãn hành động:** Dùng động từ cụ thể ("Vào phòng phỏng vấn", "Tạo lịch mới", "Xem góp ý AI") thay vì "OK" hay "Tiếp tục".

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

## Do's and Don'ts

- **Không** dùng gradient tím neon, hiệu ứng kính mờ (`backdrop-blur`), đốm sáng phát quang, hoặc hình minh họa 3D chung chung.
- **Không** biến mọi khối thành thẻ bo tròn giống hệt nhau; phối hợp khối màu tràn viền, bảng, danh sách và thẻ.
- **Luôn** dùng viền mảnh `1px` (`#E2E8F0` hoặc `#0F172A`) và giữ độ tương phản chữ đạt WCAG AA.
- **Luôn** sử dụng toàn bộ chữ giao diện bằng tiếng Việt tự nhiên, không dùng Lorem ipsum.
