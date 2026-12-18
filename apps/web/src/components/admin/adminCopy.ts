import type {
  AdminAction,
  AdminAuditEntry,
  AdminCoachRow,
  AdminTraineeRow,
} from '@wizzapp/shared';

/**
 * The console's Arabic vocabulary, in one place.
 *
 * The product already settled its words: **المدرب** is the coach, **المتدرب**
 * is the trainee. This console adds one, **مشرف النظام** for the operator, and
 * then sticks to all three. The whole file is pure strings and pure functions
 * so the wording can be checked by a test rather than by reading nine screens.
 */

/** What this role is called, everywhere it is named. */
export const ADMIN_LABEL = 'مشرف النظام';

/** What an admin did, as a short phrase in the past tense. */
const ACTION_LABELS: Record<AdminAction, string> = {
  COACH_REGISTERED: 'أضاف مدربًا',
  COACH_DEACTIVATED: 'أوقف مدربًا',
  COACH_REACTIVATED: 'أعاد تفعيل مدرب',
  COACH_PASSWORD_RESET_ISSUED: 'أصدر رابط إعادة تعيين كلمة المرور',
  TRAINEE_REASSIGNED: 'نقل متدربًا',
};

/** The same, as a filter chip — a noun rather than a verb. */
const ACTION_FILTERS: Record<AdminAction, string> = {
  COACH_REGISTERED: 'إضافة مدرب',
  COACH_DEACTIVATED: 'إيقاف',
  COACH_REACTIVATED: 'إعادة تفعيل',
  COACH_PASSWORD_RESET_ISSUED: 'إعادة تعيين كلمة المرور',
  TRAINEE_REASSIGNED: 'نقل متدرب',
};

/**
 * A tone per action, so the log can be scanned rather than read. Only
 * suspension is "bad"; a reset is noteworthy but routine, and the rest are
 * ordinary.
 */
const ACTION_TONES: Record<AdminAction, 'neutral' | 'good' | 'warn' | 'bad'> = {
  COACH_REGISTERED: 'good',
  COACH_DEACTIVATED: 'bad',
  COACH_REACTIVATED: 'good',
  COACH_PASSWORD_RESET_ISSUED: 'warn',
  TRAINEE_REASSIGNED: 'neutral',
};

export function actionLabel(action: AdminAction): string {
  return ACTION_LABELS[action];
}

export function actionFilterLabel(action: AdminAction): string {
  return ACTION_FILTERS[action];
}

export function actionTone(action: AdminAction): 'neutral' | 'good' | 'warn' | 'bad' {
  return ACTION_TONES[action];
}

/**
 * One audit line, as a sentence somebody can read without the column headers.
 *
 * A reassignment is the reason this exists: "نقل متدربًا — سارة" answers
 * nothing, and the two coach names are already in the entry.
 */
export function auditSentence(entry: AdminAuditEntry): string {
  if (entry.action === 'TRAINEE_REASSIGNED') {
    const from = entry.detail.fromCoachName;
    const to = entry.detail.toCoachName;
    if (from && to) {
      return `نقل ${entry.targetLabel} من ${from} إلى ${to}`;
    }
  }
  return `${ACTION_LABELS[entry.action]} — ${entry.targetLabel}`;
}

/**
 * How a coach account stands right now, as one chip.
 *
 * Suspension wins over a pending setup: a suspended account that also happens
 * to have never been activated is suspended, and reading it as "awaiting
 * setup" would invite an operator to chase a link that cannot be followed.
 */
export type AccountState = 'active' | 'suspended' | 'pending';

export function coachState(coach: Pick<AdminCoachRow, 'deactivatedAt' | 'setupStatus'>): AccountState {
  if (coach.deactivatedAt) return 'suspended';
  return coach.setupStatus === 'INVITED' ? 'pending' : 'active';
}

export function traineeState(
  trainee: Pick<AdminTraineeRow, 'archivedAt' | 'setupStatus'>,
): AccountState {
  if (trainee.archivedAt) return 'suspended';
  return trainee.setupStatus === 'INVITED' ? 'pending' : 'active';
}

export const COACH_STATE_LABELS: Record<AccountState, string> = {
  active: 'نشط',
  suspended: 'موقوف',
  pending: 'بانتظار التفعيل',
};

export const TRAINEE_STATE_LABELS: Record<AccountState, string> = {
  active: 'نشط',
  suspended: 'مؤرشف',
  pending: 'بانتظار الدعوة',
};

export const STATE_TONES: Record<AccountState, 'good' | 'neutral' | 'warn'> = {
  active: 'good',
  suspended: 'neutral',
  pending: 'warn',
};

/**
 * How long ago a trainee last logged, as a phrase.
 *
 * `null` is "never", not "today" — a trainee who has never logged and one who
 * logged this morning must not read the same, which is the mistake a `?? 0`
 * here would make.
 */
export function lastSeenLabel(lastLogDate: string | null, today: string): string {
  if (lastLogDate === null) return 'لم يسجّل بعد';
  if (lastLogDate === today) return 'سجّل اليوم';

  const days = Math.round(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${lastLogDate}T00:00:00Z`)) / 86_400_000,
  );

  if (days === 1) return 'سجّل أمس';
  if (days === 2) return 'قبل يومين';
  if (days <= 10) return `قبل ${days} أيام`;
  if (days <= 30) return `قبل ${days} يومًا`;
  return 'أكثر من شهر';
}
