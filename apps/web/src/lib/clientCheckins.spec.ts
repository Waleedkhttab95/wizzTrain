import { describe, expect, it } from 'vitest';
import type { CheckInStatus, PendingCheckInView } from '@wizzapp/shared';
import { cardsForHome, dailyFormInLog, orderForHome } from './clientCheckins';

const entry = (
  formId: string,
  status: CheckInStatus,
  submittedAt: string | null = null,
  cadence: PendingCheckInView['cadence'] = 'WEEKLY',
): PendingCheckInView => ({
  formId,
  title: formId,
  description: null,
  cadence,
  periodStart: '2026-12-13',
  dueDate: '2026-12-19',
  status,
  submittedAt,
  questionCount: 3,
});

const order = (entries: PendingCheckInView[]) => orderForHome(entries).map((e) => e.formId);

describe('orderForHome', () => {
  it('puts what is late first, then what is due today, then what can wait', () => {
    expect(
      order([entry('soon', 'UPCOMING'), entry('today', 'DUE'), entry('late', 'OVERDUE')]),
    ).toEqual(['late', 'today', 'soon']);
  });

  it('sinks an answered check-in below everything still owed', () => {
    // Answered but technically overdue — it is finished business either way.
    expect(
      order([entry('done', 'OVERDUE', '2026-12-16T10:00:00Z'), entry('soon', 'UPCOMING')]),
    ).toEqual(['soon', 'done']);
  });

  it('keeps an answered one rather than dropping it — it is the way back in', () => {
    expect(order([entry('done', 'DUE', '2026-12-16T10:00:00Z')])).toEqual(['done']);
  });

  it('leaves the caller’s array alone', () => {
    const input = [entry('today', 'DUE'), entry('late', 'OVERDUE')];
    orderForHome(input);
    expect(input.map((e) => e.formId)).toEqual(['today', 'late']);
  });
});

describe('dailyFormInLog', () => {
  it('names the unanswered daily check-in, which the log wizard asks itself', () => {
    expect(
      dailyFormInLog([entry('weekly', 'DUE'), entry('daily', 'DUE', null, 'DAILY')]),
    ).toBe('daily');
  });

  it('is null when the daily one is already answered', () => {
    // Answered, so the log has nothing left to ask — and the card may show it
    // again as the way back in.
    expect(dailyFormInLog([entry('daily', 'DUE', '2026-12-24T18:00:00Z', 'DAILY')])).toBeNull();
  });

  it('is null when nothing is daily', () => {
    expect(dailyFormInLog([entry('weekly', 'DUE'), entry('monthly', 'UPCOMING')])).toBeNull();
  });

  it('takes only the first of two daily check-ins', () => {
    // The second keeps its own card rather than vanishing; two daily check-ins
    // is a trainer mistake, not a case to swallow silently.
    const picked = dailyFormInLog([
      entry('one', 'DUE', null, 'DAILY'),
      entry('two', 'DUE', null, 'DAILY'),
    ]);
    expect(picked).toBe('one');
  });
});

describe('cardsForHome', () => {
  it('leaves off the daily check-in the log asks', () => {
    const cards = cardsForHome([
      entry('weekly', 'DUE'),
      entry('daily', 'DUE', null, 'DAILY'),
    ]).map((e) => e.formId);
    expect(cards).toEqual(['weekly']);
  });

  it('keeps an answered daily check-in, as the only way back into it', () => {
    const cards = cardsForHome([
      entry('daily', 'DUE', '2026-12-24T18:00:00Z', 'DAILY'),
    ]).map((e) => e.formId);
    expect(cards).toEqual(['daily']);
  });

  it('keeps a second daily check-in the log does not ask', () => {
    const cards = cardsForHome([
      entry('one', 'DUE', null, 'DAILY'),
      entry('two', 'DUE', null, 'DAILY'),
    ]).map((e) => e.formId);
    expect(cards).toEqual(['two']);
  });

  it('still orders what it keeps: late, then due, then waiting', () => {
    const cards = cardsForHome([
      entry('soon', 'UPCOMING'),
      entry('late', 'OVERDUE'),
      entry('today', 'DUE'),
    ]).map((e) => e.formId);
    expect(cards).toEqual(['late', 'today', 'soon']);
  });
});
