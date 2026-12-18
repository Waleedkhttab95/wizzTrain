import { describe, expect, it } from 'vitest';
import { ADMIN_ACTIONS } from '@wizzapp/shared';
import type { AdminAuditEntry } from '@wizzapp/shared';
import {
  actionFilterLabel,
  actionLabel,
  actionTone,
  auditSentence,
  coachState,
  lastSeenLabel,
  traineeState,
} from './adminCopy';

const entry = (over: Partial<AdminAuditEntry> = {}): AdminAuditEntry => ({
  id: 'entry-1',
  at: '2026-12-17T08:00:00.000Z',
  adminName: 'مشرف',
  adminEmail: 'admin@wizzapp.local',
  action: 'COACH_REGISTERED',
  targetType: 'coach',
  targetId: 'coach-1',
  targetLabel: 'فهد',
  detail: {},
  ...over,
});

describe('action vocabulary', () => {
  /** A missing entry renders as `undefined` in the UI, silently. */
  it('names every action the API can send', () => {
    for (const action of ADMIN_ACTIONS) {
      expect(actionLabel(action)).toBeTruthy();
      expect(actionFilterLabel(action)).toBeTruthy();
      expect(actionTone(action)).toBeTruthy();
    }
  });

  it('uses the product’s own words for the two existing roles', () => {
    expect(actionLabel('COACH_REGISTERED')).toContain('مدرب');
    expect(actionLabel('TRAINEE_REASSIGNED')).toContain('متدرب');
  });

  it('marks only suspension as the alarming one', () => {
    expect(actionTone('COACH_DEACTIVATED')).toBe('bad');
    expect(actionTone('COACH_REACTIVATED')).toBe('good');
    expect(actionTone('TRAINEE_REASSIGNED')).toBe('neutral');
  });
});

describe('auditSentence', () => {
  it('reads as a sentence without the column headers', () => {
    expect(auditSentence(entry())).toBe('أضاف مدربًا — فهد');
  });

  /** "نقل متدربًا — سارة" answers nothing; both coaches are already in the entry. */
  it('names both coaches on a reassignment', () => {
    expect(
      auditSentence(
        entry({
          action: 'TRAINEE_REASSIGNED',
          targetType: 'trainee',
          targetLabel: 'سارة',
          detail: { fromCoachName: 'فهد', toCoachName: 'ريم' },
        }),
      ),
    ).toBe('نقل سارة من فهد إلى ريم');
  });

  it('falls back to the plain form when a reassignment is missing its detail', () => {
    expect(
      auditSentence(
        entry({ action: 'TRAINEE_REASSIGNED', targetLabel: 'سارة', detail: { toCoachName: 'ريم' } }),
      ),
    ).toBe('نقل متدربًا — سارة');
  });
});

describe('account state', () => {
  /**
   * The ordering that matters: a suspended account which also never set a
   * password is *suspended*. Reading it as "awaiting setup" would have an
   * operator chasing a link that cannot be followed.
   */
  it('lets suspension win over a pending setup', () => {
    expect(coachState({ deactivatedAt: '2026-12-01T00:00:00.000Z', setupStatus: 'INVITED' })).toBe(
      'suspended',
    );
  });

  it('reads a coach with no password as pending', () => {
    expect(coachState({ deactivatedAt: null, setupStatus: 'INVITED' })).toBe('pending');
  });

  it('reads an activated, live coach as active', () => {
    expect(coachState({ deactivatedAt: null, setupStatus: 'ACTIVE' })).toBe('active');
  });

  it('applies the same ordering to a trainee', () => {
    expect(traineeState({ archivedAt: '2026-11-01T00:00:00.000Z', setupStatus: 'INVITED' })).toBe(
      'suspended',
    );
    expect(traineeState({ archivedAt: null, setupStatus: 'INVITED' })).toBe('pending');
    expect(traineeState({ archivedAt: null, setupStatus: 'ACTIVE' })).toBe('active');
  });
});

describe('lastSeenLabel', () => {
  const TODAY = '2026-12-17';

  /** Never logging and logging this morning must not read the same. */
  it('says "never" rather than treating no log as today', () => {
    expect(lastSeenLabel(null, TODAY)).toBe('لم يسجّل بعد');
    expect(lastSeenLabel(TODAY, TODAY)).toBe('سجّل اليوم');
  });

  it('names yesterday and the day before', () => {
    expect(lastSeenLabel('2026-12-16', TODAY)).toBe('سجّل أمس');
    expect(lastSeenLabel('2026-12-15', TODAY)).toBe('قبل يومين');
  });

  /** Arabic agrees the counted noun: 3-10 take أيام, 11+ take يومًا. */
  it('agrees the noun with the count', () => {
    expect(lastSeenLabel('2026-12-12', TODAY)).toBe('قبل 5 أيام');
    expect(lastSeenLabel('2026-12-07', TODAY)).toBe('قبل 10 أيام');
    expect(lastSeenLabel('2026-12-06', TODAY)).toBe('قبل 11 يومًا');
  });

  it('stops counting past a month', () => {
    expect(lastSeenLabel('2026-10-01', TODAY)).toBe('أكثر من شهر');
  });

  /** A log dated across a DST-shifting month must still land on a whole day. */
  it('counts whole days across a month boundary', () => {
    expect(lastSeenLabel('2026-11-27', TODAY)).toBe('قبل 20 يومًا');
  });
});
