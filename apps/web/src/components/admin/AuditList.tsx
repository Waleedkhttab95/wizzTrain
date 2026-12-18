import type { AdminAuditEntry } from "@wizzapp/shared";
import Link from "next/link";
import { Badge } from "@/components/ui/Feedback";
import {
  actionFilterLabel,
  actionTone,
  auditSentence,
} from "@/components/admin/adminCopy";

/** `18 ديسمبر 2026 · 14:32`, with Latin numerals like everything else. */
const AT = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/**
 * The audit trail, as lines somebody can read.
 *
 * Each row names who, what and when, in that order, because the question it
 * gets asked is almost always "who did this" rather than "what happened". The
 * admin's name and email are the snapshot the API stored at the time, so a
 * line stays true even after that admin's account is gone — which is why they
 * are printed as text rather than linked anywhere.
 */
export function AuditList({
  entries,
  emptyMessage,
  /** Suppresses the "open the coach" link for the page we are already on. */
  currentCoachId,
}: {
  entries: AdminAuditEntry[];
  emptyMessage: string;
  currentCoachId?: string;
}) {
  if (entries.length === 0) {
    return (
      <p className="rounded-[14px] border border-dashed border-line px-5 py-10 text-center text-[14px] text-text-muted">
        {emptyMessage}
      </p>
    );
  }

  return (
    <ol className="overflow-hidden rounded-[16px] border border-line-soft bg-surface">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-col gap-1.5 border-b border-line-soft px-5 py-4 last:border-0"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge tone={actionTone(entry.action)}>
              {actionFilterLabel(entry.action)}
            </Badge>
            <p className="text-[14.5px] font-semibold">
              {auditSentence(entry)}
            </p>
          </div>

          <p className="text-[12.5px] text-text-faint">
            {entry.adminName}{" "}
            <span dir="ltr" className="inline-block">
              ({entry.adminEmail})
            </span>{" "}
            · {AT.format(new Date(entry.at))}
          </p>

          {entry.targetType === "coach" &&
            entry.targetId !== currentCoachId && (
              <Link
                href={`/admin/coaches/${entry.targetId}`}
                className="w-fit text-[13px] font-semibold text-text-muted transition-colors hover:text-accent-pressed"
              >
                افتح ملف المدرب ←
              </Link>
            )}
        </li>
      ))}
    </ol>
  );
}
