'use client';

import {
  ApiRoutes,
  WEEK_START_DAY,
  type TrainerSettingsView,
  type WorkoutProgramView,
} from '@wizzapp/shared';
import { useMemo, useState } from 'react';
import { EmptyState, ErrorNote, Loading } from '@/components/ui/Feedback';
import { Num } from '@/components/ui/Num';
import { api } from '@/lib/api';
import { decimal, shortDate, signed } from '@/lib/format';
import { weekMathFor } from '@/lib/trainerWeek';
import { useApi } from '@/lib/useApi';
import { DEFAULT_WEEKS, type MatrixCell, workoutMatrix } from '@/lib/workoutMatrix';

/**
 * What the client lifted, as the sheet a coach actually keeps.
 *
 * A row per exercise, a column per week. This replaced a list of sessions
 * newest-first, which answered "what happened on the 22nd" — but the question
 * a coach opens this tab to ask is "is the bench going up", and that is read
 * across a row. Comparing two weeks in the old view meant scrolling between
 * date blocks and diffing chips by eye.
 */
export function ProfileWorkouts({ clientId }: { clientId: string }) {
  const [all, setAll] = useState(false);

  const programs = useApi<WorkoutProgramView[]>(
    (signal) => api.get<WorkoutProgramView[]>(ApiRoutes.clients.programs(clientId), undefined, signal),
    [clientId],
  );

  // The columns are the trainer's own weeks. Asking the server for ISO weeks
  // while the trainer's week starts on Saturday would label every column with
  // the wrong seven days — see `lib/trainerWeek.ts`.
  const settings = useApi<TrainerSettingsView>(
    (signal) => api.get<TrainerSettingsView>(ApiRoutes.trainerSettings.get, {}, signal),
    [],
  );

  const matrix = useMemo(
    () =>
      workoutMatrix(
        programs.data ?? [],
        weekMathFor(settings.data?.weekStartDay ?? WEEK_START_DAY),
        all ? Number.MAX_SAFE_INTEGER : DEFAULT_WEEKS,
      ),
    [programs.data, settings.data, all],
  );

  if (programs.loading) return <Loading />;
  if (programs.error) {
    return <ErrorNote message={programs.error.message} onRetry={programs.reload} />;
  }
  if (matrix.blocks.length === 0) {
    return (
      <EmptyState
        title="لا توجد تمارين مسجّلة بعد"
        body="تظهر هنا أوزان المتدرب وتكراراته فور أن يسجّل تمرينًا من تطبيقه."
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* `min-w-0` on each section is load-bearing: a flex child defaults to
          `min-width:auto`, so without it the section refuses to shrink below
          the table's full width, the inner `overflow-x-auto` never gets to
          clip, and a trainee with many weeks drags the whole page sideways
          on a phone. */}
      {matrix.blocks.map((block) => (
        <section key={block.dayLabel} className="min-w-0 rounded-[16px] bg-surface p-4 sm:p-5">
          <h3 className="pb-3 font-[family-name:var(--font-display)] text-[19px] font-bold">
            {block.dayLabel}
          </h3>

          {/* The sheet scrolls sideways rather than wrapping: a row that wraps
              is no longer a row, and reading one exercise across its weeks is
              the whole point. The name column stays put while it scrolls. */}
          <div className="-mx-4 min-w-0 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
            {/* `w-auto`, not `w-full`: a trainee with two weeks on record would
                otherwise have those two columns stretched across the card with a
                gap between the name and its own numbers. The sheet hugs its
                content and grows leftward as weeks accumulate. */}
            <table className="w-auto border-collapse text-[14px]">
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="sticky end-0 z-10 bg-surface pb-2 pe-3 text-start align-bottom text-[12.5px] font-semibold text-text-muted"
                  >
                    التمرين
                  </th>
                  {matrix.weekStarts.map((start, index) => (
                    <th
                      key={matrix.weeks[index]}
                      scope="col"
                      className="min-w-[84px] px-1 pb-2 text-center align-bottom font-semibold"
                    >
                      <span className="block text-[12.5px] text-text-muted">
                        الأسبوع <Num>{index + 1}</Num>
                      </span>
                      <span className="block pt-0.5 text-[11.5px] text-text-faint">
                        <Num>{shortDate(start)}</Num>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row) => (
                  <tr key={row.exercise} className="border-t border-line-soft">
                    <th
                      scope="row"
                      className="sticky end-0 z-10 max-w-[190px] bg-surface py-2.5 pe-3 text-start font-normal"
                    >
                      <span className="block text-[14px] font-semibold">{row.exercise}</span>
                      <span className="block text-[11.5px] text-text-faint">
                        المطلوب <Num>{`${row.plannedSets} × ${row.plannedReps}`}</Num>
                      </span>
                    </th>
                    {row.cells.map((cell, index) => (
                      <td key={matrix.weeks[index]} className="px-1 py-2.5 text-center">
                        <Cell cell={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12.5px] text-text-faint">
          وزن الأسبوع هو أثقل جولة سُجّلت فيه، والعدات تحتها جولةً جولة. الفرق محسوب من آخر
          أسبوع حُمل فيه وزن، لا من العمود المجاور.
        </p>
        {(matrix.hiddenWeeks > 0 || all) && (
          <button
            onClick={() => setAll((on) => !on)}
            className="min-h-11 shrink-0 rounded-full border border-border bg-surface px-4 text-[13.5px] font-semibold text-text-2 transition-colors hover:border-accent-tint-3"
          >
            {all ? (
              <>
                أظهر آخر <Num>{DEFAULT_WEEKS}</Num> أسابيع
              </>
            ) : (
              <>
                أظهر كل الأسابيع (<Num>{matrix.hiddenWeeks}</Num> مخفية)
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

function Cell({ cell }: { cell: MatrixCell | null }) {
  // An untrained week is left blank. A dash or a zero would read as a
  // measurement; empty reads as what it is.
  if (cell === null) return <span className="text-text-faint">·</span>;

  const reps = cell.reps.filter((count): count is number => count !== null);

  return (
    <span
      className="inline-flex flex-col items-center gap-0.5"
      title={`${shortDate(cell.date)}${cell.repeated ? ' — آخر جلسة في هذا الأسبوع' : ''}`}
    >
      {/* The weight sits alone on its line and stays centred. It is the line
          the eye runs down a column, so nothing variable-width may share it —
          a change badge beside it shifts every number it is attached to, and
          the column stops reading as a column. */}
      <span className="text-[15px] font-bold tabular-nums">
        {cell.weightKg === null ? (
          <span className="text-[12.5px] font-semibold text-text-muted">وزن الجسم</span>
        ) : (
          <Num>{decimal(cell.weightKg)}</Num>
        )}
      </span>
      <span className="inline-flex items-center gap-1 text-[12px]">
        {reps.length > 0 && (
          <span className="text-text-muted tabular-nums" dir="ltr">
            {reps.join('/')}
          </span>
        )}
        {cell.deltaKg !== null && cell.deltaKg !== 0 && (
          // Neutral on purpose: a lighter week is often the plan — a deload —
          // not a setback, and this view cannot tell which.
          <span className="rounded-full bg-accent-tint px-1.5 text-[11px] font-semibold text-accent-tint-ink tabular-nums">
            <Num>{signed(cell.deltaKg)}</Num>
          </span>
        )}
      </span>
    </span>
  );
}
