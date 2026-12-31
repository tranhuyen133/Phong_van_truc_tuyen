/**
 * Lượt AI cho CV mỗi ngày (giờ VN) theo gói. Đặt riêng ở đây vì cả bộ đếm lượt (resume) lẫn trang Gói (billing) cùng đọc:
 * resume đã dùng billing, nên billing không được import ngược lại resume.
 */
/** FR-40, FR-41: dùng chung cho chấm CV và thư xin việc. */
export const CV_AI_FREE_DAILY = 2;
export const CV_AI_PRO_DAILY = 10;
/** Spec cv-day-du: lượt viết lại một đoạn/câu, đếm riêng vì rẻ và hay bấm nhiều lần. */
export const CV_REWRITE_FREE_DAILY = 10;
export const CV_REWRITE_PRO_DAILY = 50;
