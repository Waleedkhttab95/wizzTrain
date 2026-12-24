import { ApiRoutes, type CheckInStatus, type PendingCheckInView } from '@wizzapp/shared';
import { api } from './api';

export function pendingCheckIns(signal?: AbortSignal) {
  return api.get<PendingCheckInView[]>(ApiRoutes.checkIns.pending, {}, signal);
}

/** What the status says to the client, in their own terms. */
export const STATUS_LABEL: Record<CheckInStatus, string> = {
  UPCOMING: 'قادمة',
  DUE: 'اليوم',
  OVERDUE: 'متأخرة',
};

/**
 * The daily check-in the log wizard asks inside itself, if there is one.
 *
 * The single rule, used by both screens: the daily log appends this form's
 * questions after the trainee's built-in fields, and the home screen leaves
 * it off the card list. Without one shared rule the two disagree and the
 * trainee is asked the same question twice — or, worse, never.
 *
 * Only the first unanswered one. A second daily check-in is a trainer
 * mistake, and it keeps its own card rather than disappearing.
 */
export function dailyFormInLog(entries: PendingCheckInView[]): string | null {
  return entries.find((e) => e.cadence === 'DAILY' && e.submittedAt === null)?.formId ?? null;
}

/** The check-ins the home screen lists: everything the daily log doesn't ask. */
export function cardsForHome(entries: PendingCheckInView[]): PendingCheckInView[] {
  const inLog = dailyFormInLog(entries);
  return orderForHome(entries.filter((entry) => entry.formId !== inLog));
}

/**
 * What still wants doing, first; what is already sent, after.
 *
 * An answered check-in stays on the screen rather than vanishing. It is the
 * only route back into the form, and re-submitting replaces the period — a
 * client who mistyped their weight has nowhere else to go. It also reads as a
 * period that is handled, and it clears itself when the next one starts.
 */
export function orderForHome(entries: PendingCheckInView[]): PendingCheckInView[] {
  const weight = (entry: PendingCheckInView) =>
    entry.submittedAt !== null ? 3 : entry.status === 'OVERDUE' ? 0 : entry.status === 'DUE' ? 1 : 2;
  return [...entries].sort((a, b) => weight(a) - weight(b));
}
