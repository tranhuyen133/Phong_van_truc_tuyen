import { spawn } from 'node:child_process';
import path from 'node:path';

// R1 T3 (specs/kiem-tra-bien-moi-truong): khởi động thật main.ts ở production với cấu hình thiếu.
// Tiến trình con chạy với env tự dựng tối thiểu, KHÔNG kế thừa process.env của vitest. Không cần DB.
//
// GIỚI HẠN: chạy bằng `node --import tsx`. tsx (esbuild) không sinh decorator metadata, nên KHÔNG dựng được AppModule
// (Nest báo "no decorator metadata" / UndefinedDependencyException) kể cả khi cấu hình đúng. Test này vì vậy chỉ phủ đường
// "thiếu biến → main.ts thoát sớm, trước khi nạp AppModule". Đường "đủ biến thì khởi động được" để cho smoke test chạy bản
// `dist` trong CI (docs/lo-trinh.md, việc trước khi ra mắt).

const THU_MUC_BACKEND = path.resolve(import.meta.dirname, '..');
const GIOI_HAN_CHO_MS = 20_000;
const GIA_TRI_LINH_GAC = 'linh-gac';
const BIEN_THIEU = ['AI_API_KEY', 'SMTP_HOST', 'MAIL_FROM', 'APP_URL', 'ADMIN_ALERT_EMAIL'] as const;
/** Dấu vết Nest đã bắt đầu dựng AppModule (dưới tsx sẽ chết vì thiếu decorator metadata). */
const DAU_VET_NAP_APP_MODULE = ['InjectorLogger', 'decorator metadata', 'UndefinedDependencyException'] as const;

interface KetQuaChay {
  maThoat: number | null;
  tinHieu: NodeJS.Signals | null;
  quaGio: boolean;
  stdout: string;
  stderr: string;
}

function dungEnvToiThieu(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH ?? '',
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://linh-gac-db-user:linh-gac-db-pass@127.0.0.1:1/linhgac',
    JWT_SECRET: 'bi-mat-linh-gac-jwt-0123456789-abcdef',
  };
  // tsx cần HOME để đặt cache biên dịch.
  if (process.env.HOME !== undefined) env.HOME = process.env.HOME;
  return env;
}

function chayMainProduction(): Promise<KetQuaChay> {
  return new Promise((resolve, reject) => {
    const con = spawn(process.execPath, ['--import', 'tsx', 'src/main.ts'], {
      cwd: THU_MUC_BACKEND,
      env: dungEnvToiThieu(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let quaGio = false;
    con.stdout.setEncoding('utf8');
    con.stderr.setEncoding('utf8');
    con.stdout.on('data', (d: string) => {
      stdout += d;
    });
    con.stderr.on('data', (d: string) => {
      stderr += d;
    });
    const hen = setTimeout(() => {
      quaGio = true;
      con.kill('SIGKILL');
    }, GIOI_HAN_CHO_MS);
    con.on('error', (err) => {
      clearTimeout(hen);
      reject(err);
    });
    con.on('close', (maThoat, tinHieu) => {
      clearTimeout(hen);
      resolve({ maThoat, tinHieu, quaGio, stdout, stderr });
    });
  });
}

describe('Khởi động production với cấu hình thiếu (e2e, tiến trình con)', () => {
  let kq: KetQuaChay;

  beforeAll(async () => {
    kq = await chayMainProduction();
  }, 30_000);

  it('12. NODE_ENV=production, chỉ có DATABASE_URL và JWT_SECRET (giá trị giả) → tiến trình thoát với mã khác 0 trong thời gian chờ', () => {
    expect(kq.quaGio, 'tiến trình không thoát trong 20 giây').toBe(false);
    expect(kq.maThoat).not.toBeNull();
    expect(kq.maThoat).not.toBe(0);
  });

  it('13. stderr của lần chạy ở tiêu chí 12 có đúng một dòng chứa "Cấu hình production chưa đúng", dòng đó liệt kê đủ AI_API_KEY, SMTP_HOST, MAIL_FROM, APP_URL, ADMIN_ALERT_EMAIL', () => {
    const dong = kq.stderr.split(/\r?\n/).filter((d) => d.includes('Cấu hình production chưa đúng'));
    expect(dong, `stderr:\n${kq.stderr}`).toHaveLength(1);
    for (const ten of BIEN_THIEU) {
      expect(dong[0]).toContain(ten);
    }
  });

  it('14. stdout và stderr của lần chạy đó không chứa "AI giả", không chứa "Nest application successfully started", không chứa giá trị giả của DATABASE_URL/JWT_SECRET', () => {
    const tatCa = `${kq.stdout}\n${kq.stderr}`;
    expect(tatCa).not.toContain('AI giả');
    expect(tatCa).not.toContain('Nest application successfully started');
    expect(tatCa).not.toContain(GIA_TRI_LINH_GAC);
    // Thông báo một dòng, không có stack trace.
    expect(tatCa).not.toContain('    at ');
  });

  // Phạm vi: chỉ bắt "Nest đã bắt đầu dựng module" trước khi kiểm tra. Import tĩnh AppModule mà vẫn kiểm tra trước
  // NestFactory.create thì test này vẫn xanh; lớp chặn import tĩnh là luật lint (tiêu chí 27). Lint không thấy import
  // bắc cầu (vd. sau này app.setup.ts import app.module): xem mục Giới hạn của spec.
  it('15. Nest chưa dựng module nào trước khi kiểm tra biến môi trường (không có dấu vết dựng module)', () => {
    const tatCa = `${kq.stdout}\n${kq.stderr}`;
    for (const dauVet of DAU_VET_NAP_APP_MODULE) {
      expect(tatCa, `AppModule đã bị nạp trước khi kiểm tra biến môi trường (thấy "${dauVet}"): main.ts phải kiểm tra rồi mới import('./app.module.js')`).not.toContain(dauVet);
    }
  });
});
