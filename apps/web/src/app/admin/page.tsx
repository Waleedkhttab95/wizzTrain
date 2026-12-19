"use client";

import { ApiRoutes } from "@wizzapp/shared";
import type { AdminOverview } from "@wizzapp/shared";
import Link from "next/link";
import { SignupStrip } from "@/components/admin/SignupStrip";
import { StatTile } from "@/components/trainer/ClientCard";
import { ErrorNote, Loading } from "@/components/ui/Feedback";
import { Num, formatNumber } from "@/components/ui/Num";
import { api } from "@/lib/api";
import { longDate, percent } from "@/lib/format";
import { useApi } from "@/lib/useApi";

/**
 * What an operator opens the console for: is the platform healthy, and is
 * anything stuck.
 *
 * The two "needs attention" figures are links rather than numbers, because a
 * count an operator cannot act on is a count they learn to ignore. Everything
 * here is platform-wide and resolved on the server in `APP_TIMEZONE`, so two
 * operators in two places read the same figures — which is why the day the
 * numbers were computed for is printed rather than assumed.
 */
export default function AdminDashboardPage() {
  const overview = useApi<AdminOverview>(
    (signal) =>
      api.get<AdminOverview>(ApiRoutes.admin.overview, undefined, signal),
    [],
  );

  if (overview.loading) return <Loading />;
  if (overview.error || !overview.data) {
    return (
      <ErrorNote
        message={overview.error?.message ?? "تعذّر تحميل أرقام المنصة"}
        onRetry={overview.reload}
      />
    );
  }

  const { asOf, coaches, trainees, activity, checkIns, signups } =
    overview.data;

  return (
    <div className="flex max-w-[1120px] flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[14px] font-semibold text-text-muted">
            {longDate(asOf)}
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-[38px] leading-[1.15] font-bold">
            لوحة المنصة
          </h1>
        </div>
        <Link
          href="/admin/coaches/new"
          className="flex h-[50px] items-center rounded-full bg-accent px-6 font-[family-name:var(--font-display)] text-[17px] font-bold text-accent-ink shadow-[0_10px_24px_-12px_rgba(11,16,51,.45)] transition-colors duration-150 hover:bg-accent-hover"
        >
          + إضافة مدرب
        </Link>
      </header>

      {/* Accounts. The two totals, then what each splits into. */}
      <section className="flex flex-col gap-3.5">
        <h2 className="font-[family-name:var(--font-display)] text-[20px] font-bold">
          الحسابات
        </h2>
        <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]">
          <StatTile
            label="مدربون نشطون"
            value={formatNumber(coaches.active)}
            tone="accent"
          />
          <StatTile
            label="متدربون نشطون"
            value={formatNumber(trainees.active)}
            tone="good"
          />
          <StatTile
            label="مدربون موقوفون"
            value={formatNumber(coaches.deactivated)}
          />
          <StatTile
            label="متدربون مؤرشفون"
            value={formatNumber(trainees.archived)}
          />
        </div>
      </section>

      {/* The only two rows that ask for a decision. Both are links. */}
      {(coaches.pendingSetup > 0 ||
        trainees.pendingInvite > 0 ||
        activity.quiet > 0) && (
        <section className="flex flex-col gap-2.5">
          <h2 className="font-[family-name:var(--font-display)] text-[20px] font-bold">
            يحتاج انتباهك
          </h2>

          {coaches.pendingSetup > 0 && (
            <Link
              href="/admin/coaches"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-warn/30 bg-warn-ghost px-5 py-4 transition-colors hover:border-warn/60"
            >
              <p className="text-[14px] leading-relaxed font-semibold text-warn">
                <Num>{formatNumber(coaches.pendingSetup)}</Num> من المدربين لم
                يفعّلوا حساباتهم بعد — الرابط صالح 48 ساعة فقط.
              </p>
              <span className="text-[13.5px] font-bold text-warn">
                اعرض المدربين ←
              </span>
            </Link>
          )}

          {activity.quiet > 0 && (
            <Link
              href="/admin/trainees"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line bg-surface px-5 py-4 transition-colors hover:bg-surface-alt"
            >
              <p className="text-[14px] leading-relaxed font-semibold">
                <Num>{formatNumber(activity.quiet)}</Num> متدرب لم يسجّل منذ
                ثلاثة أيام أو أكثر.
              </p>
              <span className="text-[13.5px] font-bold text-text-muted">
                اعرض المتدربين ←
              </span>
            </Link>
          )}

          {trainees.pendingInvite > 0 && (
            <div className="rounded-[14px] border border-line bg-surface px-5 py-4">
              <p className="text-[14px] leading-relaxed text-text-muted">
                <Num>{formatNumber(trainees.pendingInvite)}</Num> متدرب لديهم
                دعوة معلّقة. متابعتهم من مهام مدربهم لا من مهامك — الرقم هنا
                للعلم.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Activity. */}
      <section className="flex flex-col gap-3.5">
        <h2 className="font-[family-name:var(--font-display)] text-[20px] font-bold">
          النشاط هذا الأسبوع
        </h2>
        <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]">
          <StatTile
            label="سجّلوا اليوم"
            value={formatNumber(activity.loggedToday)}
            tone="good"
          />
          <StatTile
            label="سجّلوا خلال 7 أيام"
            value={formatNumber(activity.loggedThisWeek)}
          />
          <StatTile
            label="برامج منشورة"
            value={formatNumber(activity.publishedPrograms)}
          />
          <StatTile
            label="برامج تحت الإعداد"
            value={formatNumber(
              activity.activePrograms - activity.publishedPrograms,
            )}
          />
        </div>
      </section>

      {/* Check-ins. The rate is the metric the spec treats as the one to watch. */}
      <section className="flex flex-col gap-3.5 rounded-[16px] border border-line-soft bg-surface p-6">
        <h2 className="font-[family-name:var(--font-display)] text-[20px] font-bold">
          المراجعات الأسبوعية
        </h2>
        {checkIns.assigned === 0 ? (
          <p className="text-[14px] leading-relaxed text-text-muted">
            لا توجد نماذج مراجعة معيّنة على أي متدرب. يبقى المعدّل هنا فارغًا
            إلى أن يعيّن المدربون نماذجهم — وهذا ليس كصفر مراجعة.
          </p>
        ) : (
          <div className="flex flex-wrap items-end gap-8">
            <div>
              <p className="text-[13px] font-semibold text-text-muted">
                معدّل الإرسال
              </p>
              <Num className="stat-num mt-1 text-[46px] text-accent-tint-ink">
                {percent(checkIns.rate)}
              </Num>
            </div>
            <p className="pb-2 text-[14px] leading-relaxed text-text-muted">
              <Num>{formatNumber(checkIns.submittedThisWeek)}</Num> مراجعة وصلت
              خلال آخر 7 أيام، مقابل{" "}
              <Num>{formatNumber(checkIns.assigned)}</Num> نموذج معيّن على
              متدربين نشطين.
            </p>
          </div>
        )}
      </section>

      <SignupStrip points={signups} />
    </div>
  );
}
