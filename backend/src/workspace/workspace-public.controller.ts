import { Controller, Get, Header, HttpCode, HttpStatus, Param, Post, StreamableFile, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CurrentUser, Public } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { MembersService, type InviteInfo } from './members.service.js';
import { WorkspaceService } from './workspace.service.js';

/** Phần không cần vai trò quản trị: logo và trang nhận lời mời. */
@Controller()
export class WorkspacePublicController {
  constructor(
    private readonly workspace: WorkspaceService,
    private readonly members: MembersService,
  ) {}

  @Public()
  @Get('workspace/logo')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'public, max-age=300')
  async logo(): Promise<StreamableFile> {
    return new StreamableFile(await this.workspace.logo(), { type: 'image/png' });
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Get('member-invites/:token')
  info(@Param('token') token: string): Promise<InviteInfo> {
    return this.members.info(token);
  }

  /** Mọi người đã đăng nhập; service kiểm đúng email được mời. */
  @UseGuards(ThrottlerGuard)
  @Post('member-invites/:token/accept')
  @HttpCode(HttpStatus.OK)
  async accept(@CurrentUser() user: AuthUser, @Param('token') token: string): Promise<{ ok: true }> {
    await this.members.accept(user.id, token);
    return { ok: true };
  }
}
