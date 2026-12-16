const KEY = 'wizzapp.finishedLogs';
/** Only today and yesterday can be edited; a few more covers a shared phone. */
const KEEP = 6;

/**
 * Days the client took to the end of the log on this device, by log id.
 *
 * The figures alone can't say it: someone who never counts steps leaves the
 * last ones empty and has still finished. On another device the app falls back
 * to judging by the figures.
 */
function read(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function isFinished(logId: string): boolean {
  return read().includes(logId);
}

export function markFinished(logId: string): void {
  try {
    const ids = [logId, ...read().filter((id) => id !== logId)].slice(0, KEEP);
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Storage is full or blocked: the day is saved all the same.
  }
}
