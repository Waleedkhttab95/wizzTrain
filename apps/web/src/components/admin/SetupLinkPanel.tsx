"use client";

import { useRef, useState } from "react";
import { cn } from "@/components/ui/cn";
import { longDate } from "@/lib/format";

/**
 * A coach's one-time setup link.
 *
 * The same device as the trainee `InvitePanel`, and loud for the same reason:
 * the raw token exists only in the response that created it, so leaving this
 * screen loses it for good and the admin has to issue another.
 *
 * It is also the panel's job to say what the admin's part in this is — they
 * hand the link over and nothing else. There is deliberately nowhere on this
 * screen to see or set a password, because there is nowhere in the API either.
 */
export function SetupLinkPanel({
  url,
  expiresAt,
  isReset = false,
  className,
}: {
  url: string;
  /** ISO-8601, from the API. */
  expiresAt: string;
  /** Changes the copy from "first password" to "reset". */
  isReset?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [refused, setRefused] = useState(false);
  const linkRef = useRef<HTMLParagraphElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setRefused(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard access can be refused. Select the link so a manual copy is
      // one keystroke away, and say so — a button that does nothing is worse.
      setCopied(false);
      setRefused(true);
      if (linkRef.current)
        window.getSelection()?.selectAllChildren(linkRef.current);
    }
  }

  return (
    <section
      className={cn(
        "flex flex-col gap-3.5 rounded-[16px] bg-surface-alt p-6",
        className,
      )}
    >
      <h2 className="font-[family-name:var(--font-display)] text-[22px] font-bold">
        {isReset ? "رابط إعادة تعيين كلمة المرور" : "رابط تفعيل حساب المدرب"}
      </h2>

      <p className="text-[14px] leading-relaxed text-text-muted">
        أرسله إلى المدرب — يفتحه ويختار كلمة مروره بنفسه، فما تمرّ من يدك أبدًا.
        يُستخدم مرة واحدة، وصالح إلى {longDate(expiresAt.slice(0, 10))}.{" "}
        <strong className="font-bold text-text">
          لن يظهر مرة أخرى بعد مغادرة هذه الصفحة.
        </strong>{" "}
        إن ضاع، فأصدر رابطًا جديدًا من ملف المدرب.
      </p>

      {isReset && (
        <p className="rounded-[12px] border border-warn/30 bg-warn-ghost px-4 py-3 text-[13.5px] leading-relaxed text-warn">
          جلسات المدرب الحالية تظل سارية إلى أن يفتح الرابط ويختار كلمة مرور
          جديدة — وعندها تنتهي كل جلساته القديمة.
        </p>
      )}

      <p
        ref={linkRef}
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
        {copied ? "تم النسخ ✓" : "انسخ الرابط"}
      </button>

      {refused && (
        <p role="status" className="text-[13px] text-text-muted">
          المتصفح منع النسخ — الرابط محدَّد، انسخه يدويًا.
        </p>
      )}
    </section>
  );
}
