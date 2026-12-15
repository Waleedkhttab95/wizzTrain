'use client';

import { useState } from 'react';
import { cn } from '@/components/ui/cn';

/**
 * The one-time invite link (v0.5 F12).
 *
 * The raw token exists only in the response that created it — reload this
 * screen and it is gone for good, and the trainer has to regenerate. So the
 * panel is loud about that rather than tucking the link into a toast.
 */
export function InvitePanel({ url, className }: { url: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard access can be refused; the link is on screen either way.
      setCopied(false);
    }
  }

  return (
    <section className={cn('flex flex-col gap-3.5 rounded-[16px] bg-surface-alt p-6', className)}>
      <h2 className="font-[family-name:var(--font-display)] text-[22px] font-bold">
        رابط الدعوة
      </h2>
      <p className="text-[14px] leading-relaxed text-text-muted">
        أرسله للمتدرب — يفتحه ويختار كلمة مروره بنفسه. صالح سبعة أيام، ويُستخدم مرة
        واحدة. <strong className="font-bold text-text">لن يظهر مرة أخرى بعد مغادرة هذه الصفحة.</strong>
      </p>

      <p
        dir="ltr"
        className="rounded-[12px] border border-border bg-surface px-4 py-3 text-start text-[13px] break-all"
      >
        {url}
      </p>

      <button
        type="button"
        onClick={copy}
        className="h-12 self-start rounded-full bg-accent px-7 text-[15px] font-bold text-accent-ink transition-colors hover:bg-accent-hover"
      >
        {copied ? 'تم النسخ ✓' : 'انسخ الرابط'}
      </button>
    </section>
  );
}
