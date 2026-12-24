'use client';

import {
  ApiRoutes,
  type CheckInAnswerView,
  type CheckInSeriesView,
  type ClientCheckInHistoryView,
} from '@wizzapp/shared';
import { useState } from 'react';
import { Num } from '@/components/ui/Num';
import { cn } from '@/components/ui/cn';
import { api } from '@/lib/api';
import { geometryOf } from '@/lib/checkinSeries';
import { scheduleLabel } from '@/lib/checkins';
import { shortDate } from '@/lib/format';
import { palette } from '@/lib/palette';
import { useApi } from '@/lib/useApi';

/**
 * What this trainee's check-ins have produced.
 *
 * Grouped by check-in rather than ordered by date: a trainee on a daily mood
 * question and a fortnightly set of measurements has two histories that share
 * a person and nothing else, and interleaving them would make neither
 * readable.
 *
 * Each check-in leads with its numbers — every numeric question as its own
 * sparkline — and then the submissions themselves, newest first. That order
 * is the trainer's question order: "is the waist going down" comes before
 * "what did they say on the 14th".
 */
export function ClientCheckInResults({ clientId }: { clientId: string }) {
  const history = useApi<ClientCheckInHistoryView[]>(
    (signal) =>
      api.get<ClientCheckInHistoryView[]>(
        ApiRoutes.checkInAssignments.history(clientId),
        undefined,
        signal,
      ),
    [clientId],
  );

  if (history.loading) {
    return <p className="text-[13px] text-text-muted">جارٍ التحميل…</p>;
  }

  const rows = history.data ?? [];
  if (rows.length === 0) {
    return (
      <section className="rounded-[16px] bg-surface p-6">
        <p className="text-[14px] leading-7 text-text-muted">
          لا متابعة مُسنَدة إلى هذا المتدرب بعد. أسنِد له واحدة من الأعلى، وستظهر
          إجاباتها هنا.
        </p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {rows.map((entry) => (
        <CheckInCard key={entry.formId} entry={entry} />
      ))}
    </div>
  );
}

function CheckInCard({ entry }: { entry: ClientCheckInHistoryView }) {
  // Collapsed past the first few, because a daily check-in is a hundred rows
  // and a trainer opening a profile wants the last one, not all of them.
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? entry.entries : entry.entries.slice(0, 3);
  const hidden = entry.entries.length - visible.length;

  return (
    <section className="flex flex-col gap-4 rounded-[16px] bg-surface p-5">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
        <h3 className="text-[17px] font-bold text-text">{entry.title}</h3>
        <p className="text-[12.5px] text-text-muted">
          {scheduleLabel(entry.schedule)}
          {!entry.isActive && ' · موقوفة'}
        </p>
      </header>

      {entry.series.length > 0 && (
        <div className="flex flex-col gap-4">
          {entry.series.map((line) => (
            <Series key={line.questionId} series={line} />
          ))}
        </div>
      )}

      {entry.entries.length === 0 ? (
        <p className="text-[13.5px] text-text-muted">لم يُسلّم هذه المتابعة بعد.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {visible.map((submission) => (
            <article key={submission.periodStart} className="flex flex-col gap-2">
              <p className="text-[12.5px] font-semibold text-text-faint">
                {/* The period, not the moment it was filed: a fortnightly
                    check-in answered three days late still belongs to its
                    own fortnight, and dating it by the submission would put
                    two cycles on the same week. */}
                {shortDate(submission.periodStart)}
              </p>
              <dl className="flex flex-col gap-2">
                {submission.answers.map((answer) => (
                  <div key={answer.questionId} className="flex flex-col gap-0.5">
                    <dt className="text-[13px] text-text-muted">{answer.prompt}</dt>
                    <dd className="text-[15px] leading-relaxed text-text">
                      <AnswerValue answer={answer} />
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}

          {hidden > 0 && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="self-start text-[13px] font-semibold text-accent hover:text-accent-hover"
            >
              أظهر <Num>{hidden}</Num> أقدم
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * One numeric question across every submission.
 *
 * The line is scaled to its own range — see `geometryOf` — so the figures
 * either side of it are not decoration: they are the only absolute reading
 * on the chart.
 */
function Series({ series }: { series: CheckInSeriesView }) {
  const geometry = geometryOf(series);
  if (!geometry) return null;

  const unit = series.unit ? ` ${series.unit}` : '';
  const { delta } = geometry;

  return (
    <div className="flex flex-col gap-1.5 rounded-[12px] bg-surface-alt p-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[13.5px] font-semibold text-text">{series.prompt}</p>
        {delta !== null && delta !== 0 && (
          <p
            className={cn(
              'text-[12.5px] font-semibold',
              // Neither direction is "good": a waist going down and a lift
              // going up are both progress, and the app cannot tell which
              // question it is looking at. So the arrow states the direction
              // and the colour stays neutral.
              'text-text-muted',
            )}
          >
            {delta > 0 ? '▲' : '▼'} <Num>{Math.abs(delta)}</Num>
            {unit}
          </p>
        )}
      </div>

      <svg
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        className="h-auto w-full overflow-visible"
        style={{ direction: 'ltr' }}
        role="img"
        aria-label={
          geometry.dots.length > 1
            ? `${series.prompt}: من ${geometry.first}${unit} إلى ${geometry.last}${unit} عبر ${geometry.dots.length} قياسات`
            : `${series.prompt}: قياس واحد، ${geometry.last}${unit}`
        }
      >
        {geometry.dots.length > 1 && (
          <polyline
            points={geometry.polyline}
            fill="none"
            stroke={palette.accent}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {geometry.dots.map((dot) => (
          <circle
            key={dot.periodStart}
            cx={dot.x}
            cy={dot.y}
            r="3.5"
            fill={palette.surfaceAlt}
            stroke={palette.accent}
            strokeWidth="2"
          />
        ))}
      </svg>

      {/* One reading has no "from" and no "to": printing the same number at
          both ends only reads as a trend that isn't there. */}
      <div className="flex justify-between text-[12px] text-text-faint" dir="ltr">
        {geometry.dots.length > 1 ? (
          <>
            <span>
              <Num>{geometry.first}</Num>
              {unit}
            </span>
            <span>
              <Num>{geometry.last}</Num>
              {unit}
            </span>
          </>
        ) : (
          <span className="mx-auto">
            <Num>{geometry.last}</Num>
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

function AnswerValue({ answer }: { answer: CheckInAnswerView }) {
  if (!answer.answered) {
    return <span className="text-[14px] text-text-faint">تخطّاه</span>;
  }

  switch (answer.type) {
    case 'SCALE':
      return (
        <span className="font-bold">
          {/* A bare 4 does not say 4 out of what. */}
          <Num>{answer.number}</Num> من <Num>{answer.scaleMax}</Num>
        </span>
      );
    case 'NUMBER':
      return (
        <span className="font-bold">
          <Num>{answer.number}</Num>
        </span>
      );
    case 'TEXT':
      return <span className="whitespace-pre-wrap">{answer.text}</span>;
    default:
      return <span>{answer.choices.join('، ')}</span>;
  }
}
