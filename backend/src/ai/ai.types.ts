/** Kiểu dữ liệu trao đổi giữa nghiệp vụ luyện tập và AI Service. */

export interface TranscriptLine {
  speaker: 'AI' | 'USER';
  kind: 'QUESTION' | 'FOLLOW_UP' | 'ANSWER' | 'CLOSING';
  text: string;
}

/** Vòng code (spec vong-code): bài đã nộp, đưa vào khối dữ liệu của prompt. */
export interface CodeContext {
  problemTitle: string;
  problemBody: string;
  language: string;
  code: string;
  passed: number;
  total: number;
  /** Trạng thái các test chưa đạt (không có input hay đáp án của test ẩn). */
  failedStatuses: string[];
}

export interface TurnContext {
  language: 'vi' | 'en';
  trackName: string;
  level: string;
  jdText: string | null;
  /** FR-39: bản chép tóm tắt CV của buổi; không có = buổi không dùng CV. */
  resumeSnapshot?: string | null;
  /** FR-48: hướng dẫn riêng của vị trí (cấu hình do quản trị viên đặt); không có = lời nhắc như cũ. */
  trackBrief?: string | null;
  mainQuestionCount: number;
  /** Câu chính hiện tại, đếm từ 1 (0 khi chưa hỏi câu nào). */
  questionIndex: number;
  followUpsOnCurrent: number;
  transcript: TranscriptLine[];
  code?: CodeContext;
}

export interface ScoreContext {
  language: 'vi' | 'en';
  trackName: string;
  level: string;
  jdText: string | null;
  criteria: { key: string; name: string; description: string }[];
  transcript: TranscriptLine[];
  code?: CodeContext;
}

export interface Rating {
  criterionKey: string;
  score: 1 | 2 | 3 | 4;
  reason: string;
  evidence: string;
}

export interface ScoreResult {
  ratings: Rating[];
  strengths: string[];
  improvements: string[];
}

export interface UsageOwner {
  userId: string;
  sessionId: string | null;
}

/** Mục đích lời gọi AI, khớp enum AiPurpose trong DB. */
export type AiPurposeName = 'TURN' | 'FEEDBACK' | 'CV_EXTRACT' | 'CV_REVIEW' | 'COVER_LETTER' | 'CV_REWRITE';

/** FR-38: chữ CV (đã ẩn email, số điện thoại) gửi đi để tách thành mục. */
export interface ResumeContext {
  kind: 'cv';
  text: string;
}

/** FR-40: chữ CV (đã ẩn liên hệ) và JD tùy chọn gửi đi để góp ý. */
export interface ResumeReviewContext {
  kind: 'cv-review';
  text: string;
  jdText: string | null;
}

/** FR-41: bản chép CV đã lưu (không có liên hệ, họ tên), JD và tùy chọn thư; gửi đi để viết nháp thư xin việc. */
export interface CoverLetterContext {
  kind: 'cover-letter';
  snapshot: string;
  jdText: string;
  language: 'vi' | 'en';
  tone: 'FORMAL' | 'FRIENDLY' | 'CONCISE';
  length: 'SHORT' | 'MEDIUM' | 'LONG';
}

/** Spec cv-day-du: một đoạn thư cần viết lại; họ tên, liên hệ trong đoạn đã thay bằng chỗ trống. */
export interface CvRewriteContext {
  kind: 'cv-rewrite';
  snapshot: string;
  jdText: string;
  paragraph: string;
  language: 'vi' | 'en';
  tone: 'FORMAL' | 'FRIENDLY' | 'CONCISE';
}
