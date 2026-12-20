'use client';

import { ApiRoutes, type WorkoutProgramView } from '@wizzapp/shared';
import { useMemo } from 'react';
import { EmptyState, ErrorNote, Loading } from '@/components/ui/Feedback';
import { Num } from '@/components/ui/Num';
import { api } from '@/lib/api';
import { decimal, relativeDay, signed } from '@/lib/format';
import { useApi } from '@/lib/useApi';
import { workoutHistory } from '@/lib/workoutHistory';

/** What the client actually lifted, session by session, against the plan. */
export function ProfileWorkouts({ clientId }: { clientId: string }) {
  const programs = useApi<WorkoutProgramView[]>(
    (signal) => api.get<WorkoutProgramView[]>(ApiRoutes.clients.programs(clientId), undefined, signal),
    [clientId],
  );
  const sessions = useMemo(() => workoutHistory(programs.data ?? []), [programs.data]);

  if (programs.loading) return <Loading />;
  if (programs.error) {
    return <ErrorNote message={programs.error.message} onRetry={programs.reload} />;
  }
  if (sessions.length === 0) {
    return (
      <EmptyState
        title="لا توجد تمارين مسجّلة بعد"
        body="تظهر هنا أوزان المتدرب وتكراراته فور أن يسجّل تمرينًا من تطبيقه."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {sessions.map((session) => (
        <section key={session.date} className="rounded-[16px] bg-surface p-5">
          <h3 className="flex flex-wrap items-baseline gap-x-3 pb-2">
            <span className="font-[family-name:var(--font-display)] text-[19px] font-bold">
              {session.dayLabels.join(' + ')}
            </span>
            <span className="text-[13.5px] text-text-muted">{relativeDay(session.date)}</span>
          </h3>
          <ul>
            {session.entries.map((entry) => (
              <li
                key={`${session.date}-${entry.exercise}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-soft py-3 text-[14.5px]"
              >
                <span className="min-w-[160px] flex-1">
                  <span className="block font-semibold">{entry.exercise}</span>
                  <span className="text-[12.5px] text-text-muted">
                    المطلوب <Num>{`${entry.plannedSets} × ${entry.reps}`}</Num>
                  </span>
                </span>
                <Result entry={entry} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-[12.5px] text-text-faint">
        تظهر آخر <Num>10</Num> تسجيلات لكل تمرين. التغيّر محسوب من آخر مرة سُجّل فيها وزن لنفس
        التمرين.
      </p>
    </div>
  );
}

function Result({ entry }: { entry: ReturnType<typeof workoutHistory>[number]['entries'][number] }) {
  const done = entry.sets.filter((set) => set.actualWeightKg !== null || set.actualReps !== null);

  if (done.length === 0) {
    return <span className="text-[13.5px] text-text-muted">تم، بدون أرقام</span>;
  }

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
      {/* Every set, in order. Three chips reading 10 · 9 · 9 say what one
          averaged number cannot: where the session ran out. */}
      {done.map((set) => (
        <span
          key={set.id}
          className="rounded-[9px] bg-surface-alt px-2.5 py-1 text-[13px] font-semibold"
          title={`الجولة ${set.setNumber}`}
        >
          {set.actualWeightKg !== null ? (
            <>
              <Num>{decimal(set.actualWeightKg)}</Num>
              <span className="text-[11.5px] text-text-muted"> كجم</span>
            </>
          ) : (
            <span className="text-[12.5px] text-text-muted">وزن الجسم</span>
          )}
          {set.actualReps !== null && (
            <>
              <span className="px-1 text-text-faint">×</span>
              <Num>{set.actualReps}</Num>
            </>
          )}
        </span>
      ))}

      {entry.deltaKg !== null && entry.deltaKg !== 0 && (
        // Neutral on purpose: a lighter bar is often the plan, not a setback.
        <span className="rounded-full bg-accent-tint px-2.5 py-1 text-[12.5px] font-semibold text-accent-tint-ink">
          <Num>{signed(entry.deltaKg)}</Num> كجم
        </span>
      )}
    </span>
  );
}
