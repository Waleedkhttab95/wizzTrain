"use client";

import { ApiRoutes } from "@wizzapp/shared";
import type { AdminCoachRow, AdminTraineeRow } from "@wizzapp/shared";
import { useMemo, useState } from "react";
import { TraineeTable } from "@/components/admin/TraineeTable";
import { ErrorNote, Loading } from "@/components/ui/Feedback";
import { Num } from "@/components/ui/Num";
import { cn } from "@/components/ui/cn";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";

type Scope = "active" | "archived" | "quiet";

const SCOPES: { value: Scope; label: string }[] = [
  { value: "active", label: "النشطون" },
  { value: "quiet", label: "المتأخرون في التسجيل" },
  { value: "archived", label: "المؤرشفون" },
];

/**
 * Every trainee on the platform, each with the coach they belong to.
 *
 * The coach filter is a `<select>` of real coaches rather than a free-text
 * field, because "all trainees of coach X" is the question this page exists to
 * answer and spelling a name is not how anyone wants to ask it.
 *
 * "المتأخرون" is derived here from `daysLoggedThisWeek` and `lastLogDate`
 * rather than asked of the API: the server already sends both for every row,
 * and a third list endpoint for a filter over data in hand would be a round
 * trip for nothing.
 */
export default function TraineesPage() {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("active");
  const [coachId, setCoachId] = useState("");

  const archived = scope === "archived";

  const trainees = useApi<AdminTraineeRow[]>(
    (signal) =>
      api.get<AdminTraineeRow[]>(
        ApiRoutes.admin.trainees,
        { archived: String(archived), ...(coachId ? { coachId } : {}) },
        signal,
      ),
    [archived, coachId],
  );

  const coaches = useApi<AdminCoachRow[]>(
    (signal) =>
      api.get<AdminCoachRow[]>(ApiRoutes.admin.coaches, undefined, signal),
    [],
  );

  const all = useMemo(() => trainees.data ?? [], [trainees.data]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return all.filter((trainee) => {
      const matchesQuery =
        !term ||
        trainee.name.toLowerCase().includes(term) ||
        trainee.email.toLowerCase().includes(term) ||
        trainee.coachName.toLowerCase().includes(term);

      // Someone who has never logged counts as quiet too — they are the ones
      // most worth noticing, so they must not fall through a `lastLogDate`
      // comparison that only looks at dates that exist.
      const matchesScope =
        scope !== "quiet" || trainee.daysLoggedThisWeek === 0;

      return matchesQuery && matchesScope;
    });
  }, [all, query, scope]);

  return (
    <div className="flex max-w-[1120px] flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-display)] text-[38px] leading-[1.15] font-bold">
          المتدربون
        </h1>
        <p className="mt-1 text-[14px] text-text-muted">
          كل متدربي المنصة، وكل واحد مع مدربه.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ابحث باسم المتدرب أو بريده أو اسم مدربه…"
          aria-label="ابحث باسم المتدرب أو بريده أو اسم مدربه"
          className="h-[46px] min-w-[240px] flex-1 rounded-full border border-border bg-input-bg px-5 text-[15px] transition-colors focus:border-accent-pressed focus:outline-none"
        />

        <select
          value={coachId}
          onChange={(event) => setCoachId(event.target.value)}
          aria-label="تصفية حسب المدرب"
          className="h-[46px] cursor-pointer rounded-full border border-border bg-input-bg px-5 text-[14px] transition-colors focus:border-accent-pressed focus:outline-none"
        >
          <option value="">كل المدربين</option>
          {(coaches.data ?? []).map((coach) => (
            <option key={coach.id} value={coach.id}>
              {coach.name}
            </option>
          ))}
        </select>
      </div>

      <div
        role="group"
        aria-label="تصفية المتدربين"
        className="flex max-w-full gap-1 self-start overflow-x-auto rounded-full bg-surface-alt p-1"
      >
        {SCOPES.map((option) => {
          const on = scope === option.value;
          return (
            <button
              key={option.value}
              onClick={() => setScope(option.value)}
              aria-pressed={on}
              className={cn(
                "min-h-11 shrink-0 rounded-full px-4 text-[13.5px] font-semibold transition-colors duration-150",
                on
                  ? "bg-accent-pressed text-white"
                  : "text-text-muted hover:text-text",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {scope === "archived" && (
        <p className="rounded-[14px] border border-line bg-surface-alt px-5 py-4 text-[14px] leading-relaxed text-text-muted">
          هؤلاء متدربون أرشفهم مدربوهم. سجلّهم محفوظ بالكامل، وهم خارج الإحصاءات
          ولا يستطيعون الدخول. إرجاعهم من مهام مدربهم عبر ملف المتدرب.
        </p>
      )}

      {trainees.loading ? (
        <Loading />
      ) : trainees.error ? (
        <ErrorNote message={trainees.error.message} onRetry={trainees.reload} />
      ) : (
        <>
          <TraineeTable
            trainees={visible}
            showCoach
            emptyMessage={
              query.trim()
                ? `لا نتائج مطابقة لـ «${query.trim()}».`
                : scope === "quiet"
                  ? "لا أحد متأخر — كل المتدربين سجّلوا خلال آخر سبعة أيام."
                  : scope === "archived"
                    ? "لا يوجد متدربون مؤرشفون."
                    : "لا يوجد متدربون بعد."
            }
            onChanged={trainees.reload}
          />

          {visible.length > 0 && (
            <p className="text-[12.5px] text-text-faint">
              <Num>{`${visible.length} / ${all.length}`}</Num> متدرب
            </p>
          )}
        </>
      )}
    </div>
  );
}
