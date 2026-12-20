'use client';

import { useEffect } from 'react';

const MESSAGE = 'لديك تغييرات غير محفوظة. أتغادر دون حفظ؟';

/** One entry per mounted screen that currently holds unsaved edits. */
const active = new Set<symbol>();

/** Ask before leaving by a route that is not a link — signing out, say. */
export function confirmLeave(): boolean {
  return active.size === 0 || window.confirm(MESSAGE);
}

/** The bit of the Navigation API used here; TypeScript's DOM lib lags it. */
interface NavigateEventLike extends Event {
  navigationType: string;
  destination: { sameDocument: boolean };
}

/**
 * Warns before unsaved edits are thrown away.
 *
 * `beforeunload` only covers closing or reloading the tab. Moving around
 * inside the app never unloads the page, so links are caught on the way down
 * (before Next's own handler runs) and Back/Forward through the Navigation
 * API where the browser has it.
 */
export function useUnsavedGuard(dirty: boolean): void {
  useEffect(() => {
    if (!dirty) return;

    const id = Symbol('unsaved');
    active.add(id);

    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();

    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const link = (event.target as Element | null)?.closest?.('a');
      if (!link?.href || link.target === '_blank' || link.hasAttribute('download')) return;

      const to = new URL(link.href);
      // Another site unloads the page, and `beforeunload` handles that.
      if (to.origin !== window.location.origin) return;
      if (to.pathname === window.location.pathname && to.search === window.location.search) return;

      if (!window.confirm(MESSAGE)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const onNavigate = (event: Event) => {
      const nav = event as NavigateEventLike;
      if (nav.navigationType !== 'traverse' || !nav.destination.sameDocument) return;
      if (nav.cancelable && !window.confirm(MESSAGE)) nav.preventDefault();
    };

    const navigation = (window as unknown as { navigation?: EventTarget }).navigation;
    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('click', onClick, true);
    navigation?.addEventListener('navigate', onNavigate);

    return () => {
      active.delete(id);
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
      navigation?.removeEventListener('navigate', onNavigate);
    };
  }, [dirty]);
}
