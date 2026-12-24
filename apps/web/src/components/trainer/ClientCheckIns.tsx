'use client';

import {
  ApiRoutes,
  CHECKIN_INTERVAL_LIMITS,
  CHECKIN_MAX_DAY_OF_MONTH,
  type CheckInAssignmentView,
  type CheckInCadence,
  type CheckInFormView,
} from '@wizzapp/shared';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Num } from '@/components/ui/Num';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';
import { ApiError, api } from '@/lib/api';
import {
  CADENCE_OPTIONS,
  WEEK_DAYS,
  isAssignable,
  listForms,
  scheduleLabel,
} from '@/lib/checkins';
import { todayIso } from '@/lib/format';

/**
 * Which check-ins this trainee is asked for, and how often.
 *
 * Three things are tuned here, and all three are **per trainee**, which is
 * the point of the screen: a form may come round daily for one person and
 * fortnightly for another, a trainee may carry several at once, and a form
 * built for this trainee alone may be edited without touching anybody else.
 *
 * Assignment stays idempotent by (trainee, form), so re-assigning the same
 * form changes its schedule rather than filing a second check-in — which is
 * why there is no separate "edit" here, only assigning again.
 */
export function ClientCheckIns({ clientId }: { clientId: string }) {
  const { notify } = useToast();

  const [assignments, setAssignments] = useState<CheckInAssignmentView[] | null>(null);
  const [forms, setForms] = useState<CheckInFormView[]>([]);
  const [dialog, setDialog] = useState<{ editing: CheckInAssignmentView | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [nonce, setNonce] = useState(0);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get<CheckInAssignmentView[]>(
        ApiRoutes.checkInAssignments.forClient(clientId),
        {},
        controller.signal,
      )
      .then(setAssignments)
      .catch(() => {
        if (!controller.signal.aborted) setAssignments([]);
      });
    return () => controller.abort();
  }, [clientId, nonce]);

  useEffect(() => {
    const controller = new AbortController();
    // Scoped to this trainee: the shared templates plus the forms built for
    // them, and none of the forms built for anybody else.
    listForms(false, controller.signal, clientId)
      .then((rows) => setForms(rows.filter(isAssignable)))
      .catch(() => undefined);
    return () => controller.abort();
  }, [clientId, nonce]);

  async function unassign(formId: string) {
    setBusy(true);
    try {
      const result = await api.del<{ deactivated: boolean }>(
        ApiRoutes.checkInAssignments.one(clientId, formId),
      );
      notify(result.deactivated ? 'أُوقفت المتابعة — إجاباتها محفوظة' : 'أُزيلت المتابعة');
      reload();
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'تعذّر الإيقاف', 'bad');
    } finally {
      setBusy(false);
    }
  }

  /**
   * Copies a shared template onto this trainee so it can be tuned for them.
   *
   * Offered only on a template: a form that already belongs to this trainee
   * is theirs to edit directly, and copying it again would just leave two.
   */
  async function customize(assignment: CheckInAssignmentView) {
    setBusy(true);
    try {
      const copy = await api.post<CheckInFormView>(
        ApiRoutes.checkInForms.duplicate(assignment.formId),
        { clientId },
      );
      // Move the schedule onto the copy and retire the template's assignment,
      // so the trainee is asked once rather than twice.
      await api.put(ApiRoutes.checkInAssignments.forClient(clientId), {
        formId: copy.id,
        ...scheduleBody(assignment),
      });
      await api.del(ApiRoutes.checkInAssignments.one(clientId, assignment.formId));
      notify('نُسخ النموذج لهذا المتدرب — عدّله كما تشاء');
      reload();
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'تعذّر النسخ', 'bad');
    } finally {
      setBusy(false);
    }
  }

  const assignable = forms.filter(
    (form) => !assignments?.some((a) => a.formId === form.id && a.isActive),
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[16px] font-bold text-text">متابعات هذا المتدرب</h2>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy || assignable.length === 0}
          onClick={() => setDialog({ editing: null })}
        >
          + أضف متابعة
        </Button>
      </div>

      {assignments?.length === 0 && (
        <p className="text-[13px] text-text-muted">
          {forms.length === 0
            ? 'لا نموذج جاهز لديك — ابنِ واحدًا من «المتابعات».'
            : 'لم تُسنَد إليه متابعة بعد.'}
        </p>
      )}

      {assignments?.map((assignment) => (
        <div
          key={assignment.formId}
          className={cn(
            'flex items-center justify-between gap-3 rounded-[10px] bg-surface px-3 py-2',
            !assignment.isActive && 'opacity-60',
          )}
        >
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <span className="truncate text-[14px] text-text">{assignment.title}</span>
              {assignment.clientId && (
                <span className="flex-none rounded-full bg-accent-tint px-2 py-0.5 text-[11px] font-semibold text-accent-tint-ink">
                  خاص به
                </span>
              )}
            </span>
            <span className="block pt-0.5 text-[12px] text-text-muted">
              {assignment.isActive ? scheduleLabel(assignment.schedule) : 'موقوفة'}
              {assignment.isFormArchived && ' · النموذج مؤرشف'}
            </span>
          </span>

          {assignment.isActive && (
            <span className="flex flex-none gap-1">
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => setDialog({ editing: assignment })}
              >
                التكرار
              </Button>
              {!assignment.clientId && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  title="انسخ النموذج لهذا المتدرب حتى تعدّله دون أن يتأثر غيره"
                  onClick={() => void customize(assignment)}
                >
                  خصّصه
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => void unassign(assignment.formId)}
              >
                أوقف
              </Button>
            </span>
          )}
        </div>
      ))}

      {dialog && (
        <AssignDialog
          clientId={clientId}
          editing={dialog.editing}
          forms={dialog.editing ? forms : assignable}
          onClose={() => setDialog(null)}
          onAssigned={() => {
            setDialog(null);
            reload();
          }}
        />
      )}
    </section>
  );
}

/** An assignment's schedule back in the shape the API takes it. */
function scheduleBody(assignment: CheckInAssignmentView): Record<string, unknown> {
  const { schedule } = assignment;
  switch (schedule.cadence) {
    case 'DAILY':
      return { cadence: 'DAILY' };
    case 'WEEKLY':
      return { cadence: 'WEEKLY', dueDayOfWeek: schedule.dueDayOfWeek };
    case 'EVERY_N_DAYS':
      return {
        cadence: 'EVERY_N_DAYS',
        intervalDays: schedule.intervalDays,
        anchorDate: schedule.anchorDate,
      };
    case 'MONTHLY':
      return { cadence: 'MONTHLY', dueDayOfMonth: schedule.dueDayOfMonth };
  }
}

function AssignDialog({
  clientId,
  editing,
  forms,
  onClose,
  onAssigned,
}: {
  clientId: string;
  /** Set when changing the cadence of a check-in already assigned. */
  editing: CheckInAssignmentView | null;
  forms: CheckInFormView[];
  onClose: () => void;
  onAssigned: () => void;
}) {
  const { notify } = useToast();
  const existing = editing?.schedule;

  const [formId, setFormId] = useState(editing?.formId ?? '');
  const [cadence, setCadence] = useState<CheckInCadence>(existing?.cadence ?? 'WEEKLY');
  const [day, setDay] = useState(existing?.cadence === 'WEEKLY' ? existing.dueDayOfWeek : 7);
  const [interval, setInterval] = useState(
    existing?.cadence === 'EVERY_N_DAYS' ? String(existing.intervalDays) : '14',
  );
  const [anchor, setAnchor] = useState(
    existing?.cadence === 'EVERY_N_DAYS' ? existing.anchorDate : todayIso(),
  );
  const [dayOfMonth, setDayOfMonth] = useState(
    existing?.cadence === 'MONTHLY' ? String(existing.dueDayOfMonth) : '1',
  );
  const [busy, setBusy] = useState(false);

  const chosen = formId || forms[0]?.id || '';
  const hint = CADENCE_OPTIONS.find((option) => option.value === cadence)?.hint ?? '';

  async function assign() {
    if (!chosen) return;
    setBusy(true);
    try {
      await api.put(ApiRoutes.checkInAssignments.forClient(clientId), {
        formId: chosen,
        cadence,
        ...(cadence === 'WEEKLY' && { dueDayOfWeek: day }),
        ...(cadence === 'EVERY_N_DAYS' && {
          intervalDays: Number(interval),
          anchorDate: anchor,
        }),
        ...(cadence === 'MONTHLY' && { dueDayOfMonth: Number(dayOfMonth) }),
      });
      notify(editing ? 'حُدِّث التكرار' : 'تم الإسناد');
      onAssigned();
    } catch (caught) {
      notify(
        caught instanceof ApiError ? (caught.fieldMessages[0] ?? caught.message) : 'تعذّر الإسناد',
        'bad',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'تكرار المتابعة' : 'أسنِد متابعة'}
      footer={
        <div className="flex gap-2">
          <Button loading={busy} disabled={!chosen} onClick={() => void assign()}>
            {editing ? 'احفظ' : 'أسنِد'}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Select
          label="النموذج"
          value={chosen}
          disabled={editing !== null}
          onChange={(event) => setFormId(event.target.value)}
        >
          {forms.map((form) => (
            <option key={form.id} value={form.id}>
              {form.title}
              {form.clientId ? ' (خاص بهذا المتدرب)' : ''}
            </option>
          ))}
        </Select>

        <Select
          label="التكرار"
          hint={hint}
          value={cadence}
          onChange={(event) => setCadence(event.target.value as CheckInCadence)}
        >
          {CADENCE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>

        {cadence === 'WEEKLY' && (
          <Select
            label="يوم التسليم"
            hint="اليوم الذي تتوقّع إجاباته فيه."
            value={day}
            onChange={(event) => setDay(Number(event.target.value))}
          >
            {WEEK_DAYS.map((weekDay) => (
              <option key={weekDay.value} value={weekDay.value}>
                {weekDay.label}
              </option>
            ))}
          </Select>
        )}

        {cadence === 'EVERY_N_DAYS' && (
          <>
            <Field
              label="كل كم يومًا؟"
              hint={`من ${CHECKIN_INTERVAL_LIMITS.min} إلى ${CHECKIN_INTERVAL_LIMITS.max} يومًا. تُطلب الإجابة في آخر يوم من الدورة.`}
              type="number"
              inputMode="numeric"
              min={CHECKIN_INTERVAL_LIMITS.min}
              max={CHECKIN_INTERVAL_LIMITS.max}
              value={interval}
              onChange={(event) => setInterval(event.target.value)}
            />
            <Field
              label="تبدأ الدورة من"
              hint="منه تُحسب الدورات. اتركه على اليوم إن كانت تبدأ الآن."
              type="date"
              value={anchor}
              onChange={(event) => setAnchor(event.target.value)}
            />
          </>
        )}

        {cadence === 'MONTHLY' && (
          <Field
            label="يوم الشهر"
            hint={`من 1 إلى ${CHECKIN_MAX_DAY_OF_MONTH}، ليتكرر في كل شهر بما فيها فبراير.`}
            type="number"
            inputMode="numeric"
            min={1}
            max={CHECKIN_MAX_DAY_OF_MONTH}
            value={dayOfMonth}
            onChange={(event) => setDayOfMonth(event.target.value)}
          />
        )}

        {cadence === 'DAILY' && (
          <p className="rounded-[10px] bg-surface-alt p-3 text-[13px] leading-6 text-text-muted">
            ستظهر أسئلة هذا النموذج للمتدرب كل يوم، بعد حقول السجل اليومي التي
            اخترتها له. عدد الأسئلة اليومية يؤثر مباشرة في التزامه بالتسجيل —
            <Num>{' '}3</Num> أسئلة تُجاب، و<Num>10</Num> تُهمَل.
          </p>
        )}
      </div>
    </Modal>
  );
}
