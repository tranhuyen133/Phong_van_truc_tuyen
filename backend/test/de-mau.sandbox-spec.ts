import { readFileSync } from 'node:fs';
import path from 'node:path';
import { sameOutput } from '../src/code-round/output-compare.js';
import { dockerExecutor } from '../src/runner/docker-executor.js';
import type { SandboxLanguage } from '../src/runner/sandbox-args.js';

/**
 * 12 đề mẫu (prisma/de-mau.json): lời giải mẫu bằng Python và JavaScript qua mọi test trong sandbox thật,
 * kể cả test lớn (kiểm luôn giới hạn thời gian 5 giây đủ cho lời giải đúng độ phức tạp).
 */
interface DeMau {
  slug: string;
  reference: Record<SandboxLanguage, string>;
  tests: { input: string; expectedOutput: string }[];
}
const de = JSON.parse(readFileSync(path.join(import.meta.dirname, '../prisma/de-mau.json'), 'utf8')) as DeMau[];

describe('lời giải mẫu của 12 đề chạy đúng trong sandbox', () => {
  for (const d of de) {
    for (const language of ['python', 'javascript'] as const) {
      it(`${d.slug} (${language})`, async () => {
        for (const [i, t] of d.tests.entries()) {
          const r = await dockerExecutor(language, d.reference[language], t.input);
          expect(r.status, `test ${i}: ${r.stderr}`).toBe('OK');
          expect(sameOutput(r.stdout, t.expectedOutput), `test ${i} sai output`).toBe(true);
        }
      }, 120_000);
    }
  }
});
