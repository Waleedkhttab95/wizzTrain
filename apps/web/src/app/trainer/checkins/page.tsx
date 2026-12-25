'use client';

import {
  ApiRoutes,
  CHECKIN_MAX_QUESTIONS,
  type CheckInFormView,
  type CheckInQuestionView,
  type TrainerSettingsView,
  type WeekStartDay,
} from '@wizzapp/shared';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckInQuestionEditor,
  type QuestionDraft,
} from '@/components/trainer/CheckInQuestionEditor';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorNote, Loading } from '@/components/ui/Feedback';
import { Field, Select, TextArea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Num } from '@/components/ui/Num';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';
import { ApiError, api } from '@/lib/api';
import { QUESTION_TYPE_LABELS, WEEK_DAYS, listForms } from '@/lib/checkins';
import { counted } from '@/lib/format';

/** `على` governs the genitive, so the dual is `سؤالين`. */
const questionCount = (n: number) =>
  counted(n, {
    zero: 'بلا أسئلة',
    one: 'سؤال واحد',
    two: 'سؤالان',
    few: '# أسئلة',
    many: '# سؤالًا',
  });

const assignedCount = (n: number) =>
  counted(n, {
    zero: 'غير مُسنَد',
    one: 'مُسنَد لمتدرب واحد',
    two: 'مُسنَد لمتدربين',
    few: 'مُسنَد لـ# متدربين',
    many: 'مُسنَد لـ# متدربًا',
  });

export default function CheckInsPage() {
  const { notify } = useToast();

  const [forms, setForms] = useState<CheckInFormView[] | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [nonce, setNonce] = useState(0);
  const [showArchived, setShowArchived] = useState(false);

  const [weekStartDay, setWeekStartDay] = useState<WeekStartDay | null>(null);
  const [savingWeek, setSavingWeek] = useState(false);

  const [openFormId, setOpenFormId] = useState<string | null>(null);
  const [formDialog, setFormDialog] = useState(false);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);

    listForms(showArchived, controller.signal)
      .then(setForms)
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof ApiError ? caught : new ApiError(0, 'تعذّر تحميل النماذج'));
      });

    return () => controller.abort();
  }, [nonce, showArchived]);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get<TrainerSettingsView>(ApiRoutes.trainerSettings.get, {}, controller.signal)
      .then((settings) => setWeekStartDay(settings.weekStartDay))
      // The week control simply stays hidden if this fails; the forms below
      // are the point of the screen and should not be held hostage to it.
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  async function saveWeekStart(day: number) {
    setSavingWeek(true);
    try {
      const saved = await api.patch<TrainerSettingsView>(ApiRoutes.trainerSettings.update, {
        weekStartDay: day,
      });
      setWeekStartDay(saved.weekStartDay);
      notify('تم حفظ بداية الأسبوع');
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'تعذّر الحفظ', 'bad');
    } finally {
      setSavingWeek(false);
    }
  }

  const openForm = forms?.find((form) => form.id === openFormId) ?? null;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-text">نماذج المتابعة</h1>
          <p className="pt-1 text-[14px] text-text-muted">
            قوالب الأسئلة التي تسندها إلى متدربيك. القالب مشترك — تسنده لمن تشاء بالتكرار
            الذي يناسب كلًا منهم، وتعديله يغيّر ما يُسأل الجميع في الفترة القادمة. ولتخصيص
            نموذج لمتدرب واحد، افتح ملفه ثم «المتابعة».
          </p>
        </div>
        <Button onClick={() => setFormDialog(true)}>+ نموذج جديد</Button>
      </header>

      {weekStartDay !== null && (
        <section className="flex flex-wrap items-end gap-3 rounded-[12px] border border-border bg-surface px-4 py-3">
          <Select
            label="متى يبدأ أسبوعك؟"
            hint="يحدّد الأيام التي يجمعها الملخص الأسبوعي، والأسبوع الذي تُحسب عليه المراجعة."
            className="min-w-[200px]"
            value={weekStartDay}
            disabled={savingWeek}
            onChange={(event) => void saveWeekStart(Number(event.target.value))}
          >
            {WEEK_DAYS.map((day) => (
              <option key={day.value} value={day.value}>
                {day.label}
              </option>
            ))}
          </Select>
        </section>
      )}

      {error && <ErrorNote message={error.message} onRetry={reload} />}
      {!forms && !error && <Loading />}

      {forms && forms.length === 0 && (
        <EmptyState
          title="لا نموذج مراجعة لديك بعد"
          body="ابنِ نموذجًا من سؤال أو سؤالين، ثم أسنده لمتدربيك من ملف كل واحد."
          action={<Button onClick={() => setFormDialog(true)}>+ نموذج جديد</Button>}
        />
      )}

      {forms && forms.length > 0 && (
        <ul className="flex flex-col gap-3">
          {forms.map((form) => (
            <li
              key={form.id}
              className={cn(
                'rounded-[12px] border border-border bg-card px-4 py-3',
                form.isArchived && 'opacity-60',
              )}
            >
              <button
                type="button"
                onClick={() => setOpenFormId(form.id === openFormId ? null : form.id)}
                className="flex w-full items-center justify-between gap-3 text-start"
              >
                <span>
                  <span className="block text-[16px] font-semibold text-text">
                    {form.title}
                    {/* A per-trainee copy sits in the same list as the shared
                        templates, and editing one is not the same act as
                        editing the other — so it says which it is. */}
                    {form.clientId && (
                      <span className="ms-2 rounded-full bg-accent-tint px-2 py-0.5 text-[11.5px] font-semibold text-accent-tint-ink">
                        {form.clientName ? `خاص بـ${form.clientName}` : 'خاص بمتدرب'}
                      </span>
                    )}
                    {form.isArchived && (
                      <span className="pe-2 text-[12px] font-normal text-text-muted"> مؤرشف</span>
                    )}
                  </span>
                  <span className="block pt-1 text-[13px] text-text-muted">
                    {questionCount(form.questions.filter((q) => !q.isArchived).length)} ·{' '}
                    {assignedCount(form.assignedCount)}
                  </span>
                </span>
                <span aria-hidden className="text-text-muted">
                  {form.id === openFormId ? '▴' : '▾'}
                </span>
              </button>

              {form.id === openFormId && (
                <QuestionList form={form} onChanged={reload} busy={busy} setBusy={setBusy} />
              )}
            </li>
          ))}
        </ul>
      )}

      <label className="flex items-center gap-2 text-[13px] text-text-muted">
        <input
          type="checkbox"
          checked={showArchived}
          onChange={(event) => setShowArchived(event.target.checked)}
          className="size-4 accent-ink"
        />
        أظهر النماذج المؤرشفة
      </label>

      <NewFormDialog
        open={formDialog}
        onClose={() => setFormDialog(false)}
        onCreated={(created) => {
          setFormDialog(false);
          setOpenFormId(created.id);
          reload();
        }}
      />

      {openForm && null}
    </div>
  );
}

function QuestionList({
  form,
  busy,
  setBusy,
  onChanged,
}: {
  form: CheckInFormView;
  busy: boolean;
  setBusy: (value: boolean) => void;
  onChanged: () => void;
}) {
  const { notify } = useToast();
  const [editing, setEditing] = useState<CheckInQuestionView | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  const live = form.questions.filter((question) => !question.isArchived);
  const atLimit = live.length >= CHECKIN_MAX_QUESTIONS;

  async function save(draft: QuestionDraft) {
    setBusy(true);
    const body = {
      prompt: draft.prompt,
      type: draft.type,
      isRequired: draft.isRequired,
      ...(draft.type === 'SINGLE_CHOICE' || draft.type === 'MULTI_CHOICE'
        ? { options: draft.options.map((o) => o.trim()).filter(Boolean) }
        : {}),
      ...(draft.type === 'SCALE' ? { scaleMin: draft.scaleMin, scaleMax: draft.scaleMax } : {}),
      // Only sent when there is one: the API validates `unit` against the
      // question's type, and an empty string on a TEXT question is a 400.
      ...(draft.type === 'NUMBER' && draft.unit.trim() ? { unit: draft.unit.trim() } : {}),
    };

    try {
      if (editing) {
        // A frozen question accepts only `isRequired`, so that is all we send.
        await api.patch(
          ApiRoutes.checkInForms.questionById(form.id, editing.id),
          editing.hasAnswers ? { isRequired: draft.isRequired } : body,
        );
      } else {
        await api.post(ApiRoutes.checkInForms.questions(form.id), body);
      }
      notify('تم الحفظ');
      setEditorOpen(false);
      setEditing(null);
      onChanged();
    } catch (caught) {
      notify(
        caught instanceof ApiError ? (caught.fieldMessages[0] ?? caught.message) : 'تعذّر الحفظ',
        'bad',
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(question: CheckInQuestionView) {
    setBusy(true);
    try {
      const result = await api.del<{ archived: boolean }>(
        ApiRoutes.checkInForms.questionById(form.id, question.id),
      );
      notify(result.archived ? 'أُرشف السؤال — عليه إجابات' : 'تم حذف السؤال');
      onChanged();
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'تعذّر الحذف', 'bad');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 pt-3">
      {live.length === 0 && (
        <p className="text-[13px] text-text-muted">لا توجد أسئلة بعد — أضف أول سؤال.</p>
      )}

      {live.map((question) => (
        <div
          key={question.id}
          className="flex items-center justify-between gap-3 rounded-[10px] bg-surface px-3 py-2"
        >
          <span className="min-w-0">
            <span className="block truncate text-[14px] text-text">{question.prompt}</span>
            <span className="block pt-0.5 text-[12px] text-text-muted">
              {QUESTION_TYPE_LABELS[question.type]}
              {!question.isRequired && ' · اختياري'}
              {question.hasAnswers && ' · عليه إجابات'}
            </span>
          </span>
          <span className="flex shrink-0 gap-1">
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setEditing(question);
                setEditorOpen(true);
              }}
            >
              تعديل
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => void remove(question)}>
              حذف
            </Button>
          </span>
        </div>
      ))}

      <div className="flex items-center gap-3 pt-1">
        <Button
          variant="ghost"
          size="sm"
          disabled={busy || atLimit || form.isArchived}
          onClick={() => {
            setEditing(null);
            setEditorOpen(true);
          }}
        >
          + سؤال
        </Button>
        {atLimit && (
          <span className="text-[12px] text-text-muted">
            بلغت الحد — <Num>{CHECKIN_MAX_QUESTIONS}</Num> أسئلة. النموذج القصير هو الذي
            يُعبّأ.
          </span>
        )}
      </div>

      <CheckInQuestionEditor
        open={editorOpen}
        question={editing}
        busy={busy}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
        onSave={(draft) => void save(draft)}
      />
    </div>
  );
}

function NewFormDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (form: CheckInFormView) => void;
}) {
  const { notify } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const created = await api.post<CheckInFormView>(ApiRoutes.checkInForms.create, {
        title: title.trim(),
        description: description.trim() || undefined,
      });
      notify('تم إنشاء النموذج');
      setTitle('');
      setDescription('');
      onCreated(created);
    } catch (caught) {
      notify(
        caught instanceof ApiError ? (caught.fieldMessages[0] ?? caught.message) : 'تعذّر الحفظ',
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
      title="نموذج مراجعة جديد"
      footer={
        <div className="flex gap-2">
          <Button type="submit" form="new-form" loading={busy}>
            إنشاء
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
        </div>
      }
    >
      <form id="new-form" onSubmit={submit} className="flex flex-col gap-4">
        <Field
          label="العنوان"
          placeholder="مراجعة الأسبوع"
          value={title}
          required
          onChange={(event) => setTitle(event.target.value)}
        />
        <TextArea
          label="وصف مختصر"
          hint="اختياري — يظهر للمتدرب فوق الأسئلة."
          rows={2}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </form>
    </Modal>
  );
}
