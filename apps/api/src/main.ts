import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { buildCorsOptions, resolveCorsOrigins } from './config/cors.js';
import { resolveTrustProxy } from './config/trust-proxy.js';
import {
  initializeSentry,
  SentryExceptionFilter,
} from './monitoring/sentry.js';
import { MetricsService } from './metrics/metrics.service.js';
import { createRequestLogger } from './metrics/request-logger.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  initializeSentry(
    config.get<string>('SENTRY_DSN'),
    config.get<string>('SENTRY_ENVIRONMENT'),
    config.get<number>('SENTRY_TRACES_SAMPLE_RATE'),
  );
  app.useGlobalFilters(
    new SentryExceptionFilter(app.get(HttpAdapterHost).httpAdapter),
  );

  const port = Number(config.get<string>('PORT') ?? 3001);
  const corsOrigins = resolveCorsOrigins(config.get<string>('CORS_ORIGIN'));

  app.disable('etag');
  app.set('trust proxy', resolveTrustProxy(config.get<string>('TRUST_PROXY')));

  app.use(helmet());
  app.use(
    compression({
      threshold: 1024,
      filter: (request: Request, response: Response) => {
        if (request.headers['x-no-compression']) {
          return false;
        }
        const accept = request.headers.accept ?? '';
        if (accept.includes('text/event-stream')) {
          return false;
        }
        const contentType = String(
          response.getHeader('Content-Type') ?? '',
        ).toLowerCase();
        if (
          contentType.includes('application/x-ndjson') ||
          contentType.includes('text/event-stream') ||
          response.getHeader('X-Accel-Buffering') === 'no'
        ) {
          return false;
        }
        return compression.filter(request, response);
      },
    }),
  );
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(cookieParser());
  app.use(
    createRequestLogger(app.get(MetricsService), new Logger('RequestLogger')),
  );

  app.enableCors(buildCorsOptions(corsOrigins));
  app.enableShutdownHooks();

  await app.listen(port);
}

await bootstrap();
