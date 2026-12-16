'use client';

import {
  ApiRoutes,
  type CheckInAssignmentView,
  type CheckInFormView,
} from '@wizzapp/shared';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';
import { ApiError, api } from '@/lib/api';
import { WEEK_DAYS, dayLabel, isAssignable, listForms } from '@/lib/checkins';

/**
 * Which weekly reviews this client is asked for, on the trainer's side.
 *
 * Assignment is idempotent by client and form, so re-assigning the same form
 * moves its day rather than filing a second check-in — which is why there is
 * no "edit" here, only assign again.
 */
export function ClientCheckIns({ clientId }: { clientId: string }) {
  const { notify } = useToast();

  const [assignments, setAssignments] = useState<CheckInAssignmentView[] | null>(null);
  const [forms, setForms] = useState<CheckInFormView[]>([]);
  const [dialog, setDialog] = useState(false);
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
    listForms(false, controller.signal)
      .then((rows) => setForms(rows.filter(isAssignable)))
      .catch(() => undefined);
    return () => controller.abort();
  }, [nonce]);

  async function unassign(formId: string) {
    setBusy(true);
    try {
      const result = await api.del<{ deactivated: boolean }>(
        ApiRoutes.checkInAssignments.one(clientId, formId),
      );
      notify(result.deactivated ? 'أُوقفت المراجعة — إجاباتها محفوظة' : 'أُزيلت المراجعة');
      reload();
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'تعذّر الإيقاف', 'bad');
    } finally {
      setBusy(false);
    }
  }

  const unassigned = forms.filter(
    (form) => !assignments?.some((a) => a.formId === form.id && a.isActive),
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[16px] font-bold text-text">المراجعة الأسبوعية</h2>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy || unassigned.length === 0}
          onClick={() => setDialog(true)}
        >
          + أسنِد نموذجًا
        </Button>
      </div>

      {assignments?.length === 0 && (
        <p className="text-[13px] text-text-muted">
          {forms.length === 0
            ? 'ما عندك نموذج جاهز — ابنِ واحدًا من «المراجعة الأسبوعية».'
            : 'ما أُسنِد له نموذج بعد.'}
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
            <span className="block truncate text-[14px] text-text">{assignment.title}</span>
            <span className="block pt-0.5 text-[12px] text-text-muted">
              {assignment.isActive ? `كل ${dayLabel(assignment.dueDayOfWeek)}` : 'موقوفة'}
              {assignment.isFormArchived && ' · النموذج مؤرشف'}
            </span>
          </span>
          {assignment.isActive && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => void unassign(assignment.formId)}
            >
              أوقف
            </Button>
          )}
        </div>
      ))}

      <AssignDialog
        open={dialog}
        clientId={clientId}
        forms={unassigned}
        onClose={() => setDialog(false)}
        onAssigned={() => {
          setDialog(false);
          reload();
        }}
      />
    </section>
  );
}

function AssignDialog({
  open,
  clientId,
  forms,
  onClose,
  onAssigned,
}: {
  open: boolean;
  clientId: string;
  forms: CheckInFormView[];
  onClose: () => void;
  onAssigned: () => void;
}) {
  const { notify } = useToast();
  const [formId, setFormId] = useState('');
  const [day, setDay] = useState(7);
  const [busy, setBusy] = useState(false);

  const chosen = formId || forms[0]?.id || '';

  async function assign() {
    if (!chosen) return;
    setBusy(true);
    try {
      await api.put(ApiRoutes.checkInAssignments.forClient(clientId), {
        formId: chosen,
        dueDayOfWeek: day,
      });
      notify('تم الإسناد');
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
      open={open}
      onClose={onClose}
      title="أسنِد مراجعة أسبوعية"
      footer={
        <div className="flex gap-2">
          <Button loading={busy} disabled={!chosen} onClick={() => void assign()}>
            أسنِد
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
          onChange={(event) => setFormId(event.target.value)}
        >
          {forms.map((form) => (
            <option key={form.id} value={form.id}>
              {form.title}
            </option>
          ))}
        </Select>

        <Select
          label="يوم التسليم"
          hint="اليوم اللي تتوقّع إجاباته فيه."
          value={day}
          onChange={(event) => setDay(Number(event.target.value))}
        >
          {WEEK_DAYS.map((weekDay) => (
            <option key={weekDay.value} value={weekDay.value}>
              {weekDay.label}
            </option>
          ))}
        </Select>
      </div>
    </Modal>
  );
}
