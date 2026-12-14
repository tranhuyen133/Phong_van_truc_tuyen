import { Controller, Get, INestApplication, Req } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Public, Roles } from './decorators.js';
import { RolesGuard } from './roles.guard.js';
import type { AuthUser, JwtPayload } from './role.js';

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

  @Roles('ADMIN', 'INTERVIEWER')
  @Get('staff')
  staff() {
    return 'staff';
  }
}

const SECRET = 'test-secret';

/** Người dùng trong "DB" giả: u1 tồn tại; passwordChangedAt chỉnh theo từng test. */
const users = new Map<string, { passwordChangedAt: Date | null }>();
const fakePrisma = {
  user: { findUnique: async ({ where }: { where: { id: string } }) => users.get(where.id) ?? null },
};

describe('RolesGuard', () => {
  let app: INestApplication<App>;
  let jwt: JwtService;

  const tokenFor = (role: JwtPayload['role']) =>
    jwt.sign({ sub: 'u1', email: 'a@b.vn', role } satisfies JwtPayload);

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
    users.set('u1', { passwordChangedAt: null });
  });

  afterAll(() => app.close());

  it('route @Public cho qua khi không có token', () => {
    return request(app.getHttpServer()).get('/t/public').expect(200);
  });

  it('route mặc định trả 401 khi không có token', () => {
    return request(app.getHttpServer()).get('/t/any').expect(401);
  });

  it('trả 401 khi token ký bằng khóa khác', () => {
    const forged = new JwtService({ secret: 'khoa-khac' }).sign({ sub: 'u1', email: 'a@b.vn', role: 'ADMIN' });
    return request(app.getHttpServer()).get('/t/any').set('Authorization', `Bearer ${forged}`).expect(401);
  });

  it('token hợp lệ thì gắn req.user', async () => {
    const res = await request(app.getHttpServer())
      .get('/t/any')
      .set('Authorization', `Bearer ${tokenFor('CANDIDATE')}`)
      .expect(200);
    expect(res.body).toEqual({ id: 'u1', email: 'a@b.vn', role: 'CANDIDATE' });
  });

  it('trả 403 khi vai trò không nằm trong @Roles', async () => {
    await request(app.getHttpServer())
      .get('/t/admin')
      .set('Authorization', `Bearer ${tokenFor('INTERVIEWER')}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/t/staff')
      .set('Authorization', `Bearer ${tokenFor('CANDIDATE')}`)
      .expect(403);
  });

  it('cho qua khi vai trò nằm trong @Roles', async () => {
    await request(app.getHttpServer())
      .get('/t/admin')
      .set('Authorization', `Bearer ${tokenFor('ADMIN')}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/t/staff')
      .set('Authorization', `Bearer ${tokenFor('INTERVIEWER')}`)
      .expect(200);
  });

  it('trả 401 khi tài khoản trong token không còn tồn tại (đã xóa)', () => {
    users.clear();
    return request(app.getHttpServer()).get('/t/any').set('Authorization', `Bearer ${tokenFor('CANDIDATE')}`).expect(401);
  });

  it('trả 401 khi token phát trước lần đổi mật khẩu; token phát sau thì qua', async () => {
    const old = jwt.sign({ sub: 'u1', email: 'a@b.vn', role: 'CANDIDATE', iat: Math.floor(Date.now() / 1000) - 10 });
    users.set('u1', { passwordChangedAt: new Date(Date.now() - 5000) });
    await request(app.getHttpServer()).get('/t/any').set('Authorization', `Bearer ${old}`).expect(401);
    await request(app.getHttpServer()).get('/t/any').set('Authorization', `Bearer ${tokenFor('CANDIDATE')}`).expect(200);
  });
});
