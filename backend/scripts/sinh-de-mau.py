import json, subprocess, random, sys
random.seed(20261215)
R = lambda *a: random.randint(*a)

def arr(n, lo, hi): return ' '.join(str(R(lo, hi)) for _ in range(n))

P = []
def de(slug, title, levels, difficulty, tags, body, py, js, startPy, startJs, pub, hid, sol):
    P.append(dict(slug=slug, title=title, levels=levels, difficulty=difficulty, tags=tags, bodyMd=body,
                  refPy=py, refJs=js, starterPy=startPy, starterJs=startJs, public=pub, hidden=hid, solutionMd=sol))

RD_JS = "const lines = require('fs').readFileSync(0, 'utf8').split('\\n');\n"

de('tong-hai-so', 'Tổng hai số', ['intern'], 'EASY', ['cơ bản'],
   'Đọc hai số nguyên a, b trên một dòng (cách nhau một dấu cách). In ra a + b.\n\nGiới hạn: |a|, |b| ≤ 10^12.',
   'a, b = map(int, input().split())\nprint(a + b)\n',
   RD_JS + "const [a, b] = lines[0].trim().split(/\\s+/).map(BigInt);\nconsole.log((a + b).toString());\n",
   'a, b = map(int, input().split())\n# In kết quả\n',
   RD_JS + "const [a, b] = lines[0].trim().split(/\\s+/).map(Number);\n// In kết quả\n",
   ['1 2', '-5 5', '100 250'], ['0 0', '1000000 2000000', '-7 -8', '999999999999 1', '-1000000000000 1000000000000'],
   'Đọc dòng, tách bằng khoảng trắng, cộng lại. Lưu ý số lớn (JavaScript dùng BigInt).')

de('dao-chuoi', 'Đảo ngược chuỗi', ['intern'], 'EASY', ['chuỗi'],
   'Đọc một dòng chỉ gồm chữ cái tiếng Anh, chữ số và dấu cách (dài 1 đến 1.000 ký tự). In ra dòng đó theo thứ tự ngược lại.',
   'print(input()[::-1])\n',
   RD_JS + "console.log(lines[0].split('').reverse().join(''));\n",
   's = input()\n# In chuỗi đảo ngược\n', RD_JS + "const s = lines[0];\n// In chuỗi đảo ngược\n",
   ['hello', 'abc def', 'a'], ['racecar', '12345', 'Xin chao ban', 'ab', 'z' * 1000 + 'a'],
   'Duyệt từ cuối về đầu, hoặc dùng hàm đảo có sẵn. O(n).')

de('dem-nguyen-am', 'Đếm nguyên âm', ['intern'], 'EASY', ['chuỗi'],
   'Đọc một dòng chữ tiếng Anh (không dấu, dài tối đa 1.000 ký tự). In ra số nguyên âm (a, e, i, o, u), không phân biệt hoa thường.',
   "print(sum(1 for c in input().lower() if c in 'aeiou'))\n",
   RD_JS + "console.log([...lines[0].toLowerCase()].filter((c) => 'aeiou'.includes(c)).length);\n",
   's = input()\n# In số nguyên âm\n', RD_JS + "const s = lines[0];\n// In số nguyên âm\n",
   ['hello world', 'AEIOU', 'xyz'], ['Programming Interview', 'a', 'bcd fgh', 'The Quick Brown Fox Jumps Over The Lazy Dog', 'aA' * 400],
   'Duyệt từng ký tự, đổi về chữ thường, đếm ký tự thuộc tập nguyên âm. O(n).')

de('so-lon-nhat', 'Số lớn nhất', ['intern'], 'EASY', ['mảng'],
   'Dòng 1: số nguyên n (1 ≤ n ≤ 10^5). Dòng 2: n số nguyên (|x| ≤ 10^9). In ra số lớn nhất.\n\nKhông dùng hàm sắp xếp.',
   'input()\nprint(max(map(int, input().split())))\n',
   RD_JS + "const a = lines[1].trim().split(/\\s+/).map(Number);\nlet m = a[0];\nfor (const x of a) if (x > m) m = x;\nconsole.log(m);\n",
   'n = int(input())\na = list(map(int, input().split()))\n# In số lớn nhất\n',
   RD_JS + "const n = Number(lines[0]);\nconst a = lines[1].trim().split(/\\s+/).map(Number);\n// In số lớn nhất\n",
   ['5\n3 9 2 7 1', '3\n-4 -2 -9', '1\n42'],
   ['4\n0 0 0 0', '6\n1000000000 -1000000000 5 6 7 8', '2\n-1 -1'] + ['%d\n%s' % (n, arr(n, -10**9, 10**9)) for n in (2000, 5000)],
   'Giữ biến lớn nhất, duyệt một lần. O(n) thời gian, O(1) bộ nhớ.')

de('fizzbuzz', 'FizzBuzz', ['fresher'], 'EASY', ['vòng lặp'],
   'Đọc n (1 ≤ n ≤ 1.000). In từ 1 đến n, mỗi số một dòng; số chia hết cho 3 in "Fizz", chia hết cho 5 in "Buzz", chia hết cho cả 3 và 5 in "FizzBuzz".',
   "n = int(input())\nfor i in range(1, n + 1):\n    print('FizzBuzz' if i % 15 == 0 else 'Fizz' if i % 3 == 0 else 'Buzz' if i % 5 == 0 else i)\n",
   RD_JS + "const n = Number(lines[0]);\nconst out = [];\nfor (let i = 1; i <= n; i++) out.push(i % 15 === 0 ? 'FizzBuzz' : i % 3 === 0 ? 'Fizz' : i % 5 === 0 ? 'Buzz' : String(i));\nconsole.log(out.join('\\n'));\n",
   'n = int(input())\n# In từng dòng\n', RD_JS + "const n = Number(lines[0]);\n// In từng dòng\n",
   ['5', '15', '1'], ['3', '30', '100', '1000', '2'],
   'Kiểm chia hết cho 15 trước, rồi 3, rồi 5. O(n).')

de('chuoi-doi-xung', 'Chuỗi đối xứng', ['fresher'], 'EASY', ['chuỗi', 'hai con trỏ'],
   'Đọc một dòng (dài tối đa 10^5 ký tự). Chỉ xét chữ cái tiếng Anh và chữ số, không phân biệt hoa thường. In "YES" nếu đọc xuôi và ngược giống nhau, ngược lại in "NO".',
   "s = [c.lower() for c in input() if c.isascii() and c.isalnum()]\nprint('YES' if s == s[::-1] else 'NO')\n",
   RD_JS + "const s = [...(lines[0] ?? '')].filter((c) => /[a-z0-9]/i.test(c)).map((c) => c.toLowerCase());\nlet ok = true;\nfor (let i = 0, j = s.length - 1; i < j; i++, j--) if (s[i] !== s[j]) { ok = false; break; }\nconsole.log(ok ? 'YES' : 'NO');\n",
   's = input()\n# In YES hoặc NO\n', RD_JS + "const s = lines[0];\n// In YES hoặc NO\n",
   ['A man, a plan, a canal: Panama', 'race a car', 'abba'],
   ['a', '.,!?', '0P', 'No lemon, no melon', 'ab' * 20000 + 'a'],
   'Lọc ký tự hợp lệ, so hai đầu tiến vào giữa (hai con trỏ). O(n) thời gian; có thể O(1) bộ nhớ nếu không lọc ra mảng mới.')

def words(n):
    pool = ['an', 'ba', 'com', 'du', 'em', 'go', 'ha', 'it']
    return ' '.join(random.choice(pool) for _ in range(n))
de('tu-xuat-hien-nhieu-nhat', 'Từ xuất hiện nhiều nhất', ['fresher'], 'MEDIUM', ['map', 'chuỗi'],
   'Đọc một dòng gồm các từ viết thường, cách nhau bởi một dấu cách (1 đến 10^5 từ). In ra từ xuất hiện nhiều nhất và số lần, cách nhau một dấu cách. Nhiều từ cùng số lần thì in từ nhỏ nhất theo thứ tự từ điển.',
   "from collections import Counter\nc = Counter(input().split())\nw = min(c, key=lambda k: (-c[k], k))\nprint(w, c[w])\n",
   RD_JS + "const c = new Map();\nfor (const w of lines[0].trim().split(' ')) c.set(w, (c.get(w) ?? 0) + 1);\nlet best = null;\nfor (const [w, n] of c) if (!best || n > best[1] || (n === best[1] && w < best[0])) best = [w, n];\nconsole.log(best[0] + ' ' + best[1]);\n",
   'words = input().split()\n# In "từ số_lần"\n', RD_JS + "const words = lines[0].trim().split(' ');\n// In \"từ số_lần\"\n",
   ['the cat the dog', 'b a', 'x'], ['go go go', 'b b a a c', 'z y x', words(3000), words(20000)],
   'Đếm bằng map (từ → số lần) rồi chọn theo (số lần giảm dần, từ tăng dần). O(n).')

def twosum(n):
    a = random.sample(range(-10**6, 10**6), n)
    i, j = sorted(random.sample(range(n), 2))
    t = a[i] + a[j]
    # bảo đảm duy nhất: đổi mọi cặp khác có cùng tổng (hiếm) bằng cách sinh lại
    s = set(); cnt = 0
    seen = {}
    for k, x in enumerate(a):
        if t - x in seen: cnt += 1
        seen.setdefault(x, k)
    if cnt != 1: return twosum(n)
    return '%d %d\n%s' % (n, t, ' '.join(map(str, a)))
de('hai-so-co-tong', 'Hai số có tổng bằng target', ['fresher', 'junior'], 'MEDIUM', ['mảng', 'map'],
   'Dòng 1: n và target (2 ≤ n ≤ 10^5). Dòng 2: n số nguyên. Có đúng một cặp chỉ số i < j với a[i] + a[j] = target. In "i j" (đánh số từ 0).\n\nCách O(n²) sẽ quá thời gian với test lớn.',
   "n, t = map(int, input().split())\na = list(map(int, input().split()))\nseen = {}\nfor j, x in enumerate(a):\n    if t - x in seen:\n        print(seen[t - x], j)\n        break\n    seen.setdefault(x, j)\n",
   RD_JS + "const [n, t] = lines[0].trim().split(/\\s+/).map(Number);\nconst a = lines[1].trim().split(/\\s+/).map(Number);\nconst seen = new Map();\nfor (let j = 0; j < a.length; j++) {\n  if (seen.has(t - a[j])) { console.log(seen.get(t - a[j]) + ' ' + j); break; }\n  if (!seen.has(a[j])) seen.set(a[j], j);\n}\n",
   'n, target = map(int, input().split())\na = list(map(int, input().split()))\n# In "i j"\n',
   RD_JS + "const [n, target] = lines[0].trim().split(/\\s+/).map(Number);\nconst a = lines[1].trim().split(/\\s+/).map(Number);\n// In \"i j\"\n",
   ['4 9\n2 7 11 15', '3 6\n3 2 4', '2 6\n3 3'], [twosum(5), twosum(10), '5 0\n-3 1 2 3 9', twosum(3000), twosum(6000)],
   'Duyệt một lần, lưu giá trị → chỉ số vào map; với mỗi x kiểm target − x đã gặp chưa. O(n) thời gian, O(n) bộ nhớ.')

def brackets(n, ok=True):
    s=[]; st=[]
    pairs={'(' :')','[':']','{':'}'}
    for _ in range(n):
        if st and random.random()<0.5: s.append(pairs[st.pop()])
        else:
            c=random.choice('([{'); st.append(c); s.append(c)
    while st: s.append(pairs[st.pop()])
    if not ok:
        k=random.randrange(len(s)); s[k] = ')' if s[k] != ')' else ']'
    return ''.join(s)
de('ngoac-hop-le', 'Dãy ngoặc hợp lệ', ['junior'], 'MEDIUM', ['ngăn xếp'],
   'Đọc một dòng chỉ gồm các ký tự ( ) [ ] { } (dài 1 đến 10^5). In "YES" nếu mọi ngoặc mở được đóng đúng loại, đúng thứ tự; ngược lại in "NO".',
   "s = input().strip()\nst = []\npair = {')': '(', ']': '[', '}': '{'}\nok = True\nfor c in s:\n    if c in '([{':\n        st.append(c)\n    elif not st or st.pop() != pair[c]:\n        ok = False\n        break\nprint('YES' if ok and not st else 'NO')\n",
   RD_JS + "const s = lines[0].trim();\nconst st = [];\nconst pair = { ')': '(', ']': '[', '}': '{' };\nlet ok = true;\nfor (const c of s) {\n  if ('([{'.includes(c)) st.push(c);\n  else if (!st.length || st.pop() !== pair[c]) { ok = false; break; }\n}\nconsole.log(ok && !st.length ? 'YES' : 'NO');\n",
   's = input().strip()\n# In YES hoặc NO\n', RD_JS + "const s = lines[0].trim();\n// In YES hoặc NO\n",
   ['()[]{}', '([)]', '{[]}'], ['(', ')(', '((((((((((', brackets(20000), brackets(20000, ok=False)],
   'Dùng ngăn xếp: gặp ngoặc mở thì đẩy vào, gặp ngoặc đóng thì lấy ra so loại. Cuối cùng ngăn xếp phải rỗng. O(n).')

def intervals(n):
    rows=[]
    for _ in range(n):
        l=R(0,100000); rows.append('%d %d'%(l, l+R(0,50)))
    return '%d\n%s'%(n,'\n'.join(rows))
de('gop-khoang', 'Gộp các khoảng', ['junior'], 'MEDIUM', ['sắp xếp'],
   'Dòng 1: n (1 ≤ n ≤ 10^4). n dòng tiếp, mỗi dòng "l r" (0 ≤ l ≤ r ≤ 10^9) là một khoảng đóng. Gộp các khoảng giao nhau hoặc chạm nhau (ví dụ [1, 3] và [3, 5] thành [1, 5]). In các khoảng sau khi gộp, tăng dần theo l, mỗi khoảng một dòng "l r".',
   "n = int(input())\nv = sorted(tuple(map(int, input().split())) for _ in range(n))\nout = [list(v[0])]\nfor l, r in v[1:]:\n    if l <= out[-1][1]:\n        out[-1][1] = max(out[-1][1], r)\n    else:\n        out.append([l, r])\nprint('\\n'.join(f'{l} {r}' for l, r in out))\n",
   RD_JS + "const n = Number(lines[0]);\nconst v = [];\nfor (let i = 1; i <= n; i++) v.push(lines[i].trim().split(/\\s+/).map(Number));\nv.sort((a, b) => a[0] - b[0] || a[1] - b[1]);\nconst out = [v[0].slice()];\nfor (const [l, r] of v.slice(1)) {\n  const last = out[out.length - 1];\n  if (l <= last[1]) last[1] = Math.max(last[1], r);\n  else out.push([l, r]);\n}\nconsole.log(out.map(([l, r]) => l + ' ' + r).join('\\n'));\n",
   'n = int(input())\nkhoang = [tuple(map(int, input().split())) for _ in range(n)]\n# In các khoảng đã gộp\n',
   RD_JS + "const n = Number(lines[0]);\nconst khoang = [];\nfor (let i = 1; i <= n; i++) khoang.push(lines[i].trim().split(/\\s+/).map(Number));\n// In các khoảng đã gộp\n",
   ['4\n1 3\n2 6\n8 10\n15 18', '2\n1 4\n4 5', '1\n7 7'], ['3\n5 6\n1 2\n3 4', '3\n1 10\n2 3\n4 5', '2\n0 0\n0 0', intervals(500), intervals(5000)],
   'Sắp xếp theo đầu khoảng, duyệt và nối vào khoảng cuối nếu chạm nhau. O(n log n).')

def rstr(n, alpha='abcdefghij'): return ''.join(random.choice(alpha) for _ in range(n))
de('chuoi-con-khong-lap', 'Chuỗi con dài nhất không lặp ký tự', ['junior'], 'MEDIUM', ['cửa sổ trượt', 'chuỗi'],
   'Đọc một dòng gồm chữ cái tiếng Anh thường (dài 1 đến 10^5). In độ dài chuỗi con liên tiếp dài nhất không có ký tự nào lặp lại.\n\nCách thử mọi chuỗi con sẽ quá thời gian với test lớn.',
   "s = input().strip()\nlast = {}\nbest = start = 0\nfor i, c in enumerate(s):\n    if last.get(c, -1) >= start:\n        start = last[c] + 1\n    last[c] = i\n    best = max(best, i - start + 1)\nprint(best)\n",
   RD_JS + "const s = lines[0].trim();\nconst last = new Map();\nlet best = 0, start = 0;\nfor (let i = 0; i < s.length; i++) {\n  const c = s[i];\n  if ((last.get(c) ?? -1) >= start) start = last.get(c) + 1;\n  last.set(c, i);\n  best = Math.max(best, i - start + 1);\n}\nconsole.log(best);\n",
   's = input().strip()\n# In độ dài\n', RD_JS + "const s = lines[0].trim();\n// In độ dài\n",
   ['abcabcbb', 'bbbbb', 'pwwkew'], ['a', 'abcdefghijklmnopqrstuvwxyz', 'abba', rstr(50000), rstr(60000, 'abcdefghijklmnopqrstuvwxyz')],
   'Cửa sổ trượt: nhớ vị trí gặp gần nhất của mỗi ký tự, dời đầu cửa sổ khi gặp ký tự lặp. O(n).')

def topk(n, k):
    return '%d %d\n%s' % (n, k, arr(n, 1, 50))
de('k-so-pho-bien', 'K số xuất hiện nhiều nhất', ['junior'], 'MEDIUM', ['map', 'sắp xếp'],
   'Dòng 1: n và k (1 ≤ k ≤ số giá trị khác nhau, n ≤ 10^5). Dòng 2: n số nguyên. In k số xuất hiện nhiều nhất trên một dòng, cách nhau một dấu cách, theo số lần giảm dần; cùng số lần thì số nhỏ trước.',
   "from collections import Counter\nn, k = map(int, input().split())\nc = Counter(map(int, input().split()))\nprint(' '.join(str(x) for x, _ in sorted(c.items(), key=lambda p: (-p[1], p[0]))[:k]))\n",
   RD_JS + "const [n, k] = lines[0].trim().split(/\\s+/).map(Number);\nconst c = new Map();\nfor (const x of lines[1].trim().split(/\\s+/).map(Number)) c.set(x, (c.get(x) ?? 0) + 1);\nconst top = [...c].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, k).map(([x]) => x);\nconsole.log(top.join(' '));\n",
   'n, k = map(int, input().split())\na = list(map(int, input().split()))\n# In k số\n',
   RD_JS + "const [n, k] = lines[0].trim().split(/\\s+/).map(Number);\nconst a = lines[1].trim().split(/\\s+/).map(Number);\n// In k số\n",
   ['6 2\n1 1 1 2 2 3', '1 1\n5', '5 3\n4 4 2 2 9'], ['4 1\n7 8 8 7', '3 3\n3 2 1', '6 2\n-1 -1 5 5 5 -2', topk(2000, 5), topk(10000, 10)],
   'Đếm bằng map, sắp xếp các cặp (số, số lần) theo (số lần giảm, số tăng), lấy k phần tử đầu. O(n + m log m) với m số giá trị khác nhau.')

def run_py(code, inp):
    r = subprocess.run([sys.executable, '-c', code], input=inp, capture_output=True, text=True, timeout=20)
    if r.returncode != 0: raise SystemExit(f'loi giai sai: {r.stderr}')
    return r.stdout

out = []
for p in P:
    tests = [dict(input=i, expectedOutput=run_py(p['refPy'], i).rstrip('\n'), isHidden=False) for i in p['public']]
    tests += [dict(input=i, expectedOutput=run_py(p['refPy'], i).rstrip('\n'), isHidden=True) for i in p['hidden']]
    q = {k: p[k] for k in ('slug','title','levels','difficulty','tags','bodyMd','solutionMd')}
    q['templates'] = {'python': p['starterPy'], 'javascript': p['starterJs']}
    q['reference'] = {'python': p['refPy'], 'javascript': p['refJs']}
    q['tests'] = tests
    out.append(q)
assert len(out) == 12
print(json.dumps(out, ensure_ascii=False, indent=2))
