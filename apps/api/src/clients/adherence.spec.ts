import { parseIsoDate } from '../common/utils/date.util';
import { summariseAdherence, type ClientStart, type RecentLog } from './adherence';

const TODAY = parseIsoDate('2026-09-09');

/** Signed up long enough ago that the grace period is over. */
const SETTLED: ClientStart = {
  createdAt: parseIsoDate('2026-07-01'),
  startDate: null,
  activated: true,
};

/** Logs on the given ISO dates, newest first, as the repository returns them. */
function logs(...entries: (string | [string, number])[]): RecentLog[] {
  return entries
    .map((entry) => (typeof entry === 'string' ? [entry, null] : entry) as [string, number | null])
    .map(([date, weightKg]) => ({ logDate: parseIsoDate(date), weightKg }))
    .sort((a, b) => b.logDate.getTime() - a.logDate.getTime());
}

describe('summariseAdherence', () => {
  it('returns an empty week for a client who has never logged', () => {
    const result = summariseAdherence([], SETTLED, TODAY);

    expect(result.lastLogDate).toBeNull();
    expect(result.latestWeightKg).toBeNull();
    expect(result.weekStrip).toEqual([false, false, false, false, false, false, false]);
    expect(result.daysLoggedThisWeek).toBe(0);
    expect(result.status).toBe('behind');
  });

  it('places today at the end of the strip, oldest first', () => {
    const result = summariseAdherence(logs('2026-09-09', '2026-09-03'), SETTLED, TODAY);

    // Window is 2026-09-03 … 2026-09-09, so both fall at the two ends.
    expect(result.weekStrip).toEqual([true, false, false, false, false, false, true]);
  });

  it('takes the weight from the most recent log, not the newest weight', () => {
    const result = summariseAdherence(
      logs(['2026-09-09', 81.2], ['2026-09-08', 99]),
      SETTLED,
      TODAY,
    );

    expect(result.lastLogDate).toBe('2026-09-09');
    expect(result.latestWeightKg).toBe(81.2);
  });

  it('reports a null weight when the latest log recorded none', () => {
    const result = summariseAdherence(logs('2026-09-09', ['2026-09-08', 80]), SETTLED, TODAY);

    expect(result.latestWeightKg).toBeNull();
  });

  it('ignores logs older than the window when building the strip', () => {
    const result = summariseAdherence(logs('2026-08-01', '2026-09-09'), SETTLED, TODAY);

    expect(result.daysLoggedThisWeek).toBe(1);
    // …but they still count as the last time this client logged.
    expect(result.lastLogDate).toBe('2026-09-09');
  });

  it('still reports the last log date when it is outside the window', () => {
    const result = summariseAdherence(logs('2026-08-20'), SETTLED, TODAY);

    expect(result.lastLogDate).toBe('2026-08-20');
    expect(result.daysLoggedThisWeek).toBe(0);
    expect(result.status).toBe('behind');
  });

  describe('status', () => {
    const status = (entries: string[], client: Partial<ClientStart> = {}) =>
      summariseAdherence(logs(...entries), { ...SETTLED, ...client }, TODAY).status;

    /** Proof of a longer history, so the week is judged out of seven. */
    const EARLIER = '2026-08-30';

    it.each([
      [5, 'committed'],
      [4, 'partial'],
      [1, 'partial'],
    ])('%i of the last 7 days, up to today → %s', (count, expected) => {
      const week = ['2026-09-09', '2026-09-08', '2026-09-07', '2026-09-06', '2026-09-05'];
      expect(status([...week.slice(0, count), EARLIER])).toBe(expected);
    });

    it('never calls someone who logged today late', () => {
      expect(status(['2026-09-09', '2026-08-01'])).toBe('partial');
    });

    it('is behind after three days of silence, however good the days before', () => {
      const before = ['2026-09-06', '2026-09-05', '2026-09-04', '2026-09-03', EARLIER];
      expect(status(before)).toBe('behind');
      expect(status(['2026-09-07', ...before])).toBe('committed');
    });

    it('holds judgement for the first three days of logging', () => {
      expect(status(['2026-09-09'])).toBe('new');
      expect(status(['2026-09-09', '2026-09-08', '2026-09-07'])).toBe('new');
    });

    it('then measures a new starter against the days they have had', () => {
      expect(status(['2026-09-09', '2026-09-08', '2026-09-07', '2026-09-06'])).toBe('committed');
      expect(status(['2026-09-09', '2026-09-06'])).toBe('partial');
    });

    it('does not call a client added this week late for having no logs', () => {
      expect(status([], { createdAt: parseIsoDate('2026-09-07') })).toBe('new');
      expect(status([], { createdAt: parseIsoDate('2026-09-06') })).toBe('behind');
    });

    it('waits for a programme that starts later than the account', () => {
      expect(status([], { startDate: parseIsoDate('2026-09-20') })).toBe('new');
      expect(status([], { startDate: parseIsoDate('2026-08-01') })).toBe('behind');
    });

    it('does not judge a client who cannot sign in yet', () => {
      expect(status([], { activated: false })).toBe('new');
    });
  });
});
