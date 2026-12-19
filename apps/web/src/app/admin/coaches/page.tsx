"use client";

import { ApiRoutes } from "@wizzapp/shared";
import type { AdminCoachRow } from "@wizzapp/shared";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import {
  COACH_STATE_LABELS,
  STATE_TONES,
  coachState,
} from "@/components/admin/adminCopy";
import {
  Badge,
  EmptyState,
  ErrorNote,
  Loading,
} from "@/components/ui/Feedback";
import { Num, formatNumber } from "@/components/ui/Num";
import { cn } from "@/components/ui/cn";
import { api } from "@/lib/api";
import { longDate } from "@/lib/format";
import { useApi } from "@/lib/useApi";

/**
 * Every coach on the platform.
 *
 * Suspended coaches are a *different list*, not a filter, because the API
 * treats them that way — the live list genuinely does not contain them, and
 * pretending otherwise in the UI would mean a search that quietly misses the
 * account somebody is looking for. The tab lives in the address so the
 * dashboard can link straight at either one.
 */
export default function CoachesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CoachList />
    </Suspense>
  );
}

function CoachList() {
  const router = useRouter();
  const showSuspended = useSearchParams().get("state") === "suspended";
  const [query, setQuery] = useState("");

  const coaches = useApi<AdminCoachRow[]>(
    (signal) =>
      api.get<AdminCoachRow[]>(
        ApiRoutes.admin.coaches,
        showSuspended ? { deactivated: "true" } : undefined,
        signal,
      ),
    [showSuspended],
  );

  const all = useMemo(() => coaches.data ?? [], [coaches.data]);

  // The API searches too, but a single platform's coach list is small enough
  // to narrow in the browser as they type — one round trip, live filtering.
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return all;
    return all.filter(
      (coach) =>
        coach.name.toLowerCase().includes(term) ||
        coach.email.toLowerCase().includes(term),
    );
  }, [all, query]);

  const setTab = (suspended: boolean) =>
    router.replace(
      suspended ? "/admin/coaches?state=suspended" : "/admin/coaches",
      {
        scroll: false,
      },
    );

  return (
    <div className="flex max-w-[1120px] flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-[family-name:var(--font-display)] text-[38px] leading-[1.15] font-bold">
          المدربون
        </h1>
        <Link
          href="/admin/coaches/new"
          className="flex h-[50px] items-center rounded-full bg-accent px-6 font-[family-name:var(--font-display)] text-[17px] font-bold text-accent-ink shadow-[0_10px_24px_-12px_rgba(11,16,51,.45)] transition-colors duration-150 hover:bg-accent-hover"
        >
          + إضافة مدرب
        </Link>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ابحث بالاسم أو البريد…"
          aria-label="ابحث بالاسم أو البريد"
          className="h-[46px] min-w-[220px] flex-1 rounded-full border border-border bg-input-bg px-5 text-[15px] transition-colors focus:border-accent-pressed focus:outline-none"
        />

        <div
          role="group"
          aria-label="حالة الحساب"
          className="flex gap-1 rounded-full bg-surface-alt p-1"
        >
          {[
            { label: "النشطون", suspended: false },
            { label: "الموقوفون", suspended: true },
          ].map((option) => {
            const on = showSuspended === option.suspended;
            return (
              <button
                key={option.label}
                onClick={() => setTab(option.suspended)}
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
      </div>

      {showSuspended && (
        <p className="rounded-[14px] border border-line bg-surface-alt px-5 py-4 text-[14px] leading-relaxed text-text-muted">
          هؤلاء مدربون موقوفون. حساباتهم وبرامجهم ومتدربوهم محفوظون بالكامل،
          لكنهم لا يستطيعون الدخول إلى التطبيق. افتح ملف أي منهم لإعادة تفعيله.
        </p>
      )}

      {coaches.loading ? (
        <Loading />
      ) : coaches.error ? (
        <ErrorNote message={coaches.error.message} onRetry={coaches.reload} />
      ) : all.length === 0 ? (
        <EmptyState
          title={
            showSuspended ? "لا يوجد مدربون موقوفون" : "لا يوجد مدربون بعد"
          }
          body={
            showSuspended
              ? "كل المدربين على المنصة نشطون."
              : "أضف أول مدرب — يصله رابط يختار فيه كلمة مروره بنفسه."
          }
          action={
            showSuspended ? (
              <button
                type="button"
                onClick={() => setTab(false)}
                className="flex h-[46px] items-center rounded-full bg-accent-pressed px-5 font-[family-name:var(--font-display)] text-[16px] font-bold text-white transition-colors hover:bg-brand-ink"
              >
                رجوع إلى النشطين
              </button>
            ) : (
              <Link
                href="/admin/coaches/new"
                className="flex h-[46px] items-center rounded-full bg-accent-pressed px-5 font-[family-name:var(--font-display)] text-[16px] font-bold text-white transition-colors hover:bg-brand-ink"
              >
                إضافة أول مدرب
              </Link>
            )
          }
        />
      ) : visible.length === 0 ? (
        <p className="py-12 text-center text-[14px] text-text-muted">
          لا نتائج مطابقة لـ &laquo;{query.trim()}&raquo;.
        </p>
      ) : (
        <>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
            {visible.map((coach) => (
              <CoachCard key={coach.id} coach={coach} />
            ))}
          </div>
          <p className="text-[12.5px] text-text-faint">
            <Num>{`${visible.length} / ${all.length}`}</Num> مدرب
          </p>
        </>
      )}
    </div>
  );
}

function CoachCard({ coach }: { coach: AdminCoachRow }) {
  const state = coachState(coach);

  return (
    <Link
      href={`/admin/coaches/${coach.id}`}
      className="flex flex-col gap-3 rounded-[16px] border border-line-soft bg-surface p-5 transition-colors hover:border-border"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-[family-name:var(--font-display)] text-[19px] font-bold">
            {coach.name}
          </p>
          <p
            dir="ltr"
            className="truncate text-start text-[12.5px] text-text-faint"
          >
            {coach.email}
          </p>
        </div>
        <Badge tone={STATE_TONES[state]}>{COACH_STATE_LABELS[state]}</Badge>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[13px] text-text-muted">
        <span>
          <Num className="font-bold text-text">
            {formatNumber(coach.traineeCount)}
          </Num>{" "}
          متدرب نشط
        </span>
        {coach.archivedTraineeCount > 0 && (
          <span>
            <Num>{formatNumber(coach.archivedTraineeCount)}</Num> مؤرشف
          </span>
        )}
      </div>

      <p className="text-[12.5px] text-text-faint">
        {coach.deactivatedAt
          ? `أوقف في ${longDate(coach.deactivatedAt.slice(0, 10))}`
          : `انضم في ${longDate(coach.createdAt.slice(0, 10))}`}
      </p>
    </Link>
  );
}
