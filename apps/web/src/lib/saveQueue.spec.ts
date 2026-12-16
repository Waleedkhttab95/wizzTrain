import { describe, expect, it } from 'vitest';
import { createSaveQueue, type SaveState } from './saveQueue';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A server whose replies are released by hand. */
function slowServer() {
  const received: string[] = [];
  const replies: { ok: () => void; fail: () => void }[] = [];
  const send = (item: string) =>
    new Promise<void>((resolve, reject) => {
      received.push(item);
      replies.push({ ok: resolve, fail: () => reject(new Error('down')) });
    });
  return { received, replies, send };
}

describe('createSaveQueue', () => {
  it('never has two saves in flight, and skips straight to the newest', async () => {
    const server = slowServer();
    const queue = createSaveQueue(server.send);
    queue.push('a');
    queue.push('b');
    queue.push('c');
    expect(server.received).toEqual(['a']);

    server.replies[0].ok();
    await tick();
    expect(server.received).toEqual(['a', 'c']);
  });

  it('flush waits for the last one', async () => {
    const server = slowServer();
    const queue = createSaveQueue(server.send);
    queue.push('a');
    queue.push('b');
    let settled = false;
    const done = queue.flush().then((result) => {
      settled = true;
      return result;
    });
    server.replies[0].ok();
    await tick();
    expect(settled).toBe(false);
    server.replies[1].ok();
    expect(await done).toEqual({ ok: true });
  });

  it('keeps a failed save and sends it again on flush', async () => {
    const server = slowServer();
    const states: SaveState[] = [];
    const queue = createSaveQueue(server.send, (state) => states.push(state));
    queue.push('a');
    server.replies[0].fail();
    await tick();
    expect(states).toEqual(['saving', 'failed']);

    const done = queue.flush();
    await tick();
    expect(server.received).toEqual(['a', 'a']);
    server.replies[1].ok();
    expect(await done).toEqual({ ok: true });
  });

  it('reports a failure that will not go away', async () => {
    const queue = createSaveQueue(() => Promise.reject(new Error('down')));
    queue.push('a');
    expect((await queue.flush()).ok).toBe(false);
  });

  it('lets a newer save stand in for one that failed', async () => {
    const server = slowServer();
    const queue = createSaveQueue(server.send);
    queue.push('a');
    queue.push('b');
    server.replies[0].fail();
    await tick();
    server.replies[1].ok();
    expect(await queue.flush()).toEqual({ ok: true });
    expect(server.received).toEqual(['a', 'b']);
  });

  it('has nothing to wait for when nothing was pushed', async () => {
    expect(await createSaveQueue(() => Promise.resolve()).flush()).toEqual({ ok: true });
  });
});
