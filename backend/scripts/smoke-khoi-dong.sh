#!/usr/bin/env bash
# R4 (specs/chuan-bi-ra-mat): chạy bản build như production rồi chờ GET /health trả 200.
# Bắt lỗi "test xanh nhưng build không khởi động được" (thiếu decorator metadata, import sai đường dẫn ESM, thiếu biến...).
#
# Cách dùng (từ thư mục backend, sau `pnpm build`):
#   DATABASE_URL=postgresql://... bash scripts/smoke-khoi-dong.sh
# Biến tùy chọn:
#   SMOKE_PORT      cổng chạy thử (mặc định 4200)
#   SMOKE_TIMEOUT   số giây chờ /health (mặc định 60)
#   SMOKE_BO_BIEN   tên một biến bắt buộc cần bỏ ra, để thử rằng script báo đỏ (ví dụ SMOKE_BO_BIEN=AI_API_KEY)
#
# Mọi giá trị dưới đây là giá trị GIẢ hợp lệ về khuôn dạng, không phải secret thật. Tiến trình chạy với môi trường sạch
# (env -i), nên không lẫn biến của máy hay của .env.
set -u

if [ -z "${DATABASE_URL:-}" ]; then
  echo "Thiếu DATABASE_URL (Postgres đã migrate)." >&2
  exit 2
fi
if [ ! -f dist/main.js ]; then
  echo "Chưa có dist/main.js: chạy 'pnpm build' trong backend trước." >&2
  exit 2
fi

PORT="${SMOKE_PORT:-4200}"
TIMEOUT="${SMOKE_TIMEOUT:-60}"
LOG="$(mktemp -t smoke-khoi-dong.XXXXXX)"

BIEN=(
  "NODE_ENV=production"
  "PORT=$PORT"
  "DATABASE_URL=$DATABASE_URL"
  "JWT_SECRET=smoke-$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')"
  "AI_API_KEY=smoke-khong-phai-khoa-that"
  "SMTP_HOST=smtp.example.com"
  "MAIL_FROM=Luyen phong van <no-reply@example.com>"
  "APP_URL=https://example.com"
  "ADMIN_ALERT_EMAIL=admin@example.com"
  "RUNNER_SECRET=smoke-khong-phai-khoa-runner"
  # FR-37: bắt buộc khi production, base64 của 32 byte ngẫu nhiên (khóa dùng một lần, không lưu ở đâu).
  "TOTP_ENC_KEY=$(head -c 32 /dev/urandom | base64 | tr -d '\n')"
)
if [ -n "${SMOKE_BO_BIEN:-}" ]; then
  LOC=()
  for b in "${BIEN[@]}"; do [ "${b%%=*}" = "$SMOKE_BO_BIEN" ] || LOC+=("$b"); done
  BIEN=("${LOC[@]}")
  echo "Thử bỏ biến $SMOKE_BO_BIEN."
fi

env -i PATH="$PATH" HOME="${HOME:-/tmp}" "${BIEN[@]}" node dist/main.js >"$LOG" 2>&1 &
PID=$!

dung() {
  kill "$PID" 2>/dev/null
  wait "$PID" 2>/dev/null
}

for _ in $(seq 1 "$TIMEOUT"); do
  if ! kill -0 "$PID" 2>/dev/null; then
    echo "SMOKE ĐỎ: tiến trình thoát trước khi /health trả 200. 50 dòng log cuối:" >&2
    tail -n 50 "$LOG" >&2
    rm -f "$LOG"
    exit 1
  fi
  if [ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/health")" = "200" ]; then
    echo "SMOKE XANH: bản build khởi động, GET /health trả 200."
    dung
    rm -f "$LOG"
    exit 0
  fi
  sleep 1
done

echo "SMOKE ĐỎ: quá ${TIMEOUT} giây mà /health chưa trả 200. 50 dòng log cuối:" >&2
tail -n 50 "$LOG" >&2
dung
rm -f "$LOG"
exit 1
