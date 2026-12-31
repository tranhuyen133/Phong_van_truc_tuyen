import { Body, Controller, Get, Header, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../auth/decorators.js';
import { RespondInviteDto } from './interviews.dto.js';
import { InterviewsService } from './interviews.service.js';

/** Trang lời mời của ứng viên: không có tài khoản, token trong link là chìa khóa duy nhất. Giới hạn tần suất theo IP. */
@Public()
@UseGuards(ThrottlerGuard)
@Controller('invites')
export class InvitesController {
  constructor(private readonly interviews: InterviewsService) {}

  @Get(':token')
  @Header('Cache-Control', 'no-store')
  info(@Param('token') token: string) {
    return this.interviews.inviteInfo(token);
  }

  @Post(':token/respond')
  @HttpCode(HttpStatus.OK)
  respond(@Param('token') token: string, @Body() dto: RespondInviteDto) {
    return this.interviews.respond(token, dto.answer);
  }

  @Get(':token/calendar')
  @Header('Content-Type', 'text/calendar; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="lich-phong-van.ics"')
  @Header('Cache-Control', 'no-store')
  calendar(@Param('token') token: string): Promise<string> {
    return this.interviews.calendar(token);
  }
}
