import { registerAs } from '@nestjs/config';

export const appConfig = registerAs('app', () => ({
  port: parseInt(process.env.PORT ?? '4000', 10),
  environment: (process.env.NODE_ENV ?? 'development') as 'development' | 'production' | 'test',
  apiPrefix: process.env.API_PREFIX ?? 'api',
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  /** Where uploaded exercise videos are written. Must be a mounted volume in production. */
  uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
  /**
   * The zone "today" and week boundaries are resolved in (v0.5 §5).
   *
   * Nothing reads it yet: every date in the app is still UTC, which is correct
   * for a `@db.Date` column but three hours out for a trainee logging between
   * midnight and 03:00 in Riyadh. It is wired through now so F9's check-in
   * period has one place to read, and the day-boundary change lands with the
   * feature that can test it end to end.
   */
  timezone: process.env.APP_TIMEZONE ?? 'Asia/Riyadh',
  /** Origin the invite links in v0.5 §F12 are built against. */
  webBaseUrl: (process.env.WEB_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
  /**
   * Absolute origin the API is reached at, used to build video URLs. Without
   * it a stored filename can't become a link the client app can open.
   */
  publicUrl: (process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? '4000'}`).replace(
    /\/$/,
    '',
  ),
}));

export type AppConfig = ReturnType<typeof appConfig>;
