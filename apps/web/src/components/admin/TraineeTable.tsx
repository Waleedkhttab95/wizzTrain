"use client";

import type { AdminTraineeRow } from "@wizzapp/shared";
import { useState } from "react";
import { ReassignDialog } from "@/components/admin/ReassignDialog";
import {
  STATE_TONES,
  TRAINEE_STATE_LABELS,
  lastSeenLabel,
  traineeState,
} from "@/components/admin/adminCopy";
import { Badge } from "@/components/ui/Feedback";
import { Num, formatNumber } from "@/components/ui/Num";
import { todayIso } from "@/lib/format";

/**
 * Trainees, with the coach they belong to.
 *
 * A table rather than cards: this is the one list in the product an operator
 * reads down a column of — "who is quiet", "who is on which coach" — and cards
 * make that scan impossible. It collapses to stacked blocks on a phone, which
 * is the honest way to put a six-column table on a 375px screen.
 *
 * The coach column is hidden when every row shares a coach, which is the case
 * on a coach's own page.
 */
export function TraineeTable({
  trainees,
  emptyMessage,
  showCoach = false,
  onChanged,
}: {
  trainees: AdminTraineeRow[];
  emptyMessage: string;
  showCoach?: boolean;
  onChanged: () => void;
}) {
  const [moving, setMoving] = useState<AdminTraineeRow | null>(null);
  const today = todayIso();

  if (trainees.length === 0) {
    return (
      <p className="rounded-[14px] border border-dashed border-line px-5 py-10 text-center text-[14px] text-text-muted">
        {emptyMessage}
      </p>
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-[16px] border border-line-soft bg-surface">
        {/* Desktop: a real table. */}
        <table className="hidden w-full text-[14px] md:table">
          <thead>
            <tr className="border-b border-line-soft text-[12.5px] text-text-faint">
              <th scope="col" className="px-5 py-3 text-start font-semibold">
                المتدرب
              </th>
              {showCoach && (
                <th scope="col" className="px-5 py-3 text-start font-semibold">
                  المدرب
                </th>
              )}
              <th scope="col" className="px-5 py-3 text-start font-semibold">
                الحالة
              </th>
              <th scope="col" className="px-5 py-3 text-start font-semibold">
                آخر تسجيل
              </th>
              <th scope="col" className="px-5 py-3 text-start font-semibold">
                أيام الأسبوع
              </th>
              <th scope="col" className="px-5 py-3 text-start font-semibold">
                <span className="sr-only">إجراءات</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {trainees.map((trainee) => {
              const state = traineeState(trainee);
              return (
                <tr
                  key={trainee.id}
                  className="border-b border-line-soft last:border-0"
                >
                  <td className="px-5 py-3.5">
                    <p className="font-semibold">{trainee.name}</p>
                    <p
                      dir="ltr"
                      className="text-start text-[12.5px] text-text-faint"
                    >
                      {trainee.email}
                    </p>
                  </td>
                  {showCoach && (
                    <td className="px-5 py-3.5">{trainee.coachName}</td>
                  )}
                  <td className="px-5 py-3.5">
                    <Badge tone={STATE_TONES[state]}>
                      {TRAINEE_STATE_LABELS[state]}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-[13.5px] text-text-muted">
                    {lastSeenLabel(trainee.lastLogDate, today)}
                  </td>
                  <td className="px-5 py-3.5">
                    <Num className="font-semibold">
                      {`${formatNumber(trainee.daysLoggedThisWeek)} / 7`}
                    </Num>
                  </td>
                  <td className="px-5 py-3.5 text-end">
                    <button
                      type="button"
                      onClick={() => setMoving(trainee)}
                      className="min-h-10 rounded-full border border-border px-4 text-[13px] font-semibold whitespace-nowrap transition-colors hover:bg-surface-alt"
                    >
                      نقل إلى مدرب آخر
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Phone: the same rows, stacked. */}
        <ul className="md:hidden">
          {trainees.map((trainee) => {
            const state = traineeState(trainee);
            return (
              <li
                key={trainee.id}
                className="flex flex-col gap-2 border-b border-line-soft px-5 py-4 last:border-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{trainee.name}</p>
                    <p
                      dir="ltr"
                      className="truncate text-start text-[12.5px] text-text-faint"
                    >
                      {trainee.email}
                    </p>
                  </div>
                  <Badge tone={STATE_TONES[state]}>
                    {TRAINEE_STATE_LABELS[state]}
                  </Badge>
                </div>

                <p className="text-[13px] text-text-muted">
                  {showCoach && <>مدربه {trainee.coachName} · </>}
                  {lastSeenLabel(trainee.lastLogDate, today)} ·{" "}
                  <Num>{`${formatNumber(trainee.daysLoggedThisWeek)} / 7`}</Num>
                </p>

                <button
                  type="button"
                  onClick={() => setMoving(trainee)}
                  className="min-h-11 self-start rounded-full border border-border px-4 text-[13px] font-semibold transition-colors hover:bg-surface-alt"
                >
                  نقل إلى مدرب آخر
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <ReassignDialog
        trainee={moving}
        onClose={() => setMoving(null)}
        onMoved={() => {
          setMoving(null);
          onChanged();
        }}
      />
    </>
  );
}
