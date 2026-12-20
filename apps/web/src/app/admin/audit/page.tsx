"use client";

import {
  ADMIN_ACTIONS,
  ADMIN_AUDIT_PAGE_SIZE,
  ApiRoutes,
} from "@wizzapp/shared";
import type { AdminAction, AdminAuditEntry } from "@wizzapp/shared";
import { useState } from "react";
import { AuditList } from "@/components/admin/AuditList";
import { actionFilterLabel } from "@/components/admin/adminCopy";
import { ErrorNote, Loading } from "@/components/ui/Feedback";
import { Num } from "@/components/ui/Num";
import { cn } from "@/components/ui/cn";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";

/**
 * Everything admins have done, newest first.
 *
 * Reads are deliberately absent — the API logs the five actions that change
 * something and nothing else, because a trail with a page view in it for every
 * glance is a trail nobody opens twice. The page says so rather than leaving
 * an operator to wonder whether the log is incomplete.
 */
export default function AuditPage() {
  const [action, setAction] = useState<AdminAction | null>(null);

  const entries = useApi<AdminAuditEntry[]>(
    (signal) =>
      api.get<AdminAuditEntry[]>(
        ApiRoutes.admin.auditLog,
        action ? { action } : undefined,
        signal,
      ),
    [action],
  );

  const rows = entries.data ?? [];

  return (
    <div className="flex max-w-[960px] flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-display)] text-[38px] leading-[1.15] font-bold">
          سجل الإجراءات
        </h1>
        <p className="mt-1 text-[14px] leading-relaxed text-text-muted">
          كل إجراء غيّر شيئًا، ومن نفّذه ومتى. فتح الصفحات والقراءة لا يُسجَّلان
          — السجل للإجراءات وحدها.
        </p>
      </header>

      <div
        role="group"
        aria-label="تصفية حسب نوع الإجراء"
        className="flex max-w-full gap-1 self-start overflow-x-auto rounded-full bg-surface-alt p-1"
      >
        {[null, ...ADMIN_ACTIONS].map((option) => {
          const on = action === option;
          return (
            <button
              key={option ?? "all"}
              onClick={() => setAction(option)}
              aria-pressed={on}
              className={cn(
                "min-h-11 shrink-0 rounded-full px-4 text-[13.5px] font-semibold transition-colors duration-150",
                on
                  ? "bg-accent-pressed text-white"
                  : "text-text-muted hover:text-text",
              )}
            >
              {option === null ? "الكل" : actionFilterLabel(option)}
            </button>
          );
        })}
      </div>

      {entries.loading ? (
        <Loading />
      ) : entries.error ? (
        <ErrorNote message={entries.error.message} onRetry={entries.reload} />
      ) : (
        <>
          <AuditList
            entries={rows}
            emptyMessage={
              action === null
                ? "لا توجد إجراءات إدارية بعد. أول إضافة مدرب ستظهر هنا."
                : "لا توجد إجراءات من هذا النوع."
            }
          />

          {rows.length >= ADMIN_AUDIT_PAGE_SIZE && (
            <p className="text-[12.5px] text-text-faint">
              يُعرض آخر <Num>{ADMIN_AUDIT_PAGE_SIZE}</Num> إجراء. استخدم التصفية
              أعلاه للوصول إلى ما قبلها.
            </p>
          )}
        </>
      )}
    </div>
  );
}
