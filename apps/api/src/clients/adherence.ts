import type { AdherenceStatus } from '@wizzapp/shared';
import { addDays, startOfUtcDay, toIsoDate } from '../common/utils/date.util';

/** Days in the rolling window the roster summarises. */
export const WEEK_WINDOW = 7;

/** Logged on at least this share of the days they could have → committed. */
const COMMITTED_SHARE = 5 / 7;
/** This many days without a log → behind, however well the week began. */
const BEHIND_AFTER_DAYS = 3;
/** Too little history to judge: nobody is late or regular on day one. */
const GRACE_DAYS = 3;

const DAY_MS = 86_400_000;

export interface RecentLog {
  logDate: Date;
  weightKg: number | null;
}

/** When this client could first have been expected to log. */
export interface ClientStart {
  createdAt: Date;
  startDate: Date | null;
  /** False while their invite is still unaccepted — they cannot sign in. */
  activated: boolean;
}

export interface AdherenceSummary {
  lastLogDate: string | null;
  latestWeightKg: number | null;
  /** Oldest first, ending today. */
  weekStrip: boolean[];
  daysLoggedThisWeek: number;
  status: AdherenceStatus;
}

/**
 * Turns a client's recent daily logs into the figures the roster card shows.
 *
 * The window is the last seven calendar days **ending today**, not the ISO
 * week — a trainer scanning the roster wants "have they logged lately", which
 * a Monday-start week answers badly on a Monday morning.
 *
 * `logs` must be newest-first, and hold more than a week's worth when there is
 * more: the oldest one tells a new starter from someone who lapsed.
 */
/**
 * `today` is required rather than defaulted. A default of `new Date()` would
 * be a UTC day, which is the wrong day for the first three hours of every
 * local one — and a forgotten argument would take it silently. Callers get it
 * from `ClockService`.
 */
export function summariseAdherence(
  logs: RecentLog[],
  client: ClientStart,
  today: Date,
): AdherenceSummary {
  const end = startOfUtcDay(today);

  // The seven dates in the window, oldest first.
  const window: string[] = [];
  for (let offset = WEEK_WINDOW - 1; offset >= 0; offset -= 1) {
    window.push(toIsoDate(addDays(end, -offset)));
  }

  const loggedDates = new Set(logs.map((log) => toIsoDate(log.logDate)));
  const weekStrip = window.map((date) => loggedDates.has(date));
  const daysLoggedThisWeek = weekStrip.filter(Boolean).length;

  const [latest] = logs;

  return {
    lastLogDate: latest ? toIsoDate(latest.logDate) : null,
    latestWeightKg: latest?.weightKg ?? null,
    weekStrip,
    daysLoggedThisWeek,
    status: statusFor(logs, client, daysLoggedThisWeek, end),
  };
}

function statusFor(
  logs: RecentLog[],
  client: ClientStart,
  daysLogged: number,
  today: Date,
): AdherenceStatus {
  const daysSince = (date: Date) =>
    Math.round((today.getTime() - startOfUtcDay(date).getTime()) / DAY_MS);

  if (logs.length === 0) {
    const started =
      client.startDate && client.startDate > client.createdAt ? client.startDate : client.createdAt;
    return !client.activated || daysSince(started) < GRACE_DAYS ? 'new' : 'behind';
  }

  if (daysSince(logs[0].logDate) >= BEHIND_AFTER_DAYS) return 'behind';

  const daysSinceFirst = daysSince(logs[logs.length - 1].logDate);
  if (daysSinceFirst < GRACE_DAYS) return 'new';

  // Someone five days in is measured against five days, not seven.
  const possible = Math.min(daysSinceFirst + 1, WEEK_WINDOW);
  return daysLogged / possible >= COMMITTED_SHARE ? 'committed' : 'partial';
}
