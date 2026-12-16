import { ValidationPipe, VersioningType } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';

/**
 * Everything about how the app is served that is not a module: the route
 * prefix, versioning, CORS and request validation.
 *
 * It lives here so `main.ts` and the e2e harness configure the application the
 * same way rather than each keeping its own copy. They had drifted once
 * already — the test app had no CORS at all, so the first route on a verb the
 * API had never served passed every test and then failed in a real browser at
 * the preflight.
 */
export function configureApp(
  app: INestApplication,
  options: { apiPrefix: string; corsOrigins: string[] },
): void {
  app.setGlobalPrefix(options.apiPrefix);
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.enableCors({
    origin: options.corsOrigins,
    credentials: true,
    // Every verb the API answers on. A route using one that is missing here
    // works everywhere except a browser, which refuses at the preflight.
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      // Strip unknown properties and reject them outright, so a client cannot
      // smuggle fields like `trainerId` into a DTO.
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
}
