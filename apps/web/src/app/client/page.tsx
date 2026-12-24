'use client';

import type {
  ClientSelfView,
  DailyLogView,
  NutritionPlanView,
  WorkoutProgramView,
} from '@wizzapp/shared';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ErrorNote, Loading } from '@/components/ui/Feedback';
import { Num } from '@/components/ui/Num';
import { ApiError, api } from '@/lib/api';
import { addDaysIso, counted, decimal, initials, longDate, num, todayIso } from '@/lib/format';
import { isFinished } from '@/lib/finishedLogs';
import { fieldsFor, progressOf, resumeStep, seedValues } from '@/lib/logWizard';
import { computeStreak, logFor } from '@/lib/streak';
import { useApi } from '@/lib/useApi';
import { movedTowardGoal } from '@/lib/weightProgress';
import { doneToday, suggestedDay } from '@/lib/workoutDay';
import { palette } from '@/lib/palette';
import { AccountMenu } from '@/components/client/AccountMenu';
import { PendingCheckIns } from '@/components/client/PendingCheckIns';

export default function HomePage() {
  const today = todayIso();

  const me = useApi<ClientSelfView>((signal) => api.get<ClientSelfView>('/me', undefined, signal), []);

  const logs = useApi<DailyLogView[]>(
    (signal) =>
      api.get<DailyLogView[]>('/daily-logs/me', { from: addDaysIso(today, -13), to: today }, signal),
    [today],
  );

  const program = useApi<WorkoutProgramView | null>(
    (signal) =>
      api
        .get<WorkoutProgramView>('/programs/active', undefined, signal)
        .catch((error: unknown) => {
          // No program yet is an empty state, not a failure.
          if (error instanceof ApiError && error.isNotFound) return null;
          throw error;
        }),
    [],
  );

  const plan = useApi<NutritionPlanView | null>(
    (signal) =>
      api.get<NutritionPlanView>('/nutrition-plan/active', undefined, signal).catch(() => null),
    [],
  );

  const streak = useMemo(() => computeStreak(logs.data ?? [], today), [logs.data, today]);
  const day = useMemo(() => (program.data ? suggestedDay(program.data) : null), [program.data]);
  const doneCount = day ? doneToday(day) : 0;

  // The trainee's own set of built-in questions, so "4 of 7 recorded" counts
  // what they were actually asked rather than all ten.
  const fields = useMemo(() => fieldsFor(me.data?.dailyFields), [me.data]);

  const todayLog = logFor(logs.data ?? [], today);
  const unfinished =
    todayLog !== null &&
    !isFinished(todayLog.id) &&
    resumeStep(seedValues(todayLog, fields), fields) > 0;
  const progress = todayLog && progressOf(todayLog, fields);

  const yesterday = addDaysIso(today, -1);
  const yesterdayLog = logFor(logs.data ?? [], yesterday);

  // Latest weight and how it moved since the reading before it.
  const weighIns = (logs.data ?? [])
    .filter((log) => log.weightKg !== null)
    .sort((a, b) => b.logDate.localeCompare(a.logDate));
  const latestWeight = weighIns[0]?.weightKg ?? null;
  const weightDelta =
    weighIns.length >= 2 ? (weighIns[0].weightKg as number) - (weighIns[1].weightKg as number) : null;

  const weightGood = movedTowardGoal(
    weighIns[1]?.weightKg ?? null,
    latestWeight,
    me.data?.goalWeightKg ?? null,
  );

  if (me.loading || logs.loading) return <Loading />;
  if (me.error) return <div className="p-5"><ErrorNote message={me.error.message} onRetry={me.reload} /></div>;

  return (
    <div className="flex flex-col gap-4 px-5 pt-[26px] pb-2 lg:mx-auto lg:w-full lg:max-w-[1000px] lg:gap-5 lg:px-6 lg:pt-9">
      <header className="flex items-center gap-3">
        <div className="flex-1">
          <p className="text-[13.5px] font-semibold text-text-muted">{longDate(today)}</p>
          <h1 className="font-[family-name:var(--font-display)] text-[30px] leading-[1.2] font-bold">
            {greeting()} {firstName(me.data?.name ?? '')}
          </h1>
        </div>
        {/* From lg up the same control sits in the shell's top bar instead,
            where every tab can reach it. */}
        <AccountMenu className="lg:hidden" />
      </header>

      {/* Above the daily log, because a weekly review has a deadline and the
          log does not — and it disappears entirely once there is none owed. */}
      <PendingCheckIns />

      {/* The day's single most important action. */}
      {streak.loggedToday ? (
        <div className="flex items-center gap-3.5 rounded-[16px] bg-good-ghost p-5">
          <div className="grid size-[46px] flex-none place-items-center rounded-full bg-good-ghost-3">
            <CheckIcon />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-[family-name:var(--font-display)] text-[20px] font-bold text-good-ink-strong">
              {unfinished ? 'بدأت تسجيل اليوم' : 'سجّلت اليوم، أحسنت'}
            </p>
            {unfinished && progress && (
              <p className="text-[13.5px] font-semibold text-good-ink">
                أدخلت <Num>{progress.answered}</Num> من <Num>{progress.total}</Num> أرقام
              </p>
            )}
            <p className="text-[13.5px] text-good-ink">
              {counted(streak.length, {
                one: 'يوم واحد متتابع',
                two: 'يومان متتابعان',
                few: '# أيام متتابعة',
                many: '# يومًا متتابعًا',
              })}{' '}
              بدون انقطاع
            </p>
          </div>
          <Link href="/client/log" className="flex min-h-11 items-center px-3 text-[13.5px] font-bold text-accent-pressed">
            {unfinished ? 'أكمِل' : 'تعديل'}
          </Link>
        </div>
      ) : (
        <Link
          href="/client/log"
          /* A whole card of solid accent was a lamp on an ink page. The
             panel steps down to the accent's tint and the badge keeps the
             full-strength colour, so the card is still the loudest thing on
             the screen without being the brightest. */
          className="flex items-center gap-3.5 rounded-[16px] border border-accent/35 bg-accent-tint p-5 transition-colors hover:border-accent/70 hover:bg-accent-tint-2"
        >
          <span className="grid size-[46px] flex-none place-items-center rounded-full bg-accent">
            <PlusIcon />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-[family-name:var(--font-display)] text-[21px] font-bold text-text">
              لم تسجّل اليوم بعد
            </span>
            <span className="block text-[13.5px] text-text-muted">دقيقة واحدة · 10 أرقام فقط</span>
          </span>
          <span className="text-[20px] text-accent">←</span>
        </Link>
      )}

      {/* Below lg this wrapper is just a column with the same gap; from lg up
          it turns the rest of the screen into a two-column board. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1.25fr_1fr] lg:items-start lg:gap-5">
        {/* Today's session */}
        {day ? (
        <section className="flex flex-col gap-3.5 rounded-[16px] bg-surface p-5 border border-line-soft">
          <div className="flex items-center justify-between gap-2.5">
            <span className="rounded-full bg-accent-tint px-3 py-1.5 text-[12.5px] font-bold text-accent-pressed">
              تمرين اليوم
            </span>
            <span className="text-[13px] text-text-muted">
              {counted(day.exercises.length, {
                one: 'تمرين واحد',
                two: 'تمرينان',
                few: '# تمارين',
                many: '# تمرينًا',
              })}
            </span>
          </div>
          <h2 className="font-[family-name:var(--font-display)] text-[26px] leading-[1.2] font-bold">
            {day.dayLabel}
          </h2>
          <div className="flex flex-wrap gap-2">
            {day.exercises.slice(0, 3).map((exercise) => (
              <span
                key={exercise.id}
                className="rounded-full bg-bg px-3.5 py-2 text-[13px] font-semibold text-text-muted"
              >
                {exercise.name}
              </span>
            ))}
          </div>
          <Link
            href="/client/workout"
            className="grid h-[54px] place-items-center rounded-full bg-accent font-[family-name:var(--font-display)] text-[19px] font-bold text-accent-ink transition-colors hover:bg-accent-hover"
          >
            {doneCount === 0
              ? 'ابدأ التمرين'
              : doneCount < (day?.exercises.length ?? 0)
                ? 'أكمِل التمرين'
                : 'أنهيت تمرين اليوم ✓'}
          </Link>
        </section>
        ) : (
          <section className="rounded-[16px] bg-surface p-5">
            <p className="text-[14px] leading-relaxed text-text-muted">
              مدربك لم يجهّز برنامجك بعد. سيصلك هنا فور أن ينتهي.
            </p>
          </section>
        )}

        <div className="flex flex-col gap-4 lg:gap-5">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-[16px] bg-surface p-4.5">
          <p className="text-[13px] font-semibold text-text-muted">آخر وزن</p>
          <p className="font-[family-name:var(--font-display)] text-[30px] font-bold">
            <Num>{latestWeight === null ? '—' : decimal(latestWeight)}</Num>
          </p>
          {weightDelta !== null && (
            // Only the figure goes inside the isolate. Pulling "كجم" in with
            // it puts the unit on the wrong side of the number.
            <p
              className={`text-[13px] font-bold ${weightGood === null ? 'text-text-muted' : weightGood ? 'text-good-strong' : 'text-warn'}`}
            >
              <Num>{`${weightDelta > 0 ? '+' : ''}${decimal(weightDelta)}`}</Num> كجم
            </p>
          )}
        </div>

        <div className="rounded-[16px] bg-surface-alt p-4.5">
          <p className="text-[13px] font-semibold text-text-muted">سعرات الأمس</p>
          <p className="font-[family-name:var(--font-display)] text-[30px] font-bold text-accent-tint-ink">
            <Num>{yesterdayLog?.caloriesActual === null || yesterdayLog === null ? '—' : num(yesterdayLog.caloriesActual)}</Num>
          </p>
          {yesterdayLog?.caloriesActual != null && plan.data && (
            <p className="text-[13px] font-bold text-text-muted">
              {yesterdayLog.caloriesActual <= plan.data.dailyCalories ? 'تحت الهدف بـ ' : 'فوق الهدف بـ '}
              <Num>{num(Math.abs(yesterdayLog.caloriesActual - plan.data.dailyCalories))}</Num>
            </p>
          )}
        </div>
      </div>

      {/* Coach note — the trainer's goal note, shown in their voice. */}
      {me.data?.goalNote && (
        <div className="flex items-center gap-3 rounded-[16px] bg-surface-alt p-4.5">
          <div className="grid size-10 flex-none place-items-center rounded-full bg-accent-tint text-[15px] font-bold text-accent-tint-ink">
            {initials(me.data.trainerName)}
          </div>
          <p className="min-w-0 flex-1 text-[13.5px] leading-relaxed text-text-2">
            «{me.data.goalNote}»
          </p>
        </div>
      )}
        </div>
      </div>
    </div>
  );
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'صباح الخير';
  if (hour < 17) return 'مساء الخير';
  return 'مساء الخير';
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}

function CheckIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={palette.successInk} strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12.5 9 17.5 20 6.5" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={palette.accentInk} strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
