import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { TEN_SAN_PHAM } from '@/lib/ten-san-pham';

/** Ảnh xem trước khi chia sẻ link `/` (1200×630). Màu đọc từ token trong globals.css, không đặt màu riêng. */
export const alt = `${TEN_SAN_PHAM} cho người tìm việc`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

function token(name: string): string {
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  const m = css.match(new RegExp(`--color-${name}:\\s*([^;]+);`));
  if (!m) throw new Error(`Thiếu token --color-${name}`);
  return m[1].trim();
}

export default function OpenGraphImage() {
  const c = {
    surface: token('surface'),
    onSurface: token('on-surface'),
    variant: token('on-surface-variant'),
    primary: token('primary'),
    onPrimary: token('on-primary'),
    accent: token('accent'),
    onAccent: token('on-accent'),
    accentContainer: token('accent-container'),
    outline: token('outline-strong'),
  };
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: c.surface,
          color: c.onSurface,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 12,
              border: `3px solid ${c.outline}`,
              background: c.accent,
              color: c.onAccent,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 36,
              fontWeight: 700,
            }}
          >
            {'</>'}
          </div>
          <div style={{ fontSize: 44, fontWeight: 700 }}>{TEN_SAN_PHAM}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.15 }}>Phỏng vấn thử cho người tìm việc</div>
          <div style={{ fontSize: 34, color: c.variant }}>Hỏi, hỏi tiếp như người thật · Chấm thang 1–4 có lý do</div>
        </div>
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ display: 'flex', padding: '14px 28px', borderRadius: 12, background: c.primary, color: c.onPrimary, fontSize: 30 }}>
            3 buổi miễn phí mỗi ngày
          </div>
          <div style={{ display: 'flex', padding: '14px 28px', borderRadius: 12, background: c.accentContainer, fontSize: 30 }}>
            Backend · Frontend
          </div>
        </div>
      </div>
    ),
    size,
  );
}
