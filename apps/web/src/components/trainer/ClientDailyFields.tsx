'use client';

import { ApiRoutes, type DailyFieldKey } from '@wizzapp/shared';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Num } from '@/components/ui/Num';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';
import { ApiError, api } from '@/lib/api';
import { FIELDS } from '@/lib/logWizard';

/**
 * Which of the built-in daily questions this trainee is asked.
 *
 * The complaint this answers is that every trainee logged the same ten
 * fields: a coach who only wants the morning weight had no way to ask for
 * just that, and a trainee handed ten questions a day answers none of them
 * by the second week. So the ten are a catalogue and each trainee gets the
 * subset their coach picked.
 *
 * They stay a fixed catalogue rather than free text because each one writes
 * to its own column — which is what lets weight be charted, calories be read
 * against the nutrition plan, and adherence be counted. Anything outside the
 * ten is a question on a **daily check-in form**, assigned just below this.
 */
export function ClientDailyFields({ clientId }: { clientId: string }) {
  const { notify } = useToast();
  const [chosen, setChosen] = useState<Set<string> | null>(null);
  const [saved, setSaved] = useState<string>('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get<{ fields: DailyFieldKey[] }>(
        ApiRoutes.clientDailyFields(clientId),
        {},
        controller.signal,
      )
      .then((result) => {
        setChosen(new Set(result.fields));
        setSaved(result.fields.join(','));
      })
      .catch(() => {
        if (!controller.signal.aborted) setChosen(new Set());
      });
    return () => controller.abort();
  }, [clientId]);

  // Compared in the catalogue's order, which is the order the server stores
  // them in, so ticking a box and unticking it again is not a change.
  const current = chosen
    ? FIELDS.filter((field) => chosen.has(field.key))
        .map((field) => field.key)
        .join(',')
    : '';
  const dirty = chosen !== null && current !== saved;

  function toggle(key: string) {
    setChosen((previous) => {
      if (!previous) return previous;
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function save() {
    if (!chosen) return;
    setBusy(true);
    try {
      const result = await api.put<{ fields: DailyFieldKey[] }>(
        ApiRoutes.clientDailyFields(clientId),
        { fields: FIELDS.filter((field) => chosen.has(field.key)).map((field) => field.key) },
      );
      setChosen(new Set(result.fields));
      setSaved(result.fields.join(','));
      notify('حُفظت حقول السجل اليومي');
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'تعذّر الحفظ', 'bad');
    } finally {
      setBusy(false);
    }
  }

  const count = chosen?.size ?? 0;

  return (
    <section className="flex flex-col gap-3 rounded-[16px] bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-bold text-text">السجل اليومي</h2>
          <p className="pt-1 text-[13px] leading-6 text-text-muted">
            اختر ما يسجّله هذا المتدرب كل يوم. كل سؤال تُبقيه خطوة إضافية على
            هاتفه، فاقتصر على ما ستقرؤه فعلًا.
          </p>
        </div>
        <Button size="sm" loading={busy} disabled={!dirty} onClick={() => void save()}>
          احفظ
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {FIELDS.map((field) => {
          const on = chosen?.has(field.key) ?? false;
          return (
            <button
              key={field.key}
              type="button"
              role="switch"
              aria-checked={on}
              disabled={chosen === null}
              onClick={() => toggle(field.key)}
              className={cn(
                'rounded-full border px-3.5 py-2 text-[13.5px] font-semibold transition-colors',
                on
                  ? 'border-accent bg-accent-tint text-accent-tint-ink'
                  : 'border-border text-text-muted hover:border-accent/50 hover:text-text',
              )}
            >
              {FIELD_LABELS[field.key] ?? field.key}
            </button>
          );
        })}
      </div>

      <p className="text-[12.5px] text-text-faint">
        {count === 0 ? (
          'لن يُسأل عن أي حقل مدمج — سيجيب فقط عن أسئلتك في متابعة يومية، إن أسندت له واحدة.'
        ) : (
          <>
            <Num>{count}</Num> من <Num>{FIELDS.length}</Num> حقول
          </>
        )}
      </p>
    </section>
  );
}

/**
 * A short label per field, not the wizard's question.
 *
 * The wizard asks «وزنك اليوم؟» because it is speaking to the trainee one
 * screen at a time. A trainer scanning ten chips needs the noun, not the
 * question, or every chip reads the same at a glance.
 */
const FIELD_LABELS: Record<string, string> = {
  weight: 'الوزن',
  kcal: 'السعرات',
  protein: 'البروتين',
  carb: 'الكربوهيدرات',
  fat: 'الدهون',
  fiber: 'الألياف',
  water: 'الماء',
  sleep: 'النوم',
  steps: 'الخطوات',
  note: 'ملاحظة يومية',
};
