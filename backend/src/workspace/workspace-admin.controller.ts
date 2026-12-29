import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { MembersService, type InviteResult, type MemberDto, type PendingInviteDto } from './members.service.js';
import { ScorecardsService, type ScorecardTemplateView } from './scorecards.service.js';
import { InviteMembersDto, ScorecardTemplateDto, UpdateWorkspaceDto } from './workspace.dto.js';
import { MAX_LOGO_BYTES, WorkspaceService, type WorkspaceDto } from './workspace.service.js';

/** Spec cai-dat-phong-van: cài đặt không gian phỏng vấn, chỉ ADMIN. Thu hồi vai trò dùng DELETE /admin/interviewers/:id. */
@Roles('ADMIN')
@Controller('admin')
export class WorkspaceAdminController {
  constructor(
    private readonly workspace: WorkspaceService,
    private readonly members: MembersService,
    private readonly scorecards: ScorecardsService,
  ) {}

  @Get('workspace')
  get(): Promise<WorkspaceDto> {
    return this.workspace.get();
  }

  @Patch('workspace')
  update(@CurrentUser() admin: AuthUser, @Body() dto: UpdateWorkspaceDto): Promise<WorkspaceDto> {
    return this.workspace.update(admin.id, dto);
  }

  @Put('workspace/logo')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_LOGO_BYTES, files: 1 } }))
  setLogo(@CurrentUser() admin: AuthUser, @UploadedFile() file: { buffer: Buffer } | undefined): Promise<WorkspaceDto> {
    return this.workspace.setLogo(admin.id, file?.buffer);
  }

  @Delete('workspace/logo')
  removeLogo(@CurrentUser() admin: AuthUser): Promise<WorkspaceDto> {
    return this.workspace.removeLogo(admin.id);
  }

  @Get('members')
  listMembers(): Promise<{ members: MemberDto[]; invites: PendingInviteDto[] }> {
    return this.members.list();
  }

  @Post('members/invites')
  @HttpCode(HttpStatus.OK)
  invite(@CurrentUser() admin: AuthUser, @Body() dto: InviteMembersDto): Promise<{ results: InviteResult[] }> {
    return this.members.invite(admin.id, dto.emails);
  }

  @Post('members/invites/:id/resend')
  @HttpCode(HttpStatus.OK)
  resend(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<{ sent: boolean }> {
    return this.members.resend(admin.id, id);
  }

  @Delete('members/invites/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.members.cancel(admin.id, id);
  }

  @Get('scorecard-templates')
  listTemplates(): Promise<ScorecardTemplateView[]> {
    return this.scorecards.list();
  }

  @Post('scorecard-templates')
  createTemplate(@CurrentUser() admin: AuthUser, @Body() dto: ScorecardTemplateDto): Promise<ScorecardTemplateView> {
    return this.scorecards.create(admin.id, dto);
  }

  @Put('scorecard-templates/:id')
  replaceTemplate(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ScorecardTemplateDto,
  ): Promise<ScorecardTemplateView> {
    return this.scorecards.replace(admin.id, id, dto);
  }

  @Post('scorecard-templates/:id/duplicate')
  duplicateTemplate(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<ScorecardTemplateView> {
    return this.scorecards.duplicate(admin.id, id);
  }

  @Post('scorecard-templates/:id/default')
  @HttpCode(HttpStatus.OK)
  setDefaultTemplate(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<ScorecardTemplateView> {
    return this.scorecards.setDefault(admin.id, id);
  }

  @Delete('scorecard-templates/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeTemplate(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.scorecards.remove(admin.id, id);
  }
}
