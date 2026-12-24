'use client';

import type { DailyLogView, NutritionPlanView } from '@wizzapp/shared';
import { Donut, HaveGoal, isOver, percentOf } from '@/components/client/Donut';
import { EmptyState, ErrorNote, Loading } from '@/components/ui/Feedback';
import { Num } from '@/components/ui/Num';
import { ApiError, api } from '@/lib/api';
import { decimal, num, todayIso } from '@/lib/format';
import { useApi } from '@/lib/useApi';
import { palette } from '@/lib/palette';

export default function ClientNutritionPage() {
  const today = todayIso();

  const plan = useApi<NutritionPlanView>(
    (signal) => api.get<NutritionPlanView>('/nutrition-plan/active', undefined, signal),
    [],
  );

  const log = useApi<DailyLogView | null>(
    (signal) =>
      api.get<DailyLogView>(`/daily-logs/me/${today}`, undefined, signal).catch((error: unknown) => {
        // Nothing logged yet today is the normal morning state.
        if (error instanceof ApiError && error.isNotFound) return null;
        throw error;
      }),
    [today],
  );

  if (plan.loading) return <Loading />;

  if (plan.error?.isNotFound) {
    return (
      <div className="p-5">
        <EmptyState
          title="لا توجد خطة غذائية بعد"
          body="تجد أهدافك اليومية ووجباتك هنا فور أن يجهّزها مدربك."
        />
      </div>
    );
  }

  if (plan.error || !plan.data) {
    return (
      <div className="p-5">
        <ErrorNote message={plan.error?.message ?? 'تعذّر تحميل الخطة'} onRetry={plan.reload} />
      </div>
    );
  }

  const p = plan.data;
  const eaten = log.data?.caloriesActual ?? null;
  const kcalPct = percentOf(eaten, p.dailyCalories);
  const remaining = p.dailyCalories - (eaten ?? 0);

  // Each ring is captioned with its own name, so colour carries magnitude
  // rather than identity: one hue throughout, green only once a target is
  // met. Three warm hues of equal lightness would be indistinguishable to a
  // red-blind reader anyway.
  const rings = [
    { label: 'بروتين', have: log.data?.proteinGActual ?? null, goal: p.proteinG, unit: 'جم' },
    { label: 'كارب', have: log.data?.carbsGActual ?? null, goal: p.carbsG, unit: 'جم' },
    { label: 'دهون', have: log.data?.fatGActual ?? null, goal: p.fatG, unit: 'جم' },
  ];

  const minimums = [
    { label: 'ألياف', have: log.data?.fiberGActual ?? null, goal: p.fiberMinG, unit: 'جم' },
    { label: 'ماء', have: log.data?.waterLActual ?? null, goal: p.waterMinL, unit: 'لتر' },
    { label: 'خطوات', have: log.data?.stepsActual ?? null, goal: p.stepsMin, unit: '' },
  ].filter((bar) => bar.goal !== null);

  return (
    <div className="flex flex-col gap-3.5 px-5 pt-[26px] pb-2 lg:mx-auto lg:w-full lg:max-w-[980px] lg:px-6 lg:pt-9">
      <header>
        <p className="text-[13.5px] font-semibold text-text-muted">خطة التغذية</p>
        <h1 className="font-[family-name:var(--font-display)] text-[30px] leading-[1.2] font-bold">
          أهدافك اليومية
        </h1>
      </header>

      {/* The day's one headline figure. On the near-white build this was a
          solid band of the accent, which worked there because the accent was
          a light colour on a light page. At this size on ink it is a lamp —
          so the panel is the accent pulled down into the ground, hairlined
          in the accent itself, and the figure carries the emphasis. */}
      <section className="flex items-center gap-4 rounded-[16px] border border-accent/35 bg-accent-tint p-5.5">
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold text-accent-tint-ink">السعرات المستهدفة</p>
          <p className="font-[family-name:var(--font-display)] text-[50px] leading-[1.05] font-bold text-text">
            <Num>{num(p.dailyCalories)}</Num>
          </p>
          <p className="text-[13.5px] text-text-muted">
            {eaten === null ? (
              'لم تسجّل أكلك اليوم'
            ) : (
              <>
                أكلت اليوم <Num>{num(eaten)}</Num> ·{' '}
                {remaining > 0 ? (
                  <>
                    باقي <Num>{num(remaining)}</Num>
                  </>
                ) : remaining === 0 ? (
                  'وصلت هدفك بالضبط'
                ) : (
                  <strong className="font-bold">
                    زيادة <Num>{num(-remaining)}</Num> عن هدفك
                  </strong>
                )}
              </>
            )}
          </p>
        </div>
        <Donut
          size={86}
          radius={35}
          stroke={10}
          percent={kcalPct}
          // The ring sits on the tinted panel, so it is the accent itself,
          // with the panel's own next step up as the track behind it.
          color={palette.accent}
          trackColor={palette.accentTint2}
          label={`${kcalPct}%`}
          labelColor={palette.text}
          labelSize={19}
        />
      </section>

      <div className="grid grid-cols-3 gap-2.5">
        {rings.map((ring) => {
          const pct = percentOf(ring.have, ring.goal);
          return (
            <div
              key={ring.label}
              className="flex flex-col items-center gap-1.5 rounded-[16px] bg-surface px-2.5 py-3.5"
            >
              <Donut
                size={76}
                radius={30}
                stroke={9}
                percent={pct}
                color={isOver(pct) ? palette.warn : pct >= 100 ? palette.success : palette.accentPressed}
                trackColor={palette.surfaceAlt}
                label={`${pct}%`}
                labelColor={palette.text}
                labelSize={17}
              />
              <p className="text-[13.5px] font-bold">{ring.label}</p>
              <HaveGoal have={ring.have} goal={ring.goal} unit={ring.unit} />
              {isOver(pct) && <p className="text-[12px] font-semibold text-warn">فوق الهدف</p>}
            </div>
          );
        })}
      </div>

      {minimums.length > 0 && (
        <section className="flex flex-col gap-3.5 rounded-[16px] bg-surface p-4.5">
          {minimums.map((bar) => {
            const pct = percentOf(bar.have, bar.goal);
            return (
              <div key={bar.label} className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[13.5px] font-semibold">
                  <span>
                    {bar.label}
                    {pct >= 100 && <span className="text-good"> ✓ تحقّق</span>}
                  </span>
                  <span className="text-text-muted">
                    <Num>{`${decimal(bar.have)} / ${decimal(bar.goal)}`}</Num> {bar.unit}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-surface-alt">
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ${pct >= 100 ? 'bg-good' : 'bg-accent'}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </section>
      )}

      {p.meals.length > 0 && (
        <section className="flex flex-col gap-3 rounded-[16px] bg-surface-alt p-5">
          <h2 className="font-[family-name:var(--font-display)] text-[22px] font-bold text-accent-tint-ink">
            وجبات مقترحة
          </h2>
          <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start">
          {p.meals.map((meal) => (
            <div key={meal.id} className="flex flex-col gap-1 rounded-[14px] bg-surface px-4 py-3.5">
              <p className="text-[15px] font-bold">{meal.name}</p>
              <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap text-text-muted">
                {meal.description}
              </p>
            </div>
          ))}
          </div>
        </section>
      )}
    </div>
  );
}
