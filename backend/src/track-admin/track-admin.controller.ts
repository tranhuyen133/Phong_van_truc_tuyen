import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { CreateCriterionDto, CreateTrackDto, ReorderCriteriaDto, UpdateCriterionDto, UpdateTrackDto } from './track-admin.dto.js';
import { TrackAdminService, type AdminCriterionDto, type AdminTrackDto } from './track-admin.service.js';

/** FR-21 (spec quan-tri-cau-hinh): chỉ ADMIN. Không có xóa hẳn: chỉ tắt. */
@Roles('ADMIN')
@Controller('admin/tracks')
export class TrackAdminController {
  constructor(private readonly tracks: TrackAdminService) {}

  @Get()
  list(): Promise<AdminTrackDto[]> {
    return this.tracks.list();
  }

  @Post()
  create(@CurrentUser() admin: AuthUser, @Body() dto: CreateTrackDto): Promise<AdminTrackDto> {
    return this.tracks.createTrack(admin.id, dto);
  }

  @Patch(':id')
  update(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTrackDto): Promise<AdminTrackDto> {
    return this.tracks.updateTrack(admin.id, id, dto);
  }

  @Post(':id/criteria')
  addCriterion(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateCriterionDto,
  ): Promise<AdminCriterionDto> {
    return this.tracks.createCriterion(admin.id, id, dto);
  }

  /** Khai báo trước route `:criterionId` để "order" không bị hiểu là id. */
  @Put(':id/criteria/order')
  reorder(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReorderCriteriaDto,
  ): Promise<AdminTrackDto> {
    return this.tracks.reorder(admin.id, id, dto.ids);
  }

  @Patch(':id/criteria/:criterionId')
  updateCriterion(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('criterionId', ParseUUIDPipe) criterionId: string,
    @Body() dto: UpdateCriterionDto,
  ): Promise<AdminCriterionDto> {
    return this.tracks.updateCriterion(admin.id, id, criterionId, dto);
  }
}
