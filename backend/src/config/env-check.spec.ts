import { assertProductionEnv, checkProductionEnv, nodeEnvOf, REQUIRED_IN_PRODUCTION, requiresProductionConfig } from './env-check.js';

const ALL = ['DATABASE_URL', 'JWT_SECRET', 'AI_API_KEY', 'SMTP_HOST', 'MAIL_FROM', 'APP_URL', 'ADMIN_ALERT_EMAIL', 'RUNNER_SECRET', 'TOTP_ENC_KEY'];
const NODE_ENV_WARNING = 'NODE_ENV chưa đặt: không kiểm tra biến môi trường production';

/** Cấu hình production hợp lệ đầy đủ (giá trị giả). */
const valid = (): NodeJS.ProcessEnv => ({
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://app:mat-khau-gia@db:5432/app',
  JWT_SECRET: 'k'.repeat(32),
  AI_API_KEY: 'sk-gia',
  SMTP_HOST: 'smtp.luyen.vn',
  MAIL_FROM: 'Luyện phỏng vấn với AI <no-reply@luyen.vn>',
  APP_URL: 'https://luyen.vn',
  ADMIN_ALERT_EMAIL: 'admin@luyen.vn',
  RUNNER_SECRET: 'r'.repeat(16),
  TOTP_ENC_KEY: Buffer.alloc(32, 7).toString('base64'),
});

/** Thông báo lỗi của assertProductionEnv (ném đúng một Error). */
function errorOf(env: NodeJS.ProcessEnv): string {
  try {
    assertProductionEnv(env);
  } catch (e) {
    return (e as Error).message;
  }
  throw new Error('assertProductionEnv không ném lỗi');
}

describe('danh sách biến bắt buộc', () => {
  it('đúng 9 biến (thêm RUNNER_SECRET của vòng code, TOTP_ENC_KEY của 2FA), theo thứ tự cố định', () => {
    expect(REQUIRED_IN_PRODUCTION).toEqual(ALL);
  });
});

describe('TOTP_ENC_KEY (spec xac-thuc-2-lop)', () => {
  it('không phải base64 của đúng 32 byte → sai, không in giá trị', () => {
    const ngan = Buffer.from('linh-gac-16-byte').toString('base64');
    const msg = errorOf({ ...valid(), TOTP_ENC_KEY: ngan });
    expect(msg).toContain('TOTP_ENC_KEY (không phải base64 của 32 byte)');
    expect(msg).not.toContain(ngan);
    expect(checkProductionEnv({ ...valid(), TOTP_ENC_KEY: 'linh-gac khong phai base64' }).invalid).toEqual([
      'TOTP_ENC_KEY (không phải base64 của 32 byte)',
    ]);
  });
});

describe('RUNNER_SECRET (spec vong-code)', () => {
  it('ngắn hơn 16 ký tự → sai, không in giá trị; 16 ký tự → hợp lệ', () => {
    const msg = errorOf({ ...valid(), RUNNER_SECRET: 'khoa-ngan-15-kt' });
    expect(msg).toContain('RUNNER_SECRET (ngắn hơn 16 ký tự)');
    expect(msg).not.toContain('khoa-ngan-15-kt');
    expect(checkProductionEnv({ ...valid(), RUNNER_SECRET: 'x'.repeat(16) }).invalid).toEqual([]);
  });
});

describe('thiếu biến (tiêu chí 1–7)', () => {
  it('1. production, đủ biến hợp lệ → không lỗi, ba mảng rỗng', () => {
    expect(checkProductionEnv(valid())).toEqual({ missing: [], invalid: [], warnings: [] });
    expect(assertProductionEnv(valid())).toEqual([]);
  });

  it('2. thiếu AI_API_KEY, MAIL_FROM, APP_URL → một lỗi nêu đủ ba tên theo thứ tự, không nêu biến đã có', () => {
    const env = valid();
    delete env.AI_API_KEY;
    delete env.MAIL_FROM;
    delete env.APP_URL;
    const msg = errorOf(env);
    expect(msg).toContain('Cấu hình production chưa đúng.');
    expect(msg).toContain('Thiếu: AI_API_KEY, MAIL_FROM, APP_URL.');
    for (const name of ['DATABASE_URL', 'JWT_SECRET', 'SMTP_HOST', 'ADMIN_ALERT_EMAIL']) expect(msg).not.toContain(name);
    expect(msg).not.toContain('Sai:');
    expect(msg).toContain('Sửa rồi khởi động lại (xem .env.example).');
  });

  it('3. env chỉ có NODE_ENV=production → đủ 9 tên', () => {
    expect(checkProductionEnv({ NODE_ENV: 'production' }).missing).toEqual(ALL);
    expect(errorOf({ NODE_ENV: 'production' })).toContain(`Thiếu: ${ALL.join(', ')}.`);
  });

  it('4. biến chỉ có khoảng trắng tính là thiếu', () => {
    expect(checkProductionEnv({ ...valid(), SMTP_HOST: '   ' }).missing).toEqual(['SMTP_HOST']);
  });

  it('5. development, test, không có NODE_ENV: thiếu hết vẫn không lỗi', () => {
    for (const env of [{ NODE_ENV: 'development' }, { NODE_ENV: 'test' }, {}]) {
      const r = checkProductionEnv(env);
      expect(r.missing).toEqual([]);
      expect(r.invalid).toEqual([]);
      expect(() => assertProductionEnv(env)).not.toThrow();
    }
  });

  it('6. thông báo không in giá trị của biến nào (giá trị lính gác, không trùng chữ cố định trong thông báo)', () => {
    // Lính gác: chuỗi không thể xuất hiện trong thông báo cố định; thấy nó trong thông báo = đã in giá trị.
    const sentinels = {
      DATABASE_URL: 'postgresql://app:mat-khau-linh-gac-db@db:5432/app',
      JWT_SECRET: 'bi-mat-linh-gac-0123456789-abcdef-xyz', // ≥ 32 ký tự: hợp lệ
      AI_API_KEY: 'khoa-linh-gac-ai-123',
      MAIL_FROM: 'Nguoi gui <linh-gac-mail@luyen.vn>',
      APP_URL: 'https://linh-gac-url.luyen.vn',
      ADMIN_ALERT_EMAIL: 'linh-gac-admin@luyen.vn',
      RUNNER_SECRET: 'khoa-runner-linh-gac-123',
      TOTP_ENC_KEY: Buffer.from('linh gac khoa totp 32 byte dai!!').toString('base64'), // 32 byte: hợp lệ
    };
    const env: NodeJS.ProcessEnv = { NODE_ENV: 'production', ...sentinels }; // thiếu SMTP_HOST → có lỗi
    const msg = errorOf(env);
    expect(msg).toContain('Thiếu: SMTP_HOST.');
    for (const value of Object.values(sentinels)) expect(msg).not.toContain(value);
    expect(msg).not.toContain('linh-gac');

    const sai = errorOf({ ...valid(), JWT_SECRET: 'bi-mat-linh-gac-ngan' }); // sai vì ngắn: vẫn không in giá trị
    expect(sai).toContain('Sai: JWT_SECRET (ngắn hơn 32 ký tự).');
    expect(sai).not.toContain('linh-gac');
  });

  describe('7. không đọc process.env', () => {
    afterEach(() => vi.unstubAllEnvs());

    it('process.env production thiếu hết, env truyền vào đủ → không lỗi', () => {
      vi.stubEnv('NODE_ENV', 'production');
      for (const name of ALL) vi.stubEnv(name, '');
      expect(() => assertProductionEnv(valid())).not.toThrow();
    });

    it('process.env production thiếu hết, env truyền vào là development → không lỗi', () => {
      vi.stubEnv('NODE_ENV', 'production');
      expect(() => assertProductionEnv({ NODE_ENV: 'development' })).not.toThrow();
    });

    it('process.env development, env truyền vào production thiếu → vẫn lỗi', () => {
      vi.stubEnv('NODE_ENV', 'development');
      expect(() => assertProductionEnv({ NODE_ENV: 'production' })).toThrow(/Thiếu:/);
    });
  });
});

describe('kiểm tra giá trị và cảnh báo (tiêu chí 18–24)', () => {
  it('18. JWT_SECRET là chuỗi mẫu → lỗi nêu lý do, không chứa chuỗi mẫu', () => {
    const msg = errorOf({ ...valid(), JWT_SECRET: 'doi-chuoi-nay' });
    expect(msg).toContain('Sai: JWT_SECRET (đang dùng chuỗi mẫu).');
    expect(msg).not.toContain('doi-chuoi-nay');
    expect(msg).not.toContain('ngắn hơn');
  });

  it('19. JWT_SECRET 31 ký tự → lỗi ngắn; 32 ký tự → không lỗi', () => {
    expect(checkProductionEnv({ ...valid(), JWT_SECRET: 'k'.repeat(31) }).invalid).toEqual(['JWT_SECRET (ngắn hơn 32 ký tự)']);
    expect(checkProductionEnv({ ...valid(), JWT_SECRET: ` ${'k'.repeat(31)} ` }).invalid).toEqual(['JWT_SECRET (ngắn hơn 32 ký tự)']);
    expect(checkProductionEnv({ ...valid(), JWT_SECRET: 'k'.repeat(32) }).invalid).toEqual([]);
  });

  it('20. APP_URL trỏ về localhost / LOCALHOST / 127.0.0.1 → lỗi', () => {
    for (const url of ['http://localhost:3000', 'https://LOCALHOST', 'http://127.0.0.1:4000']) {
      const r = checkProductionEnv({ ...valid(), APP_URL: url });
      expect(r.invalid).toEqual(['APP_URL (trỏ về localhost)']);
      expect(r.warnings).toEqual([]);
    }
  });

  it('21. APP_URL http → chỉ cảnh báo; https → không cảnh báo', () => {
    const http = checkProductionEnv({ ...valid(), APP_URL: 'http://demo.luyen.vn' });
    expect(http.invalid).toEqual([]);
    expect(http.warnings).toEqual(['APP_URL không dùng https']);
    expect(assertProductionEnv({ ...valid(), APP_URL: 'http://demo.luyen.vn' })).toEqual(['APP_URL không dùng https']);
    expect(checkProductionEnv({ ...valid(), APP_URL: 'https://demo.luyen.vn' }).warnings).toEqual([]);
  });

  it('20b. APP_URL: chặn theo hostname (localhost, *.localhost, 127.0.0.1, ::1, 0.0.0.0), không theo chuỗi con', () => {
    for (const url of ['http://localhost:3000', 'http://127.0.0.1', 'http://[::1]', 'http://[::1]:4000/xac-minh', 'https://app.localhost', 'http://0.0.0.0:4000']) {
      expect(checkProductionEnv({ ...valid(), APP_URL: url }).invalid).toEqual(['APP_URL (trỏ về localhost)']);
    }
    for (const url of ['https://notlocalhost.vn', 'https://app-127-0-0-1.example.com', 'https://localhost.luyen.vn', 'https://luyen.vn/localhost']) {
      const r = checkProductionEnv({ ...valid(), APP_URL: url });
      expect(r.invalid).toEqual([]);
      expect(r.warnings).toEqual([]);
    }
  });

  it('20c. APP_URL không phân tích được thành URL → lỗi "không phải URL hợp lệ", không in giá trị', () => {
    const r = checkProductionEnv({ ...valid(), APP_URL: 'abc' });
    expect(r.invalid).toEqual(['APP_URL (không phải URL hợp lệ)']);
    expect(r.warnings).toEqual([]);
    const msg = errorOf({ ...valid(), APP_URL: 'khong-phai-url-linh-gac-456' });
    expect(msg).toContain('Sai: APP_URL (không phải URL hợp lệ).');
    expect(msg).not.toContain('linh-gac');
  });

  it('20d. APP_URL không phải http/https hoặc không có hostname → "không phải URL hợp lệ" (localhost:3000 bị hiểu thành scheme "localhost:")', () => {
    for (const url of ['localhost:3000', 'luyen.vn:443', 'mailto:a@luyen.vn', 'javascript:alert(1)', 'ftp://luyen.vn', 'file:///etc/passwd']) {
      const r = checkProductionEnv({ ...valid(), APP_URL: url });
      expect(r.invalid, url).toEqual(['APP_URL (không phải URL hợp lệ)']);
      expect(r.warnings, url).toEqual([]);
    }
  });

  it('20e. APP_URL: thêm dạng localhost (dấu chấm cuối, [::], IPv6 ánh xạ 127.x, cả dải 127.0.0.0/8); tên miền bắt đầu bằng "127." không bị chặn', () => {
    for (const url of ['http://LOCALHOST.', 'http://app.localhost.:3000', 'http://[::]', 'http://[::ffff:127.0.0.1]', 'http://127.0.0.2', 'http://127.255.255.254:4000']) {
      expect(checkProductionEnv({ ...valid(), APP_URL: url }).invalid, url).toEqual(['APP_URL (trỏ về localhost)']);
    }
    for (const url of ['https://127.luyen.vn', 'https://localhost-demo.luyen.vn']) {
      expect(checkProductionEnv({ ...valid(), APP_URL: url }).invalid, url).toEqual([]);
    }
  });

  it('22c. MAIL_FROM domain localhost có dấu chấm cuối → lỗi', () => {
    for (const from of ['no-reply@localhost.', 'Luyện <no-reply@LOCALHOST.>']) {
      expect(checkProductionEnv({ ...valid(), MAIL_FROM: from }).invalid, from).toEqual(['MAIL_FROM (địa chỉ @localhost)']);
    }
  });

  it('22b. MAIL_FROM: chỉ xét domain của địa chỉ (bỏ tên hiển thị); domain localhost mới bị chặn', () => {
    for (const from of ['no-reply@localhost', 'Luyện <no-reply@Localhost>', '"Hỗ trợ" <ho-tro@localhost>']) {
      expect(checkProductionEnv({ ...valid(), MAIL_FROM: from }).invalid).toEqual(['MAIL_FROM (địa chỉ @localhost)']);
    }
    for (const from of ['no-reply@localhost.luyen.vn', 'Nhóm @localhost <no-reply@luyen.vn>', 'no-reply@luyen.vn']) {
      expect(checkProductionEnv({ ...valid(), MAIL_FROM: from }).invalid).toEqual([]);
    }
  });

  it('22. MAIL_FROM có @localhost (kể cả chữ hoa) → lỗi', () => {
    for (const from of ['Luyện <no-reply@localhost>', 'no-reply@LOCALHOST']) {
      expect(checkProductionEnv({ ...valid(), MAIL_FROM: from }).invalid).toEqual(['MAIL_FROM (địa chỉ @localhost)']);
    }
  });

  it('23. vừa thiếu vừa sai → một lỗi có cả hai phần', () => {
    const env: NodeJS.ProcessEnv = { ...valid(), JWT_SECRET: 'doi-chuoi-nay' };
    delete env.AI_API_KEY;
    expect(errorOf(env)).toBe(
      'Cấu hình production chưa đúng. Thiếu: AI_API_KEY. Sai: JWT_SECRET (đang dùng chuỗi mẫu). Sửa rồi khởi động lại (xem .env.example).',
    );
  });

  it('24. NODE_ENV chưa đặt hoặc rỗng → đúng một cảnh báo; development/test → không cảnh báo', () => {
    expect(checkProductionEnv({}).warnings).toEqual([NODE_ENV_WARNING]);
    expect(checkProductionEnv({ NODE_ENV: '  ' }).warnings).toEqual([NODE_ENV_WARNING]);
    expect(assertProductionEnv({})).toEqual([NODE_ENV_WARNING]);
    expect(checkProductionEnv({ NODE_ENV: 'development' }).warnings).toEqual([]);
    expect(checkProductionEnv({ NODE_ENV: 'test' }).warnings).toEqual([]);
  });

  // Review PR A, Nhẹ 6: máy chạy không đặt NODE_ENV vẫn phải thấy cảnh báo về model / AI_MODEL cũ / trần chi phí.
  it('24b. NODE_ENV chưa đặt: cảnh báo NODE_ENV cùng các cảnh báo cấu hình AI (model không có giá, AI_MODEL cũ, trần sai)', () => {
    const r = checkProductionEnv({
      AI_MODEL_TURN: 'model-khong-co-gia',
      AI_MODEL: 'claude-sonnet-5-5',
      AI_MONTHLY_BUDGET_USD: 'abc',
    });
    expect(r.missing).toEqual([]);
    expect(r.invalid).toEqual([]);
    expect(r.warnings[0]).toBe(NODE_ENV_WARNING);
    expect(r.warnings).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/AI_MODEL_TURN/),
        expect.stringMatching(/AI_MONTHLY_BUDGET_USD/),
        expect.stringMatching(/^AI_MODEL không còn được đọc/),
      ]),
    );
    expect(r.warnings).toHaveLength(4);
    // Không in giá trị bí mật hay giá trị biến.
    expect(r.warnings.join('\n')).not.toMatch(/model-khong-co-gia|abc/);
    expect(assertProductionEnv({ AI_MODEL: 'x' })).toEqual([NODE_ENV_WARNING, expect.stringMatching(/^AI_MODEL không còn được đọc/)]);
  });

  it('24c. NODE_ENV chưa đặt, chỉ model lượt hỏi không có giá → cảnh báo NODE_ENV và cảnh báo model, không gì khác', () => {
    expect(checkProductionEnv({ AI_MODEL_TURN: 'model-khong-co-gia' })).toEqual({
      missing: [],
      invalid: [],
      warnings: [NODE_ENV_WARNING, 'AI_MODEL_TURN (model không có trong bảng giá)'],
    });
    expect(checkProductionEnv({ AI_MODEL_FEEDBACK: 'model-khong-co-gia' }).warnings).toEqual([
      NODE_ENV_WARNING,
      'AI_MODEL_FEEDBACK (model không có trong bảng giá)',
    ]);
  });

  it('24d. NODE_ENV chưa đặt, trần tháng không hợp lệ hoặc bằng 0 → cảnh báo NODE_ENV và cảnh báo trần', () => {
    for (const budget of ['abc', '0', '-5']) {
      expect(checkProductionEnv({ AI_MONTHLY_BUDGET_USD: budget }).warnings).toEqual([
        NODE_ENV_WARNING,
        'AI_MONTHLY_BUDGET_USD (không phải số dương)',
      ]);
    }
  });

  it('26. NODE_ENV khác development/test/production (Production, prod, staging) → lỗi đúng chuỗi cố định, không kiểm biến khác', () => {
    for (const nodeEnv of ['Production', 'prod', 'staging', 'PRODUCTION ']) {
      const r = checkProductionEnv({ NODE_ENV: nodeEnv });
      expect(r).toEqual({
        missing: [],
        invalid: ['NODE_ENV (giá trị không hợp lệ, phải là development/test/production)'],
        warnings: [],
      });
      const msg = errorOf({ NODE_ENV: nodeEnv });
      expect(msg).toBe(
        'Cấu hình production chưa đúng. Sai: NODE_ENV (giá trị không hợp lệ, phải là development/test/production). Sửa rồi khởi động lại (xem .env.example).',
      );
    }
  });

  it('26c. không in giá trị NODE_ENV không hợp lệ', () => {
    // Test 26 cũ dùng not.toContain('prod') và sai logic: thông báo cố định vốn có chữ "production". Dùng giá trị lính gác.
    const msg = errorOf({ NODE_ENV: 'gia-tri-la-xyz-123' });
    expect(msg).toBe(
      'Cấu hình production chưa đúng. Sai: NODE_ENV (giá trị không hợp lệ, phải là development/test/production). Sửa rồi khởi động lại (xem .env.example).',
    );
    expect(msg).not.toContain('gia-tri-la-xyz-123');
  });

  it('26b. NODE_ENV chỉ có khoảng trắng = chưa đặt → chỉ cảnh báo, không lỗi; production có khoảng trắng hai đầu vẫn là production', () => {
    for (const nodeEnv of ['', '   ', '\t']) {
      expect(() => assertProductionEnv({ NODE_ENV: nodeEnv })).not.toThrow();
      expect(assertProductionEnv({ NODE_ENV: nodeEnv })).toEqual([NODE_ENV_WARNING]);
    }
    expect(checkProductionEnv({ ...valid(), NODE_ENV: ' production ' })).toEqual({ missing: [], invalid: [], warnings: [] });
    expect(checkProductionEnv({ NODE_ENV: ' production ' }).missing).toEqual(ALL);
  });

  it('28. nodeEnvOf: một cách hiểu NODE_ENV cho mọi nơi (trim; chưa đặt; sai chính tả là "invalid")', () => {
    expect(nodeEnvOf({})).toBe('unset');
    expect(nodeEnvOf({ NODE_ENV: '  ' })).toBe('unset');
    expect(nodeEnvOf({ NODE_ENV: ' production ' })).toBe('production');
    expect(nodeEnvOf({ NODE_ENV: 'development' })).toBe('development');
    expect(nodeEnvOf({ NODE_ENV: 'test' })).toBe('test');
    for (const v of ['Production', 'prod', 'staging']) expect(nodeEnvOf({ NODE_ENV: v }), v).toBe('invalid');
  });

  it('28b. requiresProductionConfig: production và giá trị không hợp lệ đều bắt buộc đủ biến (đóng an toàn); dev/test/chưa đặt thì không', () => {
    for (const v of ['production', ' production ', 'Production', 'prod']) expect(requiresProductionConfig({ NODE_ENV: v }), v).toBe(true);
    for (const v of [undefined, '', 'development', 'test']) expect(requiresProductionConfig({ NODE_ENV: v }), String(v)).toBe(false);
  });

  describe('FR-07 T1: model AI phải có trong bảng giá (không thì chi phí ghi 0, trần tháng mất tác dụng)', () => {
    const MODEL_TURN_LA = 'AI_MODEL_TURN (model không có trong bảng giá)';
    const MODEL_FEEDBACK_LA = 'AI_MODEL_FEEDBACK (model không có trong bảng giá)';

    it('production: không đặt hai biến (dùng mặc định) hoặc đặt model có giá → không lỗi', () => {
      expect(checkProductionEnv(valid())).toEqual({ missing: [], invalid: [], warnings: [] });
      expect(
        checkProductionEnv({ ...valid(), AI_MODEL_TURN: 'claude-sonnet-5-5', AI_MODEL_FEEDBACK: 'claude-opus-5-5' }),
      ).toEqual({ missing: [], invalid: [], warnings: [] });
    });

    it('production: model không có trong bảng giá → lỗi nêu tên biến, không in tên model', () => {
      const env = { ...valid(), AI_MODEL_TURN: 'model-la-xyz', AI_MODEL_FEEDBACK: 'model-la-abc' };
      expect(checkProductionEnv(env).invalid).toEqual([MODEL_TURN_LA, MODEL_FEEDBACK_LA]);
      const msg = errorOf(env);
      expect(msg).toContain(MODEL_TURN_LA);
      expect(msg).not.toContain('model-la-xyz');
      expect(msg).not.toContain('model-la-abc');
    });

    it('production: model "fake" (AI giả) không được dùng làm model thật', () => {
      expect(checkProductionEnv({ ...valid(), AI_MODEL_TURN: 'fake' }).invalid).toEqual([MODEL_TURN_LA]);
    });

    it('development/test: model không có trong bảng giá chỉ cảnh báo', () => {
      for (const nodeEnv of ['development', 'test']) {
        expect(checkProductionEnv({ NODE_ENV: nodeEnv, AI_MODEL_FEEDBACK: 'model-la' })).toEqual({
          missing: [],
          invalid: [],
          warnings: [MODEL_FEEDBACK_LA],
        });
      }
    });

    it('còn đặt AI_MODEL cũ → cảnh báo (không còn được đọc), ở mọi môi trường hợp lệ; không chặn khởi động', () => {
      const CU = 'AI_MODEL không còn được đọc: dùng AI_MODEL_TURN và AI_MODEL_FEEDBACK';
      expect(checkProductionEnv({ ...valid(), AI_MODEL: 'claude-sonnet-5-5' })).toEqual({ missing: [], invalid: [], warnings: [CU] });
      expect(checkProductionEnv({ NODE_ENV: 'development', AI_MODEL: 'claude-sonnet-5-5' }).warnings).toEqual([CU]);
      expect(checkProductionEnv({ NODE_ENV: 'development', AI_MODEL: '  ' }).warnings).toEqual([]);
    });
  });

  describe('Review PR A (Vừa 1): AI_MONTHLY_BUDGET_USD phải là số dương', () => {
    const TRAN_LA = 'AI_MONTHLY_BUDGET_USD (không phải số dương)';

    it('production: không đặt, rỗng, hoặc số dương → không lỗi', () => {
      for (const v of [undefined, '', '  ', '20', ' 7.5 ']) {
        expect(checkProductionEnv({ ...valid(), AI_MONTHLY_BUDGET_USD: v }), String(v)).toEqual({
          missing: [],
          invalid: [],
          warnings: [],
        });
      }
    });

    it('production: chữ, 0, số âm → lỗi khởi động nêu tên biến, không in giá trị', () => {
      for (const v of ['20usd', '0', '-5', 'abc']) {
        expect(checkProductionEnv({ ...valid(), AI_MONTHLY_BUDGET_USD: v }).invalid, v).toEqual([TRAN_LA]);
      }
      const msg = errorOf({ ...valid(), AI_MONTHLY_BUDGET_USD: 'gia-tri-la-987' });
      expect(msg).toContain(TRAN_LA);
      expect(msg).not.toContain('gia-tri-la-987');
    });

    it('development/test: chỉ cảnh báo', () => {
      expect(checkProductionEnv({ NODE_ENV: 'development', AI_MONTHLY_BUDGET_USD: '20usd' })).toEqual({
        missing: [],
        invalid: [],
        warnings: [TRAN_LA],
      });
    });
  });

  it('sai giá trị ở dev không bị kiểm (chỉ production)', () => {
    expect(checkProductionEnv({ NODE_ENV: 'development', JWT_SECRET: 'doi-chuoi-nay', APP_URL: 'http://localhost:3000' })).toEqual({
      missing: [],
      invalid: [],
      warnings: [],
    });
  });
});

describe('AI_ENABLED (R3, specs/chuan-bi-ra-mat)', () => {
  const sai = 'AI_ENABLED (chỉ nhận true hoặc false)';
  it('production: true / false / không đặt → không lỗi; giá trị khác → lỗi đúng chuỗi, không in giá trị', () => {
    for (const v of [undefined, 'true', 'false']) {
      expect(checkProductionEnv({ ...valid(), AI_ENABLED: v }).invalid).toEqual([]);
    }
    const r = checkProductionEnv({ ...valid(), AI_ENABLED: 'tat-di' });
    expect(r.invalid).toEqual([sai]);
    expect(JSON.stringify(r)).not.toContain('tat-di');
  });

  it('development / test: giá trị sai chỉ cảnh báo', () => {
    for (const NODE_ENV of ['development', 'test']) {
      const r = checkProductionEnv({ NODE_ENV, AI_ENABLED: 'False' });
      expect(r.invalid).toEqual([]);
      expect(r.warnings).toContain(sai);
    }
  });
});
