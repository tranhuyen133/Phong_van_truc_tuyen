/** Minh họa ở đầu trang chủ: người đang luyện với AI trên laptop. Tự vẽ bằng SVG, chỉ dùng màu token; để trang trí. */
export function HeroIllustration({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 360 224" className={className} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="1" width="358" height="222" rx="14" className="fill-accent-container stroke-outline-strong" />
      {/* Kệ sách và chậu cây */}
      <path d="M28 62h96" className="stroke-outline-strong" />
      <rect x="36" y="32" width="10" height="30" className="fill-primary stroke-outline-strong" />
      <rect x="48" y="38" width="10" height="24" className="fill-surface-container stroke-outline-strong" />
      <rect x="60" y="28" width="10" height="34" className="fill-accent stroke-outline-strong" />
      <path d="M96 62v-14h18v14z" className="fill-surface-container stroke-outline-strong" />
      <path d="M105 48c-10-4-10-14-8-18 7 3 9 10 8 18zm0 0c8-3 11-11 9-17-7 2-10 9-9 17z" className="fill-success stroke-outline-strong" />
      {/* Khung tranh */}
      <rect x="160" y="26" width="40" height="32" rx="3" className="fill-surface-container stroke-outline-strong" />
      <path d="M166 52l10-12 7 7 5-5 7 10" className="fill-none stroke-primary" />
      {/* Người luyện */}
      <path d="M252 104c-14-34 4-62 32-60 30 2 42 30 32 62-4 14 6 26 2 36h-60c-6-12 0-24-6-38z" className="fill-on-surface" />
      <path d="M276 104v22h20v-22" className="fill-surface-container stroke-outline-strong" />
      <path d="M262 82c0-16 10-24 22-24s22 8 22 24-10 28-22 28-22-12-22-28z" className="fill-surface-container stroke-outline-strong" />
      <path d="M262 78c10 0 20-6 24-14 4 8 12 12 20 14 0-18-10-26-22-26s-22 8-22 26z" className="fill-on-surface" />
      <path d="M274 86h1M292 86h1M277 97c4 4 10 4 14 0" className="fill-none stroke-outline-strong" />
      <path d="M238 184c2-34 16-58 48-58s46 24 48 58z" className="fill-primary stroke-outline-strong" />
      <path d="M252 152c-14 6-28 14-42 22l6 10 44-12" className="fill-primary stroke-outline-strong" />
      {/* Laptop với bong bóng hội thoại */}
      <path d="M92 108h96l10 70H102z" className="fill-code-surface stroke-outline-strong" />
      <path d="M100 116h82l8 54h-82z" className="fill-primary-container" />
      <rect x="110" y="124" width="48" height="16" rx="6" className="fill-surface-container stroke-primary" />
      <path d="M117 132h32" className="stroke-primary" />
      <rect x="130" y="146" width="48" height="16" rx="6" className="fill-accent stroke-outline-strong" />
      <path d="M138 154h30" className="stroke-outline-strong" />
      <path d="M96 178h116l8 8H88z" className="fill-surface-container stroke-outline-strong" />
      {/* Cốc nước và mặt bàn */}
      <path d="M52 160h24v20a6 6 0 01-6 6H58a6 6 0 01-6-6zM76 165h5a5 5 0 010 12h-5" className="fill-accent stroke-outline-strong" />
      <path d="M58 152c-3-4 3-6 0-10M68 152c-3-4 3-6 0-10" className="fill-none stroke-outline-strong" />
      <path d="M20 186h320v10H20z" className="fill-surface-container stroke-outline-strong" />
      <path d="M44 196v26M316 196v26" className="stroke-outline-strong" />
    </svg>
  );
}
