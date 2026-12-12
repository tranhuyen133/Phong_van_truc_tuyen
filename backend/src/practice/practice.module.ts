import { Module } from '@nestjs/common';
import { ConsentController } from './consent.controller.js';
import { TracksController } from './tracks.controller.js';

@Module({
  controllers: [TracksController, ConsentController],
})
export class PracticeModule {}
