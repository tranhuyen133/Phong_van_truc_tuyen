#!/usr/bin/env bash
# Hook PostToolUse (Edit|Write): sau khi agent sửa một file .ts/.tsx,
# chạy typecheck của gói chứa file đó và các test liên quan tới file.
# Có lỗi -> in lỗi ra stderr và thoát mã 2: Claude Code đưa nội dung đó
# ngược lại cho agent để nó tự sửa. Không lỗi -> thoát 0, im lặng.
set -uo pipefail

root="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
file="$(jq -r '.tool_input.file_path // .tool_response.filePath // empty')"

# Chỉ quan tâm file TypeScript.
case "$file" in
  *.ts|*.tsx) ;;
  *) exit 0 ;;
esac
case "$file" in
  */node_modules/*|*/dist/*|*/.next/*) exit 0 ;;
esac

# Đường dẫn tương đối so với thư mục gốc dự án. Tên thư mục có dấu tiếng Việt
# nên chuẩn hóa Unicode (NFC) trước khi so, vì macOS có thể trả dạng NFD.
rel="$(python3 -I -c 'import os,sys,unicodedata as u
n=lambda p: u.normalize("NFC", os.path.abspath(p))
r=os.path.relpath(n(sys.argv[1]), n(sys.argv[2]))
print("" if r.startswith("..") else r)' "$file" "$root")"
case "$rel" in
  backend/*) pkg=backend ;;
  frontend/*) pkg=frontend ;;
  *) exit 0 ;;
esac
# Đường dẫn tính từ thư mục gói (vitest không nhận đường dẫn tuyệt đối có dấu).
pkg_rel="${rel#"$pkg"/}"

cd "$root/$pkg" || exit 0
report=""

# 1. Typecheck cả gói (lỗi kiểu ở file khác do thay đổi này gây ra cũng bị bắt).
if ! out="$(pnpm exec tsc --noEmit 2>&1)"; then
  report+=$'### Typecheck ('"$pkg"$') lỗi\n'"$(printf '%s\n' "$out" | head -40)"$'\n\n'
fi

# 2. Test liên quan (chỉ backend có Vitest). `vitest related` chạy các test
#    import trực tiếp hoặc gián tiếp file vừa sửa.
if [ "$pkg" = backend ] && [ -f "$pkg_rel" ]; then
  if ! out="$(pnpm exec vitest related "$pkg_rel" --run --passWithNoTests 2>&1)"; then
    report+=$'### Test liên quan lỗi\n'"$(printf '%s\n' "$out" | grep -vE '^\s*$' | tail -40)"$'\n\n'
  fi
fi

if [ -n "$report" ]; then
  {
    echo "Kiểm tra sau khi sửa $rel phát hiện lỗi:"
    echo
    printf '%s' "$report"
    echo "Nếu đang ở bước TDD vừa viết test (chưa có code) thì test fail là đúng mong đợi."
    echo "Nếu không, hãy sửa lỗi trên trước khi làm tiếp."
  } >&2
  exit 2
fi
exit 0
