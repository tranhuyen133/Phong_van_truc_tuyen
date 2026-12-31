import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { CodeDto } from '../practice/practice.dto.js';
import { CodeRoundService, type CodeProblem, type RunOutcome } from './code-round.service.js';

/** Vòng code (spec vong-code): đề, chạy thử, nộp bài. Chỉ buổi của chính mình (buổi người khác → 404). */
@Roles('JOB_SEEKER')
@Controller('practice-sessions/:id')
export class CodeRoundController {
  constructor(private readonly codeRound: CodeRoundService) {}

  @Get('problem')
  problem(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<CodeProblem> {
    return this.codeRound.problem(user.id, id);
  }

  @Post('runs')
  @HttpCode(HttpStatus.OK)
  run(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CodeDto): Promise<RunOutcome> {
    return this.codeRound.run(user.id, id, dto.code);
  }

  @Post('submit')
  @HttpCode(HttpStatus.OK)
  submit(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CodeDto): Promise<RunOutcome> {
    return this.codeRound.submit(user.id, id, dto.code);
  }
}
