import { describe, expect, it } from 'vitest';
import type { CheckInStatus, PendingCheckInView } from '@wizzapp/shared';
import { orderForHome } from './clientCheckins';

const entry = (
  formId: string,
  status: CheckInStatus,
  submittedAt: string | null = null,
): PendingCheckInView => ({
  formId,
  title: formId,
  description: null,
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
