export type SaveState = 'idle' | 'saving' | 'saved' | 'failed';

export interface SaveQueue<T> {
  /** Save this, replacing anything still waiting. */
  push: (item: T) => void;
  /** Resolves once nothing is waiting, retrying a failed save first. */
  flush: () => Promise<{ ok: true } | { ok: false; error: unknown }>;
}

/**
 * Saves one thing at a time, newest last.
 *
 * Each save replaces the whole record, so two in flight at once could land in
 * the wrong order and undo the later one. A failed save is kept: the next push
 * supersedes it, and a flush tries it again.
 */
export function createSaveQueue<T>(
  send: (item: T) => Promise<void>,
  onState: (state: SaveState) => void = () => {},
): SaveQueue<T> {
  let waiting: { item: T } | null = null;
  let running: Promise<void> | null = null;
  let failure: { error: unknown } | null = null;

  async function drain() {
    while (waiting) {
      const current = waiting;
      waiting = null;
      failure = null;
      onState('saving');
      try {
        await send(current.item);
      } catch (error) {
        // A newer item already covers this one; only an unreplaced failure counts.
        if (waiting) continue;
        waiting = current;
        failure = { error };
        break;
      }
    }
    onState(failure ? 'failed' : 'saved');
  }

  function start(): Promise<void> {
    running ??= drain().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    push(item) {
      waiting = { item };
      void start();
    },
    async flush() {
      if (running) await running;
      if (waiting) await start();
      return failure ? { ok: false, error: failure.error } : { ok: true };
    },
  };
}
