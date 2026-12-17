import { Module } from '@nestjs/common';
import { DemoCleanupService } from './demo-cleanup.service.js';

@Module({ providers: [DemoCleanupService] })
export class DemoModule {}
