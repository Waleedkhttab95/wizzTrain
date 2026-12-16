import { ApiRoutes, type CheckInStatus, type PendingCheckInView } from '@wizzapp/shared';
import { api } from './api';

export function pendingCheckIns(signal?: AbortSignal) {
  return api.get<PendingCheckInView[]>(ApiRoutes.checkIns.pending, {}, signal);
}

/** What the status says to the client, in their own terms. */
export const STATUS_LABEL: Record<CheckInStatus, string> = {
  UPCOMING: 'لسه بدري',
  DUE: 'اليوم',
  OVERDUE: 'متأخرة',
};

/**
 * What still wants doing, first; what is already sent, after.
 *
 * An answered check-in stays on the screen rather than vanishing. It is the
 * only route back into the form, and re-submitting replaces the week — a
 * client who mistyped their weight has nowhere else to go. It also reads as a
 * week that is handled, and it clears itself when the next one starts.
 */
export function orderForHome(entries: PendingCheckInView[]): PendingCheckInView[] {
  const weight = (entry: PendingCheckInView) =>
    entry.submittedAt !== null ? 3 : entry.status === 'OVERDUE' ? 0 : entry.status === 'DUE' ? 1 : 2;
  return [...entries].sort((a, b) => weight(a) - weight(b));
}
