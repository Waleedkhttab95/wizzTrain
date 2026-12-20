'use client';

import type { ClientProfile, NutritionPlanView } from '@wizzapp/shared';
import { useEffect, useRef, useState } from 'react';
import { ErrorNote } from '@/components/ui/Feedback';
import { Num } from '@/components/ui/Num';
import { NumberEntry } from '@/components/ui/NumberEntry';
import { cn } from '@/components/ui/cn';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api';
import { useUnsavedGuard } from '@/lib/useUnsavedGuard';
import {
  FIELDS,
  KCAL_CEILING,
  KCAL_FLOOR,
  MACROS,
  bump,
  bumpKcal,
  hasChanges,
  kcalForMacros,
  macroBalance,
  macroKcal,
  macroPercent,
  newMeal,
  toDraft,
  toPayload,
  type FieldKey,
  type FieldSpec,
  type NutritionDraft,
} from './nutritionDraft';

export function NutritionPlanScreen({
  client,
  onSaved,
}: {
  client: ClientProfile;
  onSaved: () => void;
}) {
  const { notify } = useToast();
  const plan = client.activeNutritionPlan;

  const [draft, setDraft] = useState<NutritionDraft>(() => toDraft(plan));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Figures typed but not usable yet, by field. They hold the save back. */
  const [problems, setProblems] = useState<Partial<Record<FieldKey | 'kcal', string>>>({});
  function report(key: FieldKey | 'kcal', problem: string | null) {
    setError(null);
    setProblems((current) => ({ ...current, [key]: problem ?? undefined }));
  }

  // Re-seed if the plan underneath changes (after a save).
  const loadedId = useRef(plan?.id ?? null);
  useEffect(() => {
    if (loadedId.current !== (plan?.id ?? null)) {
      loadedId.current = plan?.id ?? null;
      setDraft(toDraft(plan));
    }
  }, [plan]);

  const dirty = hasChanges(plan, draft);
  const balance = macroBalance(draft);
  const fittingKcal = kcalForMacros(draft);

  // A first plan is savable as it stands, so `dirty` starts true. Only ask
  // about leaving once the trainer has changed something.
  const [untouched] = useState(() => JSON.stringify(draft));
  const broken = Object.values(problems).some(Boolean);
  useUnsavedGuard(broken || (dirty && JSON.stringify(draft) !== untouched));

  function setKcal(next: (kcal: number) => number) {
    report('kcal', null);
    setDraft((c) => ({ ...c, kcal: next(c.kcal) }));
  }

  function setValue(key: FieldKey, value: number) {
    report(key, null);
    setDraft((current) => ({ ...current, values: { ...current.values, [key]: value } }));
  }

  async function save() {
    if (broken) {
      setError('صحّح الأرقام المعلّمة بالأحمر أولًا');
      return;
    }
    if (
      balance === 'over' &&
      !window.confirm(
        `الماكروز تساوي ${macroKcal(draft).toLocaleString('en-US')} سعرة، والهدف ${draft.kcal.toLocaleString('en-US')} فقط. لا يستطيع المتدرب تحقيق الاثنين. أتحفظ هكذا؟`,
      )
    ) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const body = toPayload(draft);
      // A first plan is created; an existing one is updated in place so the
      // client keeps the same plan id and history.
      if (plan) {
        await api.patch<NutritionPlanView>(`/nutrition-plan/${plan.id}`, body);
      } else {
        await api.post<NutritionPlanView>(`/clients/${client.id}/nutrition-plan`, body);
      }
      notify(plan ? 'تم حفظ الخطة' : 'تم إنشاء الخطة');
      onSaved();
    } catch (caught) {
      const message =
        caught instanceof ApiError
          ? (caught.fieldMessages[0] ?? caught.message)
          : 'تعذّر حفظ الخطة';
      setError(message);
      notify(message, 'bad');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-[22px]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {dirty ? (
          <span className="rounded-full bg-accent-tint px-3 py-1.5 text-[12.5px] font-semibold text-accent-tint-ink">
            تغييرات غير محفوظة
          </span>
        ) : (
          <span />
        )}
        <button
          onClick={save}
          disabled={saving || (!dirty && !broken)}
          className="flex h-[50px] items-center rounded-full bg-accent px-[26px] font-[family-name:var(--font-display)] text-[17px] font-bold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
        >
          {saving ? 'جارٍ الحفظ…' : 'حفظ الخطة'}
        </button>
      </div>

      {error && <ErrorNote message={error} />}

      {/* Calories hero — the number everything else is a share of. */}
      <section className="flex flex-wrap items-center gap-6 rounded-[16px] bg-accent-tint p-6">
        <div className="min-w-[220px] flex-1">
          <p className="text-[14px] font-semibold text-accent-pressed">السعرات اليومية</p>
          <div className="mt-1.5 flex items-center gap-3.5">
            <StepperButton
              onClick={() => setKcal((kcal) => bumpKcal(kcal, -1))}
              disabled={draft.kcal <= KCAL_FLOOR}
              label="إنقاص السعرات"
              size={52}
              tone="accent"
            >
              −
            </StepperButton>
            <NumberEntry
              value={draft.kcal}
              min={KCAL_FLOOR}
              max={KCAL_CEILING}
              decimals={0}
              label="السعرات اليومية"
              invalid={problems.kcal !== undefined}
              onChange={(kcal) => setKcal(() => kcal)}
              onProblem={(problem) => report('kcal', problem)}
              className={cn(
                'w-[150px] rounded-[14px] border border-transparent bg-surface/60 text-center font-[family-name:var(--font-display)] text-[46px] leading-[1.25] font-bold text-accent-tint-ink tabular-nums transition-colors hover:bg-surface focus:border-accent-pressed focus:bg-surface focus:outline-none',
                problems.kcal && 'border-bad text-bad',
              )}
            />
            <StepperButton
              onClick={() => setKcal((kcal) => bumpKcal(kcal, 1))}
              label="زيادة السعرات"
              size={52}
              tone="accent"
            >
              +
            </StepperButton>
          </div>
          {problems.kcal && (
            <p role="alert" className="mt-2 text-[12.5px] font-semibold text-bad">
              {problems.kcal}
            </p>
          )}
          {!problems.kcal && draft.kcal <= KCAL_FLOOR && (
            <p className="mt-2 text-[12.5px] text-accent-pressed">
              الحد الأدنى الآمن <Num>{KCAL_FLOOR.toLocaleString('en-US')}</Num> سعرة.
            </p>
          )}
        </div>

        {/* Live share of calories, recomputed as the steppers move. */}
        <div className="flex flex-wrap gap-3">
          {MACROS.map((macro) => (
            <div key={macro.key} className="min-w-[110px] rounded-[14px] bg-surface px-[18px] py-3.5">
              <p className="text-[13px] font-semibold text-text-muted">{macro.label}</p>
              <p className="font-[family-name:var(--font-display)] text-[24px] font-bold">
                <Num>{draft.values[macro.key]}</Num> جم
              </p>
              <p className="text-[12px] text-text-faint">
                <Num>{macroPercent(draft.values[macro.key], macro.kcalPerGram, draft.kcal)}%</Num> من
                السعرات
              </p>
            </div>
          ))}
        </div>

        {balance !== 'ok' && (
          <div
            role="status"
            className="flex w-full flex-wrap items-center justify-between gap-3 rounded-[12px] bg-warn-ghost px-4 py-3"
          >
            <p className="min-w-[220px] flex-1 text-[13.5px] leading-relaxed font-semibold text-warn">
              الماكروز تساوي <Num>{macroKcal(draft).toLocaleString('en-US')}</Num> سعرة،{' '}
              {balance === 'over' ? 'أكثر' : 'أقل'} من هدف اليوم{' '}
              <Num>{draft.kcal.toLocaleString('en-US')}</Num>.
            </p>
            {fittingKcal !== draft.kcal && (
              <button
                type="button"
                onClick={() => setKcal(() => fittingKcal)}
                className="min-h-11 rounded-full border border-warn/40 px-4 text-[13.5px] font-semibold text-warn transition-colors hover:bg-warn/10"
              >
                اجعل السعرات <Num>{fittingKcal.toLocaleString('en-US')}</Num>
              </button>
            )}
          </div>
        )}
      </section>

      <section className="grid gap-4 rounded-[16px] bg-surface p-6 [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]">
        {FIELDS.map((spec) => (
          <StepperField
            key={spec.key}
            spec={spec}
            value={draft.values[spec.key]}
            problem={problems[spec.key]}
            onChange={(value) => setValue(spec.key, value)}
            onProblem={(problem) => report(spec.key, problem)}
          />
        ))}
      </section>

      <section className="flex flex-col gap-3.5 rounded-[16px] bg-surface-alt p-6">
        <h2 className="font-[family-name:var(--font-display)] text-[24px] font-bold text-accent-tint-ink">
          الوجبات
        </h2>

        {draft.meals.map((meal, index) => (
          <div
            key={meal.key}
            className="flex flex-wrap items-center gap-2.5 rounded-[14px] bg-surface p-3"
          >
            <input
              value={meal.name}
              onChange={(e) =>
                setDraft((c) => ({
                  ...c,
                  meals: c.meals.map((m) =>
                    m.key === meal.key ? { ...m, name: e.target.value } : m,
                  ),
                }))
              }
              placeholder="اسم الوجبة"
              aria-label={`اسم الوجبة ${index + 1}`}
              className="h-11 min-w-0 rounded-full border border-border bg-input-bg px-4 text-[15px] font-semibold transition-colors placeholder:text-placeholder focus:border-accent-pressed focus:outline-none [flex:1_1_130px]"
            />
            <input
              value={meal.description}
              onChange={(e) =>
                setDraft((c) => ({
                  ...c,
                  meals: c.meals.map((m) =>
                    m.key === meal.key ? { ...m, description: e.target.value } : m,
                  ),
                }))
              }
              placeholder="الوصف: 150 جم صدر دجاج + كوب رز + سلطة"
              aria-label={`وصف الوجبة ${index + 1}`}
              className="h-11 min-w-0 rounded-full border border-border bg-input-bg px-4 text-[14.5px] transition-colors placeholder:text-placeholder focus:border-accent-pressed focus:outline-none [flex:3_1_180px]"
            />
            <button
              onClick={() => {
                const filled = meal.name.trim() || meal.description.trim();
                if (filled && !window.confirm(`حذف وجبة «${meal.name.trim() || index + 1}»؟`)) return;
                setDraft((c) => ({ ...c, meals: c.meals.filter((m) => m.key !== meal.key) }));
              }}
              title="حذف الوجبة"
              aria-label={`حذف ${meal.name || `الوجبة ${index + 1}`}`}
              className="grid size-11 flex-none place-items-center rounded-full bg-surface-alt text-[18px] text-accent-pressed transition-colors hover:bg-bad-ghost hover:text-bad"
            >
              ×
            </button>
          </div>
        ))}

        {draft.meals.length === 0 && (
          <p className="text-[14px] text-text-muted">
            بدون وجبات محددة — الأهداف اليومية وحدها كافية.
          </p>
        )}

        <button
          onClick={() => setDraft((c) => ({ ...c, meals: [...c.meals, newMeal()] }))}
          className="h-[46px] self-start rounded-full border border-dashed border-border-dashed px-[22px] text-[15px] font-semibold text-text-muted transition-colors hover:bg-surface hover:text-accent-pressed"
        >
          + إضافة وجبة
        </button>
      </section>
    </div>
  );
}

function StepperField({
  spec,
  value,
  problem,
  onChange,
  onProblem,
}: {
  spec: FieldSpec;
  value: number;
  problem?: string;
  onChange: (value: number) => void;
  onProblem: (problem: string | null) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[14px] font-semibold">{spec.label}</p>
      <div className="flex items-center gap-2 rounded-full bg-bg p-1.5">
        <StepperButton
          onClick={() => onChange(bump(spec, value, -1))}
          disabled={value <= 0}
          label={`إنقاص ${spec.label}`}
        >
          −
        </StepperButton>
        <NumberEntry
          value={value}
          min={0}
          max={spec.max}
          decimals={spec.decimals}
          label={spec.label}
          invalid={problem !== undefined}
          onChange={onChange}
          onProblem={onProblem}
          className={cn(
            'h-11 w-0 min-w-0 flex-1 rounded-full border border-transparent bg-transparent text-center font-[family-name:var(--font-display)] text-[22px] font-bold tabular-nums transition-colors hover:bg-surface focus:border-accent-pressed focus:bg-surface focus:outline-none',
            problem && 'border-bad text-bad',
          )}
        />
        <StepperButton
          onClick={() => onChange(bump(spec, value, 1))}
          disabled={value >= spec.max}
          label={`زيادة ${spec.label}`}
        >
          +
        </StepperButton>
      </div>
      {problem ? (
        <p role="alert" className="text-[12.5px] font-semibold text-bad">
          {problem}
        </p>
      ) : (
        <p className="text-[12.5px] text-text-faint">{spec.hint}</p>
      )}
    </div>
  );
}

function StepperButton({
  children,
  onClick,
  disabled,
  label,
  size = 44,
  tone = 'plain',
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  label: string;
  size?: number;
  tone?: 'plain' | 'accent';
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      style={{ width: size, height: size }}
      className={cn(
        'grid flex-none place-items-center rounded-full font-bold transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-40',
        size >= 52 ? 'text-[26px]' : 'text-[20px]',
        tone === 'accent'
          ? 'bg-accent-tint-2 text-accent-tint-ink hover:bg-accent-tint-3'
          : 'bg-surface-alt text-text hover:bg-border',
      )}
    >
      {children}
    </button>
  );
}
