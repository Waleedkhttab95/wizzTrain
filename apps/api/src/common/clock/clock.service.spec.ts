import type { ConfigType } from '@nestjs/config';
import type { appConfig } from '../../config/app.config';
import { ClockService } from './clock.service';

const clockIn = (timezone: string) =>
  new ClockService({ timezone } as ConfigType<typeof appConfig>);

describe('ClockService', () => {
  it('answers with a calendar date, not a moment', () => {
    const today = clockIn('Asia/Riyadh').today();

    expect(today.getUTCHours()).toBe(0);
    expect(today.getUTCMinutes()).toBe(0);
    expect(today.getUTCSeconds()).toBe(0);
    expect(today.getUTCMilliseconds()).toBe(0);
  });

  it('is already tomorrow in Riyadh while UTC is still on yesterday', () => {
    // 22:00 UTC is 01:00 the next day in Riyadh. This three-hour window every
    // night is the whole reason the service exists.
    jest.useFakeTimers().setSystemTime(new Date('2026-12-16T22:00:00.000Z'));

    expect(clockIn('Asia/Riyadh').today().toISOString()).toBe('2026-12-17T00:00:00.000Z');
    expect(clockIn('UTC').today().toISOString()).toBe('2026-12-16T00:00:00.000Z');

    jest.useRealTimers();
  });

  it('agrees with UTC for the rest of the day', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-16T09:00:00.000Z'));

    expect(clockIn('Asia/Riyadh').today().toISOString()).toBe('2026-12-16T00:00:00.000Z');

    jest.useRealTimers();
  });

  it('keeps now() a moment, for the things that are timestamps', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-16T22:00:00.000Z'));

    expect(clockIn('Asia/Riyadh').now().toISOString()).toBe('2026-12-16T22:00:00.000Z');

    jest.useRealTimers();
  });
});
