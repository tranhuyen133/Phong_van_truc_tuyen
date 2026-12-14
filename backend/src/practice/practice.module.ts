import { Module } from '@nestjs/common';
import { ConsentController } from './consent.controller.js';
import { PracticeController } from './practice.controller.js';
import { PracticeService } from './practice.service.js';
import { TracksController } from './tracks.controller.js';

@Module({
  controllers: [TracksController, ConsentController, PracticeController],
  providers: [PracticeService],
})
export class PracticeModule {}
