import { Module } from '@nestjs/common';
import { TrackAdminController } from './track-admin.controller.js';
import { TrackAdminService } from './track-admin.service.js';

/** FR-21: quản trị vị trí luyện tập và tiêu chí chấm. */
@Module({ controllers: [TrackAdminController], providers: [TrackAdminService] })
export class TrackAdminModule {}
