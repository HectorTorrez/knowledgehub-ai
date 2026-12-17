import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RateLimitModule } from '../rate-limit/rate-limit.module.js';
import { ApiKeyGuard } from './api-key.guard.js';
import { ApiKeysController } from './api-keys.controller.js';
import { ApiKeysService } from './api-keys.service.js';
import { UserApiKeysController } from './user-api-keys.controller.js';
import { UserApiKeysService } from './user-api-keys.service.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    OrganizationsModule,
    ActivityModule,
    RateLimitModule,
  ],
  controllers: [ApiKeysController, UserApiKeysController],
  providers: [ApiKeysService, UserApiKeysService, ApiKeyGuard],
  exports: [ApiKeysService, UserApiKeysService, ApiKeyGuard],
})
export class ApiKeysModule {}
