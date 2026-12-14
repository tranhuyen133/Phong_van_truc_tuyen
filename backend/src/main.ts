import { NestFactory } from '@nestjs/core';
import { assertProductionEnv } from './config/env-check.js';

// R1: kiểm tra biến môi trường TRƯỚC khi nạp AppModule. Import tĩnh chạy hết code cấp module (decorator @Module,
// ObserveModule.forRoot đọc process.env) trước dòng lệnh đầu tiên, nên AppModule chỉ được nạp bằng import() sau khi kiểm tra đạt.
try {
  for (const warning of assertProductionEnv(process.env)) console.warn(warning);
} catch (err) {
  // Một dòng, không stack trace, chỉ tên biến và lý do (không có giá trị).
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}

const { AppModule, ObserveInstrument } = await import('./app.module.js');
const { configureApp } = await import('./app.setup.js');

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  configureApp(app);
  await app.listen(process.env.PORT ?? 4000);
}
await bootstrap();
