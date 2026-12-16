import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { appConfig } from '../../config/app.config';
import { calendarDateIn } from '../utils/date.util';

/**
 * The one place the API asks what day it is.
 *
 * `new Date()` is a moment, and the day a moment falls on depends on where
 * you stand. Riyadh is three hours ahead of UTC, so for the first three hours
 * of every local day a server reasoning in UTC is still on yesterday: a
 * trainer opening their weekly summary at 01:00 on the day their week starts
 * would be shown the week before, and a log range ending "today" would stop a
 * day short of a log the trainee had just filed.
 *
 * Injecting this rather than calling `new Date()` also makes the day
 * substitutable in a test, which is the only way to write one for a boundary
 * that exists for three hours a night.
 */
@Injectable()
export class ClockService {
  constructor(@Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>) {}

  /** The calendar date it is now where the business operates, as a UTC midnight. */
  today(): Date {
    return calendarDateIn(this.config.timezone);
  }

  /**
   * The calendar day an instant fell on, where the business is.
   *
   * `today()` is this applied to now. Asking it of a stored timestamp is how
   * "was this logged today?" gets the same answer as "what day is it?" — ask
   * one in UTC and the other in Riyadh and they disagree for three hours
   * every night.
   */
  dayOf(at: Date): Date {
    return calendarDateIn(this.config.timezone, at);
  }

  /** The moment itself, for anything that is a timestamp rather than a day. */
  now(): Date {
    return new Date();
  }
}
