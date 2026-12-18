'use client';

import {
  ApiRoutes,
  EXERCISE_LIBRARY_SEARCH_LIMIT,
  MUSCLE_GROUPS,
  type ExerciseLibraryItemView,
  type MuscleGroup,
} from '@wizzapp/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorNote, Loading } from '@/components/ui/Feedback';
import { Field, Select, TextArea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Num } from '@/components/ui/Num';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';
import { ApiError, api } from '@/lib/api';
import { MUSCLE_GROUP_LABELS, searchLibrary } from '@/lib/exerciseLibrary';
import { counted } from '@/lib/format';

/** `null` means "add a new one"; an item means "edit this one". */
type Editing = ExerciseLibraryItemView | null;

/**
 * `counted` carries the agreement rule — see `lib/format.ts`. This site only
 * names the copy: `في` governs the genitive, so the dual is `تمرينين`, and a
 * library can outgrow a hundred entries, which is why `other` is spelled out.
 */
function usageLabel(count: number) {
  return counted(count, {
    zero: 'ما استُخدم بعد',
    one: 'في تمرين واحد',
    two: 'في تمرينين',
    few: 'في # تمارين',
    many: 'في # تمرينًا',
    other: 'في # تمرين',
  });
}

export default function ExerciseLibraryPage() {
  const { notify } = useToast();

  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<MuscleGroup | ''>('');
  const [items, setItems] = useState<ExerciseLibraryItemView[] | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [nonce, setNonce] = useState(0);

  const [editing, setEditing] = useState<Editing>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);

    const timer = setTimeout(() => {
      searchLibrary({ q: query || undefined, muscleGroup: group || undefined }, controller.signal)
        .then((rows) => {
          if (!controller.signal.aborted) setItems(rows);
        })
        .catch((caught) => {
          if (controller.signal.aborted) return;
          setError(caught instanceof ApiError ? caught : new ApiError(0, 'حدث خطأ غير متوقع'));
        });
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, group, nonce]);

  const reload = () => setNonce((n) => n + 1);

  function open(item: Editing) {
    setEditing(item);
    setDialogOpen(true);
  }

  async function remove(item: ExerciseLibraryItemView) {
    const warning =
      item.usageCount > 0
        ? `\n\nمستخدَم في ${item.usageCount} من التمارين — التمارين نفسها لا تتأثر، لكنه يختفي من الاقتراحات.`
        : '';
    if (!confirm(`حذف «${item.name}» من مكتبتك؟${warning}`)) return;

    setBusy(item.id);
    try {
      await api.del(ApiRoutes.exerciseLibrary.byId(item.id));
      notify('تم الحذف من المكتبة');
      reload();
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'تعذّر الحذف', 'bad');
    } finally {
      setBusy(null);
    }
  }

  const filtered = items ?? [];
  const atLimit = filtered.length === EXERCISE_LIBRARY_SEARCH_LIMIT;

  return (
    <div className="flex max-w-[980px] flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[14px] font-semibold text-text-muted">التمارين التي تستخدمها فعلًا</p>
          <h1 className="font-[family-name:var(--font-display)] text-[38px] leading-[1.15] font-bold">
            مكتبة التمارين
          </h1>
        </div>
        <Button variant="accent" onClick={() => open(null)}>
          + تمرين للمكتبة
        </Button>
      </header>

      <p className="max-w-[70ch] text-[14px] leading-relaxed text-text-muted">
        المكتبة تُبنى وحدها: كل تمرين تكتبه في برنامج يُحفظ هنا، فيصلك اقتراحًا في المرة التالية بدل أن
        تكتبه من جديد. وتعديل أي تمرين هنا لا يغيّر برامج مكتوبة — البرنامج يحتفظ بنسخته.
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <Field
            label="بحث"
            placeholder="بنش، سكوات، عقلة…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="min-w-[180px]">
          <Select
            label="المجموعة العضلية"
            value={group}
            onChange={(e) => setGroup(e.target.value as MuscleGroup | '')}
          >
            <option value="">الكل</option>
            {MUSCLE_GROUPS.map((value) => (
              <option key={value} value={value}>
                {MUSCLE_GROUP_LABELS[value]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error ? (
        <ErrorNote message={error.message} onRetry={reload} />
      ) : items === null ? (
        <Loading />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={query || group ? 'لا توجد نتيجة' : 'المكتبة فارغة'}
          body={
            query || group
              ? 'جرّب كلمة أقصر، أو أزل تصفية المجموعة العضلية.'
              : 'أضف تمرينًا الآن، أو ابنِ برنامجًا — كل تمرين تكتبه يُحفظ هنا تلقائيًا.'
          }
          action={
            <Button variant="solid" onClick={() => open(null)}>
              إضافة تمرين
            </Button>
          }
        />
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {filtered.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center gap-3 rounded-[14px] border border-line-soft bg-surface px-4 py-3"
              >
                <div className="min-w-[160px] flex-1">
                  <p className="truncate text-[15.5px] font-bold text-text">{item.name}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12.5px] text-text-faint">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5',
                        item.muscleGroup === 'OTHER'
                          ? 'bg-surface-alt text-text-faint'
                          : 'bg-accent-tint text-accent-pressed',
                      )}
                    >
                      {MUSCLE_GROUP_LABELS[item.muscleGroup]}
                    </span>
                    {item.equipment && <span>{item.equipment}</span>}
                    {item.videoUrl && <span>فيديو ✓</span>}
                  </p>
                </div>

                <p className="shrink-0 text-[12.5px] text-text-faint">
                  {usageLabel(item.usageCount)}
                </p>

                <div className="flex shrink-0 gap-2">
                  <Button size="sm" onClick={() => open(item)}>
                    تعديل
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    loading={busy === item.id}
                    onClick={() => remove(item)}
                  >
                    حذف
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          {atLimit && (
            <p className="text-[12.5px] text-text-faint">
              تعرض أول <Num>{EXERCISE_LIBRARY_SEARCH_LIMIT}</Num> نتيجة فقط — ضيّق البحث إن لم تجد
              ما تبحث عنه.
            </p>
          )}
        </>
      )}

      <LibraryItemDialog
        open={dialogOpen}
        item={editing}
        onClose={() => setDialogOpen(false)}
        onSaved={() => {
          setDialogOpen(false);
          reload();
        }}
      />
    </div>
  );
}

function LibraryItemDialog({
  open,
  item,
  onClose,
  onSaved,
}: {
  open: boolean;
  item: Editing;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { notify } = useToast();

  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string>();
  const [group, setGroup] = useState<MuscleGroup>('OTHER');
  const [equipment, setEquipment] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  // Seed the form once per opening, keyed on the row being edited.
  const key = open ? (item?.id ?? 'new') : null;
  if (key !== loadedFor) {
    setLoadedFor(key);
    setName(item?.name ?? '');
    setNameError(undefined);
    setGroup(item?.muscleGroup ?? 'OTHER');
    setEquipment(item?.equipment ?? '');
    setVideoUrl(item?.videoUrl ?? '');
    setNotes(item?.notes ?? '');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2) {
      setNameError('اسم التمرين مطلوب');
      return;
    }
    setSaving(true);

    // Empty strings rather than undefined: this is how the trainer clears a
    // field they filled in earlier.
    const body = {
      name: name.trim(),
      muscleGroup: group,
      equipment: equipment.trim(),
      videoUrl: videoUrl.trim(),
      notes: notes.trim(),
    };

    try {
      if (item) {
        await api.patch(ApiRoutes.exerciseLibrary.byId(item.id), body);
        notify('تم حفظ التعديل');
      } else {
        await api.post(ApiRoutes.exerciseLibrary.create, body);
        notify('أُضيف للمكتبة');
      }
      setLoadedFor(null);
      onSaved();
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'تعذّر الحفظ', 'bad');
    } finally {
      setSaving(false);
    }
  }

  function close() {
    setLoadedFor(null);
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={item ? `تعديل «${item.name}»` : 'تمرين جديد في المكتبة'}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            إلغاء
          </Button>
          <Button variant="accent" onClick={submit} loading={saving}>
            حفظ
          </Button>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field
          label="اسم التمرين"
          placeholder="بنش برس"
          hint={
            item && item.usageCount > 0
              ? `مستخدَم في ${item.usageCount} من التمارين — تغيير الاسم هنا لا يغيّرها.`
              : undefined
          }
          value={name}
          error={nameError}
          onChange={(e) => {
            setName(e.target.value);
            setNameError(undefined);
          }}
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="المجموعة العضلية"
            value={group}
            onChange={(e) => setGroup(e.target.value as MuscleGroup)}
          >
            {MUSCLE_GROUPS.map((value) => (
              <option key={value} value={value}>
                {MUSCLE_GROUP_LABELS[value]}
              </option>
            ))}
          </Select>
          <Field
            label="الأداة"
            placeholder="بار، دمبل، كيبل…"
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
          />
        </div>
        <Field
          label="رابط فيديو الشرح"
          dir="ltr"
          className="text-start"
          placeholder="https://…"
          hint="ينتقل تلقائيًا إلى أي تمرين تختاره من المكتبة، حتى إن لم تضع رابطًا في البرنامج نفسه."
          value={videoUrl}
          onChange={(e) => setVideoUrl(e.target.value)}
        />
        <TextArea
          label="ملاحظات لك"
          placeholder="تنبيهات على الأداء، بدائل، أوزان مرجعية…"
          hint="لك أنت — لا يراها المتدرب."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </Modal>
  );
}
