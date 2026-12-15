# R1 Kiểm tra biến môi trường khi chạy production
Trạng thái: Đã duyệt (2026-12-14, với các quyết định ở mục "Đã chốt")

Nguồn: `specs/canh-bao-chi-phi/plan.md`, mục "Task riêng", R1 và phần "Bổ sung (người dùng, 2026-12-14…)".

## Mục tiêu
Khi deploy, cấu hình sai phải lộ ra **ngay lúc khởi động** (fail fast), không phải khi người dùng thật gặp lỗi. Hiện tại
`NODE_ENV=production` thiếu `AI_API_KEY` thì `backend/src/ai/ai.module.ts` âm thầm dùng `FakeAiProvider` (in WARN "Chưa có
AI_API_KEY: đang dùng AI giả"): người dùng sẽ luyện với AI giả mà không ai biết. Thiếu `APP_URL` thì link email trỏ về
`http://localhost:3000`; thiếu `MAIL_FROM` thì người gửi là `...@localhost`, dễ bị máy chủ nhận từ chối. Các biến còn lại được kiểm
**lần lượt từng cái** ở từng module, nên sửa một biến, khởi động lại, mới thấy biến kế tiếp thiếu. Tính năng này thêm **một** hàm
kiểm tra chạy đầu tiên trong `main.ts`, báo **tất cả** biến thiếu trong **một** thông báo rồi dừng. Người dùng là người vận hành
(chính chủ dự án), không phải người luyện phỏng vấn.

## Phạm vi
Có:
- File mới `backend/src/config/env-check.ts`: danh sách biến bắt buộc ở production và hàm kiểm tra thuần (nhận `env` làm tham số).
- `backend/src/main.ts`: gọi hàm kiểm tra trước khi nạp `AppModule`; lỗi thì in một thông báo ra stderr và thoát mã 1.
- `backend/src/ai/ai.module.ts`: tách factory `AiProvider` thành hàm thuần `createAiProvider(env, config)`; production không có khóa
  thì ném lỗi, **không bao giờ** trả `FakeAiProvider`. Dev/test giữ nguyên (thiếu khóa thì AI giả + WARN).
- `.env.example`: chú thích "bắt buộc khi production" cho các biến trong danh sách.
- Test unit (hàm kiểm tra, factory AI) và test khởi động thật bằng tiến trình con.

Không:
- Kiểm tra giá trị sâu (tên miền có thật, `DATABASE_URL` kết nối được, `JWT_SECRET` đủ ngẫu nhiên). Chỉ làm các kiểm tra rẻ trong
  mục "Kiểm tra giá trị ở production" (đã chốt).
- Thêm thư viện (`@nestjs/config`, `zod`, `envalid`…): một hàm viết tay là đủ cho 7 biến.
- Chuyển các chỗ đọc `process.env` rải rác sang một `ConfigService` tập trung (việc lớn hơn, để sau).
- Biến hạ tầng hướng cũ (`REDIS_URL`, `LIVEKIT_*`): để spec dọn dẹp quyết, vì có thể bỏ hẳn.
- Biến frontend (`NEXT_PUBLIC_*`) và biến spike giọng nói (`ELEVENLABS_API_KEY`, `GOOGLE_*`): backend chưa dùng.
- Đường khởi động không qua `main.ts` (e2e dùng `Test.createTestingModule(AppModule)`, `prisma db seed`): không gọi hàm kiểm tra.

## Frontend
Không đổi.

## Backend

### Hiện trạng: nơi code đọc biến môi trường (`backend/src`)
| Biến | Nơi đọc | Thiếu thì hiện tại |
|---|---|---|
| `AI_API_KEY` | `ai/ai.module.ts` factory `AiProvider` (`process.env.AI_API_KEY`) | Mọi môi trường: WARN + `FakeAiProvider` |
| `AI_MODEL_TURN`, `AI_MODEL_FEEDBACK`, `AI_MONTHLY_BUDGET_USD` | `ai/ai-config.ts` `aiConfigFromEnv`, gọi từ factory `AI_CONFIG` | Mặc định `claude-haiku-5-5`, `claude-sonnet-5-5`, `20`; model không có giá hoặc trần không phải số dương: production lỗi khởi động, dev/test cảnh báo (cập nhật 2026-12-15, FR-07 T1; `AI_MODEL` cũ không còn được đọc) |
| `ADMIN_ALERT_EMAIL` | `ai/budget-alert.service.ts` `budgetAlertConfig(env, …)`, gọi từ `ai.module.ts` với `process.env` | Production: ném lỗi; dev/test: WARN |
| `SMTP_HOST` | `mail/mail.module.ts` factory `MAIL_TRANSPORT` và `smtpOptions(env)` | Production: ném lỗi; dev/test: in email ra log |
| `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | `mail/mail.module.ts` `smtpOptions(env)` | `587`; không xác thực |
| `MAIL_FROM` | `mail/mail.module.ts` `mailFrom(env)` | `APP_NAME <no-reply@localhost>` (mọi môi trường) |
| `APP_NAME` | `mail/mail.service.ts` `appName(env)` | `Luyện phỏng vấn với AI` |
| `APP_URL` | `mail/mail.service.ts` dòng ~98 (`process.env.APP_URL`, đọc lúc dựng link) | `http://localhost:3000` (mọi môi trường) |
| `JWT_SECRET` | `auth/auth.module.ts` `JwtModule.registerAsync` | Mọi môi trường: ném lỗi |
| `AUTH_RATE_LIMIT` | `auth/auth.module.ts` `ThrottlerModule.forRootAsync` | `20` |
| `PRACTICE_DAILY_LIMIT` | `practice/practice.service.ts` dòng ~95 (đọc mỗi lần gọi) | `3` |
| `PORT` | `main.ts` | `4000` |
| `OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET` | `app.module.ts` `ObserveModule.forRoot(...)` | `'YOUR_APP_KEY'`, `'YOUR_APP_SECRET'` |
| `DATABASE_URL` | Không đọc trong `src`; Prisma đọc qua `prisma/schema.prisma` (`env("DATABASE_URL")`) và `prisma.config.ts` (CLI) | Lỗi khi `PrismaService.onModuleInit` gọi `$connect()`, tức là sau khi các module khác đã dựng |
| `NODE_ENV` | `mail.module.ts`, `budget-alert.service.ts` | Không đặt = không phải production |

Nạp `.env`: `nest start --env-file .env` (Node nạp trước khi chạy code), `start:prod` = `node dist/main` (không tự nạp `.env`,
biến do môi trường deploy cung cấp). `main.ts` không gọi `dotenv`, nên lúc hàm kiểm tra chạy, `process.env` đã đầy đủ như khi Nest chạy.

### Danh sách biến bắt buộc khi `NODE_ENV=production` (đã chốt)
| Biến | Vì sao bắt buộc | Nơi dùng |
|---|---|---|
| `DATABASE_URL` | Không có thì không chạy được; hiện lỗi muộn và lẫn với lỗi Prisma | `prisma/schema.prisma` |
| `JWT_SECRET` | Ký token đăng nhập | `auth/auth.module.ts` |
| `AI_API_KEY` | Không có thì dùng AI giả, người dùng thật nhận câu hỏi/nhận xét giả | `ai/ai.module.ts` |
| `SMTP_HOST` | Không có thì email xác minh/đặt lại mật khẩu không gửi đi | `mail/mail.module.ts` |
| `MAIL_FROM` | Mặc định `@localhost` dễ bị từ chối/vào spam (vấn đề 8 của review) | `mail/mail.module.ts` `mailFrom` |
| `APP_URL` | Mặc định `http://localhost:3000`: link trong email hỏng | `mail/mail.service.ts` |
| `ADMIN_ALERT_EMAIL` | Người nhận cảnh báo chi phí 80% trần (FR-23) | `ai/budget-alert.service.ts` |

Thứ tự trong thông báo theo đúng thứ tự bảng trên (cố định, để test so khớp được).

Không bắt buộc (có mặc định an toàn hoặc không bắt buộc về chức năng): `PORT` (4000), `AI_MODEL_TURN` (`claude-haiku-5-5`), `AI_MODEL_FEEDBACK` (`claude-sonnet-5-5`),
`AI_MONTHLY_BUDGET_USD` (20), `PRACTICE_DAILY_LIMIT` (3), `AUTH_RATE_LIMIT` (20), `APP_NAME` (`Luyện phỏng vấn với AI`), `SMTP_PORT`
(587), `SMTP_USER`/`SMTP_PASS` (máy chủ SMTP không cần xác thực vẫn chạy), `OBSERVE_APP_KEY`/`OBSERVE_APP_SECRET` (không đặt =
chưa liên kết Observe, xem mục Observe). Ngoài phạm vi: `REDIS_URL`, `LIVEKIT_*` (để spec dọn dẹp hạ tầng hướng cũ quyết).

### Kiểm tra giá trị ở production (đã chốt: chỉ các kiểm tra rẻ)
Chỉ kiểm biến **đã có** giá trị (biến thiếu đã báo ở danh sách thiếu). Thông báo chỉ ghi **tên biến và lý do**, không in giá trị.
| Biến | Điều kiện sai → **lỗi** (chặn khởi động) | Lý do in ra |
|---|---|---|
| `NODE_ENV` | đã đặt nhưng không phải `development`/`test`/`production` (sau trim; ví dụ `Production`, `prod`, `staging`). Khi đó không kiểm biến nào khác | `giá trị không hợp lệ, phải là development/test/production` |
| `JWT_SECRET` | bằng chuỗi mẫu trong `.env.example` (`doi-chuoi-nay`) | `đang dùng chuỗi mẫu` |
| `JWT_SECRET` | ngắn hơn 32 ký tự (sau trim) | `ngắn hơn 32 ký tự` |
| `APP_URL` | `new URL(APP_URL)` không phân tích được | `không phải URL hợp lệ` |
| `APP_URL` | không phân tích được, hoặc protocol khác `http:`/`https:`, hoặc hostname rỗng (`localhost:3000` bị `new URL` hiểu thành scheme `localhost:`; `mailto:`, `ftp://`… cũng vậy) | `không phải URL hợp lệ` |
| `APP_URL` | hostname (bỏ một dấu chấm cuối) là `localhost`, kết thúc bằng `.localhost`, `0.0.0.0`, `::1`, `::`, thuộc dải `127.0.0.0/8` (kể cả dạng IPv6 ánh xạ `::ffff:127.x.x.x`) (xét hostname, không dò chuỗi con: `notlocalhost.vn`, `app-127-0-0-1.example.com`, `127.luyen.vn` hợp lệ) | `trỏ về localhost` |
| `MAIL_FROM` | domain của địa chỉ (bỏ một dấu chấm cuối) là `localhost` (bỏ tên hiển thị dạng `Tên <a@b>`; `a@localhost.luyen.vn` hợp lệ) | `địa chỉ @localhost` |

**Cảnh báo** (in WARN, không chặn):
- `APP_URL` hợp lệ nhưng protocol là `http:` → `APP_URL không dùng https` (bản demo có thể chạy http).
- `NODE_ENV` không đặt hoặc rỗng → `NODE_ENV chưa đặt: không kiểm tra biến môi trường production` (xem Giới hạn). `NODE_ENV` là
  `development`/`test` → không cảnh báo gì.

### Hàm kiểm tra (mới: `backend/src/config/env-check.ts`)
- `export const REQUIRED_IN_PRODUCTION: readonly string[]` theo bảng trên; `JWT_SECRET_SAMPLE = 'doi-chuoi-nay'`.
- `export function checkProductionEnv(env: NodeJS.ProcessEnv): { missing: string[]; invalid: string[]; warnings: string[] }`:
  - `missing`: chỉ khi `nodeEnvOf(env) === 'production'`; tên các biến mà `env[ten]?.trim()` rỗng hoặc `undefined`, theo thứ tự danh sách.
  - `invalid`: chỉ khi production; dạng `'JWT_SECRET (đang dùng chuỗi mẫu)'`, theo thứ tự bảng kiểm tra giá trị.
  - `warnings`: `APP_URL` không https (chỉ production, chỉ khi có giá trị và không sai), `NODE_ENV` chưa đặt.
  - Hàm thuần: không đọc `process.env`, không in gì.
- `export function assertProductionEnv(env: NodeJS.ProcessEnv): string[]`: `missing` hoặc `invalid` khác rỗng thì ném **một** `Error`
  gộp cả hai; không thì trả `warnings` để nơi gọi in.
- `NODE_ENV` đọc qua **một** hàm chung `nodeEnvOf(env)` (bỏ khoảng trắng; trả `development`/`test`/`production`/`unset`/`invalid`),
  không so khớp chính xác chuỗi thô. Lớp thứ hai (`mail.module`, `budgetAlertConfig`, `createAiProvider`) dùng
  `requiresProductionConfig(env)`: `production` **hoặc** `invalid` đều bắt buộc đủ biến (đóng an toàn; bổ sung sau review R1).

Thông báo lỗi mẫu (một dòng, chỉ tên biến và lý do):
```
Cấu hình production chưa đúng. Thiếu: AI_API_KEY, MAIL_FROM. Sai: JWT_SECRET (đang dùng chuỗi mẫu), APP_URL (trỏ về localhost). Sửa rồi khởi động lại (xem .env.example).
```
Phần "Thiếu: …" hoặc "Sai: …" bỏ đi khi rỗng.

### Chỗ gọi: `backend/src/main.ts`
Thứ tự mới:
1. `import { assertProductionEnv } from './config/env-check.js'` (file này chỉ import kiểu của Node, không import Nest hay module nào).
2. Gọi `assertProductionEnv(process.env)` trong `try`; lỗi thì `console.error(err.message)` (chỉ thông báo, không stack trace) và
   `process.exit(1)`. Không lỗi thì in từng cảnh báo trả về bằng `console.warn` (mỗi cảnh báo một dòng, chưa có Logger của Nest).
3. Sau đó mới `const { AppModule, ObserveInstrument } = await import('./app.module.js')` rồi `NestFactory.create(...)` như cũ.

Vì sao dùng dynamic import: trong ESM, mọi `import` tĩnh được nạp và **chạy code cấp module trước** dòng lệnh đầu tiên của
`main.ts`. Ví dụ đời thường: import tĩnh giống dọn hết đồ ăn lên bàn trước khi kiểm tra khách có dị ứng; dynamic import là kiểm
xong mới dọn. Đọc code hiện tại:
- Factory chọn AI giả (`ai.module.ts`), SMTP (`mail.module.ts`), JWT (`auth.module.ts`), `budgetAlertConfig` đều nằm trong
  `useFactory`, chỉ chạy khi `NestFactory.create` dựng module, **không** chạy lúc import. Nên WARN "AI giả" hiện tại xuất hiện lúc dựng
  module, và chỉ cần gọi kiểm tra trước `NestFactory.create` là đủ chặn nó.
- Nhưng có code chạy lúc import: `app.module.ts` gọi `createObserveModule()` và `ObserveModule.forRoot({ appKey: process.env… })`
  ở cấp module (decorator `@Module` được đánh giá khi nạp file); thư viện `@nestjs/observe` đọc `process.env.OBSERVE_ENDPOINT` ở cấp
  module (`dist/agent/observe-reporting.util.js`); `@prisma/client`, `@anthropic-ai/sdk`, `nodemailer` cũng chạy code khi nạp. Hiện
  không cái nào in WARN về biến của ta hay chọn AI giả, nhưng không có gì bảo đảm sau này.
- Dynamic import `app.module.js` sau khi kiểm tra loại hẳn rủi ro này và giúp test (c) chạy được mà không cần build (khi kiểm tra
  thất bại thì không nạp file nào có decorator). Đánh đổi: `main.ts` dài thêm 1–2 dòng.

### Thay đổi ở `AiModule` (`backend/src/ai/ai.module.ts`)
- Tách `export function createAiProvider(env: NodeJS.ProcessEnv, config: AiConfig): AiProvider` (cùng file hoặc
  `ai/ai-provider.factory.ts`); `useFactory` chỉ gọi `createAiProvider(process.env, config)`.
- `const apiKey = env.AI_API_KEY?.trim()`; rỗng thì: production ném `Error('Thiếu biến môi trường AI_API_KEY: không dùng AI giả ở
  production.')`, **không** in WARN "AI giả"; khác production thì WARN + `FakeAiProvider` như cũ.
- Có khóa: dựng `Anthropic` + `AnthropicAiProvider` như cũ (khóa đã trim).
- Đây là lớp phòng thủ thứ hai cho trường hợp `AppModule` được dựng không qua `main.ts`.

### Các chỗ tự kiểm riêng lẻ: đề xuất GIỮ làm lớp phòng thủ thứ hai
`mail.module.ts` (SMTP_HOST), `auth.module.ts` (JWT_SECRET), `budgetAlertConfig` (ADMIN_ALERT_EMAIL), cộng thêm `createAiProvider`.
Lý do:
1. Có đường dựng `AppModule` không qua `main.ts` (e2e dùng `Test.createTestingModule`, sau này có thể có script/worker). Bỏ thì ở
   các đường đó production thiếu biến sẽ âm thầm chạy sai (in email ra log, AI giả).
2. Chúng gắn với chỗ dùng: ai đọc module biết ngay biến là bắt buộc. Chi phí giữ gần bằng 0, và test hiện có đã phủ chúng
   (FR-23 có test cho `budgetAlertConfig`).
3. Ở đường chính (`main.ts`), chúng không bao giờ chạy tới khi thiếu biến, nên không gây báo lần lượt.
Đánh đổi: danh sách biến nằm ở hai nơi; thêm biến mới phải nhớ cập nhật `REQUIRED_IN_PRODUCTION`. Ghi chú điều này ở đầu
`env-check.ts`. Không đổi thông báo của các chỗ này (không cần sửa test cũ).

### Observe (`backend/src/app.module.ts`, đã chốt lựa chọn b)
`appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY'` → mặc định `''` (cả `appSecret`): không đặt khóa = chưa liên kết, không gửi
bằng khóa giả. Không bắt buộc ở production.

### `.env.example`
Chỉ sửa chú thích, không đổi giá trị: ghi "Bắt buộc khi NODE_ENV=production" cho `DATABASE_URL`, `JWT_SECRET`, `AI_API_KEY`,
`SMTP_HOST`, `MAIL_FROM`, `APP_URL` (`ADMIN_ALERT_EMAIL` đã có); sửa chú thích "không đặt AI_API_KEY thì dùng AI giả" thành "chỉ ở
dev/test". File đang có thay đổi chưa commit của spike giọng nói: khi commit chỉ stage các dòng chú thích mới (`git add -p`), để
nguyên phần spike. (Đã chốt: không dùng `git add -p` vì môi trường không chạy lệnh tương tác; dựng nội dung cần stage từ bản đã commit
rồi `git hash-object -w` + `git update-index --cacheinfo`, như FR-23.)

### DB, API
Không đổi. Không migration.

## Cách test
- (a) Unit `backend/src/config/env-check.spec.ts`: gọi hàm với object `env` tự dựng, không đụng `process.env`; phủ cả kiểm tra giá trị
  và cảnh báo.
- (b) Unit `createAiProvider` (ví dụ `backend/src/ai/ai-provider.factory.spec.ts`): `env` tự dựng; kiểm `instanceof FakeAiProvider`;
  theo dõi `Logger.prototype.warn` bằng `vi.spyOn` để kiểm có/không có WARN.
- (c) Khởi động thật: test spawn tiến trình con `node --import tsx src/main.ts` (tsx đã có trong devDependencies) từ thư mục `backend`,
  với `env` **tự dựng tối thiểu** (`PATH`, `NODE_ENV=production`, vài biến có giá trị giả), không kế thừa `process.env` của tiến trình
  cha (để không lộ khóa thật và không bị `.env` của máy làm sai kết quả). Đề xuất đặt ở `backend/test/khoi-dong-production.e2e-spec.ts`
  (chạy chậm hơn unit vài giây; không cần DB). Có thời gian chờ (ví dụ 20 giây) để test không treo nếu backend lỡ khởi động được.
- Toàn bộ `pnpm test` và `pnpm --filter backend test:e2e` hiện có vẫn xanh (vitest đặt `NODE_ENV=test`, không bị chặn).

## Giới hạn
- `NODE_ENV` không được đặt thì không kiểm gì và vẫn có thể dùng AI giả (đã chốt: chấp nhận). Bù lại in WARN
  "NODE_ENV chưa đặt: không kiểm tra biến môi trường production" lúc khởi động. `NODE_ENV` chỉ có khoảng trắng tính là chưa đặt.
  Gõ sai (ví dụ `prod`, `Production`) thì **chặn khởi động** (bổ sung khi làm T2), không còn âm thầm bỏ qua kiểm tra.
  Môi trường deploy phải đặt đúng `NODE_ENV=production`; ghi vào hướng dẫn deploy khi có.
- Kiểm tra giá trị chỉ là các kiểm tra rẻ: không kiểm tên miền có thật, `MAIL_FROM` có đúng định dạng, `JWT_SECRET` có đủ ngẫu nhiên.
  `APP_URL` dùng http chỉ cảnh báo.
- Danh sách biến nằm ở hai nơi (hàm kiểm tra và từng module).
- Test (c) chỉ phủ đường thất bại; đường "đủ biến thì khởi động được" cần DB và khóa thật nên không test tự động.
- Test (c) chạy bằng `node --import tsx` (đã chốt khi làm T3): tsx/esbuild không sinh decorator metadata nên không dựng được
  `AppModule` kể cả khi cấu hình đúng. Test thêm khẳng định không có dấu vết dựng module (`InjectorLogger`, `decorator metadata`,
  `UndefinedDependencyException`) để bắt việc `main.ts` lỡ nạp `AppModule` trước khi kiểm tra. Đường "đủ biến" để cho smoke test
  chạy bản `dist` trong CI (`docs/lo-trinh.md`). Khẳng định 15 chỉ bắt "Nest đã bắt đầu dựng module": `main.ts` import tĩnh
  `AppModule` mà vẫn kiểm tra trước `NestFactory.create` thì test vẫn xanh. Lớp chặn import tĩnh là luật lint (tiêu chí 27).
- Luật lint 27 chỉ xét import **trực tiếp** trong `main.ts`. Import bắc cầu (ví dụ sau này `app.setup.ts` hay `env-check.ts` import
  `app.module`) không bị bắt; ai sửa các file `main.ts` import tĩnh phải giữ chúng không kéo theo `AppModule`.
- e2e và seed không đi qua `main.ts`, nên không được hàm kiểm tra bảo vệ (chỉ có lớp thứ hai).

## Tiêu chí nghiệm thu
Hàm kiểm tra (unit, `env-check.spec.ts`):
- [x] 1. `NODE_ENV=production`, đủ 7 biến có giá trị hợp lệ (https, `JWT_SECRET` 32 ký tự) → `assertProductionEnv` không ném lỗi, `checkProductionEnv` trả
      `missing`, `invalid`, `warnings` đều `[]`.
- [x] 2. `NODE_ENV=production`, thiếu `AI_API_KEY`, `MAIL_FROM`, `APP_URL` → ném đúng **một** lỗi, thông báo chứa đủ cả ba tên, theo
      thứ tự của `REQUIRED_IN_PRODUCTION`, và không chứa tên biến đã có.
- [x] 3. `NODE_ENV=production`, `env` chỉ có `NODE_ENV` → thông báo chứa đủ 7 tên biến.
- [x] 4. `NODE_ENV=production`, `SMTP_HOST='   '` (chỉ khoảng trắng), các biến khác đủ → lỗi nêu `SMTP_HOST`.
- [x] 5. `NODE_ENV=development`, `NODE_ENV=test`, và không có `NODE_ENV`, thiếu hết 7 biến → không ném lỗi.
- [x] 6. Thông báo lỗi không chứa giá trị của bất kỳ biến nào (test: đặt `JWT_SECRET='gia-tri-bi-mat-xyz'`, thiếu biến khác → thông
      báo không chứa `gia-tri-bi-mat-xyz`).
- [x] 7. Hàm không đọc `process.env`: đặt `process.env` thiếu hết với `NODE_ENV=production` nhưng truyền `env` đủ → không lỗi.

Factory AI (unit):
- [x] 8. `createAiProvider({ NODE_ENV: 'production' }, config)` ném lỗi có chữ `AI_API_KEY`, không trả `FakeAiProvider`, không gọi
      `Logger.warn` với chữ "AI giả".
- [x] 9. `createAiProvider({ NODE_ENV: 'production', AI_API_KEY: '  ' }, config)` cũng ném lỗi (khoảng trắng tính là thiếu).
- [x] 10. `createAiProvider({ NODE_ENV: 'development' }, config)` và `({ NODE_ENV: 'test' }, …)` trả `instanceof FakeAiProvider` và
      gọi `Logger.warn` một lần như cũ.
- [x] 11. `createAiProvider({ NODE_ENV: 'production', AI_API_KEY: 'sk-gia' }, config)` trả `instanceof AnthropicAiProvider` (không gọi
      mạng).

Khởi động thật (tiến trình con):
- [x] 12. `NODE_ENV=production`, chỉ có `DATABASE_URL` và `JWT_SECRET` (giá trị giả) → tiến trình thoát với mã khác 0 trong thời gian chờ.
- [x] 13. stderr của lần chạy ở tiêu chí 12 có **đúng một** dòng chứa "Cấu hình production chưa đúng", dòng đó liệt kê đủ
      `AI_API_KEY`, `SMTP_HOST`, `MAIL_FROM`, `APP_URL`, `ADMIN_ALERT_EMAIL`.
- [x] 14. stdout và stderr của lần chạy đó không chứa "AI giả", không chứa "Nest application successfully started", không chứa giá trị
      giả của `DATABASE_URL`/`JWT_SECRET`.

Khác:
- [x] 15. `main.ts` nạp `app.module.js` bằng dynamic import sau khi gọi `assertProductionEnv` (kiểm bằng review code; tiêu chí 14 là
      bằng chứng hành vi).
- [x] 16. Toàn bộ `pnpm test`, `pnpm --filter backend test:e2e`, `pnpm lint && pnpm typecheck` xanh; không thêm dependency nào vào
      `backend/package.json`.
- [x] 17. `.env.example` có chú thích "Bắt buộc khi NODE_ENV=production" cho đủ 7 biến trong danh sách; phần spike giọng nói không nằm
      trong commit.


Kiểm tra giá trị và cảnh báo (unit, `env-check.spec.ts`; bổ sung khi duyệt; 20b, 20c, 22b bổ sung khi làm T1):
- [x] 20b. `APP_URL` bị chặn: `http://localhost:3000`, `http://127.0.0.1`, `http://[::1]`, `https://app.localhost`, `http://0.0.0.0:4000`;
      không bị chặn: `https://notlocalhost.vn`, `https://app-127-0-0-1.example.com`, `https://localhost.luyen.vn`.
- [x] 20c. `APP_URL='abc'` → lỗi `APP_URL (không phải URL hợp lệ)`, thông báo không chứa `abc`.
- [x] 22b. `MAIL_FROM`: `no-reply@localhost`, `"Hỗ trợ" <ho-tro@localhost>` bị chặn; `no-reply@localhost.luyen.vn`,
      `Nhóm @localhost <no-reply@luyen.vn>` không bị chặn.
- [x] 18. Production, `JWT_SECRET='doi-chuoi-nay'` → lỗi có `JWT_SECRET (đang dùng chuỗi mẫu)`, không chứa `doi-chuoi-nay`.
- [x] 19. Production, `JWT_SECRET` 31 ký tự → lỗi `JWT_SECRET (ngắn hơn 32 ký tự)`; 32 ký tự → không lỗi về `JWT_SECRET`.
- [x] 20. Production, `APP_URL` là `http://localhost:3000`, `https://LOCALHOST`, `http://127.0.0.1:4000` → mỗi trường hợp lỗi
      `APP_URL (trỏ về localhost)`.
- [x] 21. Production, `APP_URL='http://demo.example.vn'` → không lỗi, `warnings` có `APP_URL không dùng https`;
      `https://demo.example.vn` → không cảnh báo.
- [x] 22. Production, `MAIL_FROM='Luyện <no-reply@localhost>'` → lỗi `MAIL_FROM (địa chỉ @localhost)`.
- [x] 23. Production, vừa thiếu `AI_API_KEY` vừa `JWT_SECRET` là chuỗi mẫu → **một** lỗi có cả "Thiếu: AI_API_KEY" và
      "Sai: JWT_SECRET (đang dùng chuỗi mẫu)".
- [x] 24. Không có `NODE_ENV` (hoặc rỗng) → không lỗi, `warnings` có đúng "NODE_ENV chưa đặt: không kiểm tra biến môi trường
      production"; `NODE_ENV=development`/`test` → `warnings` rỗng.
- [x] 25. `app.module.ts` không còn `'YOUR_APP_KEY'`/`'YOUR_APP_SECRET'`; không đặt khóa Observe thì mặc định `''`.

Bổ sung khi làm T2 (`NODE_ENV` không hợp lệ):
- [x] 26. `NODE_ENV` là `Production`, `prod`, `staging`, `PRODUCTION ` → một lỗi đúng nguyên văn
      "Cấu hình production chưa đúng. Sai: NODE_ENV (giá trị không hợp lệ, phải là development/test/production). Sửa rồi khởi động lại
      (xem .env.example)."; không báo biến thiếu nào khác.
- [x] 26b. `NODE_ENV` rỗng hoặc chỉ có khoảng trắng = chưa đặt → chỉ cảnh báo; `' production '` vẫn là production.
- [x] 26c. `NODE_ENV='gia-tri-la-xyz-123'` → thông báo không chứa giá trị đó (kiểm "không in giá trị" bằng giá trị lính gác, không
      bằng chuỗi có thể trùng chữ cố định trong thông báo; áp dụng cho cả tiêu chí 6, 20c).
- [x] 9b. Factory AI: `NODE_ENV=' production '` không khóa → ném lỗi (cùng cách hiểu `NODE_ENV` với hàm kiểm tra).

Bổ sung khi làm T4 (người dùng yêu cầu sau T3):
- [x] 27. Luật lint (`backend/.oxlintrc.json`, `no-restricted-imports`, chỉ áp cho `src/main.ts`): import tĩnh `./app.module(.js)`
      bị báo lỗi với thông báo "main.ts phải kiểm tra biến môi trường trước, rồi mới await import('./app.module.js')". oxlint chặn cả
      `import()` nên dòng `await import('./app.module.js')` duy nhất có `oxlint-disable-next-line` kèm chú thích. Kiểm chứng: tạm thêm
      import tĩnh → `pnpm lint` báo lỗi; bỏ đi → sạch. Bịt trường hợp test 15 không bắt được (công cụ chạy có decorator metadata).

Bổ sung sau review R1 (`/fix`, 2026-12-14):
- [x] 20d. `APP_URL` không phải http/https hoặc hostname rỗng (`localhost:3000`, `luyen.vn:443`, `mailto:`, `javascript:`, `ftp://`,
      `file://`) → `APP_URL (không phải URL hợp lệ)`.
- [x] 20e. `APP_URL` dấu chấm cuối (`http://LOCALHOST.`), `[::]`, `[::ffff:127.0.0.1]`, `127.0.0.2`, `127.255.255.254` → `trỏ về localhost`;
      `https://127.luyen.vn` hợp lệ.
- [x] 22c. `MAIL_FROM` `a@localhost.` (dấu chấm cuối) → lỗi.
- [x] 28. `nodeEnvOf` và `requiresProductionConfig` (`env-check.ts`) là cách hiểu `NODE_ENV` duy nhất; `mail.module`
      (`createMailTransport`), `budgetAlertConfig`, `createAiProvider` dùng nó: `' production '` và `Production` thiếu biến → báo lỗi.
- [x] 29. `.env.example` có `NODE_ENV=development` để `pnpm dev:be` không in cảnh báo "NODE_ENV chưa đặt" mỗi lần.

## Đã chốt (2026-12-14)
1. `OBSERVE_APP_KEY`/`OBSERVE_APP_SECRET`: lựa chọn (b), mặc định `''` = chưa liên kết, không bắt buộc.
2. Giữ các chỗ tự kiểm riêng lẻ (`mail.module`, `auth.module`, `budgetAlertConfig`, thêm `createAiProvider`) làm lớp thứ hai.
3. Kiểm thêm giá trị bằng các kiểm tra rẻ: `JWT_SECRET` khác chuỗi mẫu và ≥ 32 ký tự; `APP_URL` là URL http/https có hostname và
   hostname không trỏ về máy cục bộ (xem bảng kiểm tra giá trị; https chỉ cảnh báo, không chặn, vì bản demo có thể chạy http);
   domain của `MAIL_FROM` không phải `localhost`. (Ban đầu ghi "không chứa localhost"; đổi sang xét hostname/domain ở T1 và sau review.) Thông báo chỉ ghi tên biến
   và lý do, không in giá trị.
4. `NODE_ENV` không đặt: chấp nhận là giới hạn, nhưng in WARN "NODE_ENV chưa đặt: không kiểm tra biến môi trường production" lúc
   khởi động.
5. Test khởi động thật đặt trong bộ e2e.
6. `REDIS_URL`, `LIVEKIT_*` ngoài phạm vi R1, để spec dọn dẹp quyết.
7. `.env.example`: stage bằng `hash-object` + `update-index` thay cho `git add -p`.
