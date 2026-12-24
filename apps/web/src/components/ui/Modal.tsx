'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * A dialog anchored to the bottom on phones and centred on desktop — the
 * trainer adds clients and exercises from both.
 *
 * Rendered into `body`. Both shells give their content its own stacking
 * context, so a dialog left in place sits *under* the phone tab bar and the
 * sidebar whatever its z-index — the tab bar was covering the save button.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);

    // Stop the page behind from scrolling while the dialog owns the screen.
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    panelRef.current?.querySelector<HTMLElement>('input, textarea, button')?.focus();

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        aria-label="إغلاق"
        onClick={onClose}
        /* The ink, not `text`: that token is white now, and a scrim drawn
           from it would wash the page out instead of dimming it. */
        className="absolute inset-0 cursor-default bg-brand-ink/75 backdrop-blur-[2px]"
      />
      <div
        ref={panelRef}
        className="rise relative flex max-h-[92dvh] w-full flex-col overflow-hidden border border-line bg-surface sm:max-w-lg sm:rounded-[12px] rounded-t-[18px]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line-soft px-5 py-2.5">
          <h2 className="text-[16px] font-bold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="إغلاق"
            className="-me-2 grid size-11 place-items-center rounded-full text-faint transition-colors hover:bg-surface-alt hover:text-text"
          >
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>

        {footer && (
          <div className="flex justify-end gap-2 border-t border-line-soft bg-surface-alt px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
