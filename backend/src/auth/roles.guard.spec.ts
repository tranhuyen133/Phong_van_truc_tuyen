import { Controller, Get, INestApplication, Req } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Public, Roles } from './decorators.js';
import { RolesGuard } from './roles.guard.js';
import type { AuthUser, Role } from './role.js';

@Controller('t')
class TestController {
  @Public()
  @Get('public')
  open() {
    return 'open';
  }

  @Get('any')
  any(@Req() req: { user: AuthUser }) {
    return req.user;
  }

  @Roles('ADMIN')
  @Get('admin')
  admin() {
    return 'admin';
  }

  @Roles('JOB_SEEKER')
  @Get('seeker')
  seeker() {
    return 'seeker';
  }
}

const SECRET = 'test-secret';

/** "DB" giả: vai trò và mốc đổi mật khẩu của từng người; chỉnh theo từng test. Cách C: guard đọc vai trò ở đây, không từ token. */
const users = new Map<string, { passwordChangedAt: Date | null; role: Role }>();
const fakePrisma = {
  user: { findUnique: async ({ where }: { where: { id: string } }) => users.get(where.id) ?? null },
};

describe('RolesGuard (vai trò đọc từ DB)', () => {
  let app: INestApplication<App>;
  let jwt: JwtService;

  /** Token định dạng mới: chỉ { sub, email }. */
  const tokenFor = (sub = 'u1') => jwt.sign({ sub, email: 'a@b.vn' });
  /** Token định dạng cũ (trước dọn dẹp) còn mang trường role. */
  const oldToken = (role: string, sub = 'u1') => jwt.sign({ sub, email: 'a@b.vn', role });
  const get = (path: string, token: string) =>
    request(app.getHttpServer()).get(path).set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: SECRET })],
      controllers: [TestController],
      providers: [{ provide: APP_GUARD, useClass: RolesGuard }, { provide: PrismaService, useValue: fakePrisma }],
    }).compile();
    app = mod.createNestApplication();
    await app.init();
    jwt = mod.get(JwtService);
  });

  beforeEach(() => {
    users.clear();
    users.set('u1', { passwordChangedAt: null, role: 'JOB_SEEKER' });
  });

  afterAll(() => app.close());

  it('route @Public cho qua khi không có token', () => {
    return request(app.getHttpServer()).get('/t/public').expect(200);
  });

  it('11. route mặc định trả 401 khi không có token', () => {
    return request(app.getHttpServer()).get('/t/any').expect(401);
  });

  it('11. trả 401 khi token ký bằng khóa khác', () => {
    const forged = new JwtService({ secret: 'khoa-khac' }).sign({ sub: 'u1', email: 'a@b.vn' });
    return get('/t/any', forged).expect(401);
  });

  it('token hợp lệ thì gắn req.user, vai trò lấy từ DB', async () => {
    const res = await get('/t/any', tokenFor()).expect(200);
    expect(res.body).toEqual({ id: 'u1', email: 'a@b.vn', role: 'JOB_SEEKER' });
  });

  it('6. token cũ mang role CANDIDATE của người JOB_SEEKER vẫn dùng được (không bị đăng xuất), vai trò là JOB_SEEKER', async () => {
    const res = await get('/t/any', oldToken('CANDIDATE')).expect(200);
    expect(res.body.role).toBe('JOB_SEEKER');
    await get('/t/seeker', oldToken('CANDIDATE')).expect(200);
    await get('/t/seeker', oldToken('INTERVIEWER')).expect(200);
  });

  it('7. token khai ADMIN của người mà DB ghi JOB_SEEKER → 403 ở route @Roles(ADMIN)', () => {
    return get('/t/admin', oldToken('ADMIN')).expect(403);
  });

  it('8. DB ghi ADMIN, token không có role → @Roles(ADMIN) 200, @Roles(JOB_SEEKER) 403', async () => {
    users.set('u1', { passwordChangedAt: null, role: 'ADMIN' });
    await get('/t/admin', tokenFor()).expect(200);
    await get('/t/seeker', tokenFor()).expect(403);
  });

  it('9. đổi vai trò trong DB từ ADMIN sang JOB_SEEKER → request kế tiếp với cùng token bị 403 ngay', async () => {
    users.set('u1', { passwordChangedAt: null, role: 'ADMIN' });
    const token = tokenFor();
    await get('/t/admin', token).expect(200);
    users.set('u1', { passwordChangedAt: null, role: 'JOB_SEEKER' });
    await get('/t/admin', token).expect(403);
  });

  it('11. trả 401 khi tài khoản trong token không còn tồn tại (đã xóa)', () => {
    users.clear();
    return get('/t/any', tokenFor()).expect(401);
  });

  it('11. trả 401 khi token phát trước lần đổi mật khẩu; token phát sau thì qua', async () => {
    const old = jwt.sign({ sub: 'u1', email: 'a@b.vn', iat: Math.floor(Date.now() / 1000) - 10 });
    users.set('u1', { passwordChangedAt: new Date(Date.now() - 5000), role: 'JOB_SEEKER' });
    await get('/t/any', old).expect(401);
    await get('/t/any', tokenFor()).expect(200);
  });
});
