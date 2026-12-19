"use client";

import { ApiRoutes } from "@wizzapp/shared";
import type { AdminCoachDetail, CoachSetupLinkResponse } from "@wizzapp/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AuditList } from "@/components/admin/AuditList";
import { SetupLinkPanel } from "@/components/admin/SetupLinkPanel";
import { TraineeTable } from "@/components/admin/TraineeTable";
import {
  COACH_STATE_LABELS,
  STATE_TONES,
  coachState,
} from "@/components/admin/adminCopy";
import { Badge, ErrorNote, Loading } from "@/components/ui/Feedback";
import { Num, formatNumber } from "@/components/ui/Num";
import { useToast } from "@/components/ui/Toast";
import { ApiError, api } from "@/lib/api";
import { longDate } from "@/lib/format";
import { useApi } from "@/lib/useApi";

const WEEKDAYS = [
  "الاثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
  "الأحد",
];

/**
 * One coach: who they are, what they hold, and the three things an operator
 * can do to the account.
 *
 * The roster is shown read-only on purpose. An operator can see that a coach
 * has fourteen trainees and move one of them, but cannot open a trainee's
 * programme or logs — that is the coach's working data, and a console that
 * could read it would make every coach's clients readable by whoever holds
 * this login.
 */
export default function CoachDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { notify } = useToast();

  const coach = useApi<AdminCoachDetail>(
    (signal) =>
      api.get<AdminCoachDetail>(
        ApiRoutes.admin.coachById(id),
        undefined,
        signal,
      ),
    [id],
  );

  const [issued, setIssued] = useState<CoachSetupLinkResponse | null>(null);
  const [busy, setBusy] = useState(false);

  async function issueReset() {
    setBusy(true);
    try {
      const result = await api.post<CoachSetupLinkResponse>(
        ApiRoutes.admin.coachPasswordReset(id),
      );
      setIssued(result);
      notify("تم إصدار رابط جديد");
      coach.reload();
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : "تعذّر إصدار الرابط",
        "bad",
      );
    } finally {
      setBusy(false);
    }
  }

  async function setSuspended(suspend: boolean) {
    const name = coach.data?.name ?? "";
    // House convention is window.confirm for anything destructive. The copy
    // avoids a counted noun so it needs no plural agreement — `counted()`
    // returns a ReactNode and cannot go in here.
    const question = suspend
      ? `إيقاف حساب ${name}؟\n\nلن يتمكّن من الدخول إلى التطبيق، وتنتهي كل جلساته الحالية فورًا. متدربوه وبرامجه وسجلّاتهم تبقى محفوظة بالكامل، ويمكنك إعادته في أي وقت.`
      : `إعادة تفعيل حساب ${name}؟\n\nسيتمكّن من الدخول إلى التطبيق بكلمة مروره السابقة.`;
    if (!window.confirm(question)) return;

    setBusy(true);
    try {
      if (suspend) {
        await api.post(ApiRoutes.admin.coachDeactivate(id));
        notify("تم إيقاف الحساب");
      } else {
        await api.del(ApiRoutes.admin.coachDeactivate(id));
        notify("تم إعادة تفعيل الحساب");
      }
      setIssued(null);
      coach.reload();
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : "تعذّر تنفيذ الإجراء",
        "bad",
      );
    } finally {
      setBusy(false);
    }
  }

  if (coach.loading) return <Loading />;
  if (coach.error || !coach.data) {
    return (
      <div className="flex max-w-[1060px] flex-col gap-[22px]">
        <BackLink />
        <ErrorNote
          message={coach.error?.message ?? "تعذّر تحميل بيانات المدرب"}
          onRetry={coach.reload}
        />
      </div>
    );
  }

  const data = coach.data;
  const state = coachState(data);
  const suspended = data.deactivatedAt !== null;

  return (
    <div className="flex max-w-[1060px] flex-col gap-[22px]">
      <BackLink />

      <header className="flex flex-col gap-4 rounded-[16px] border border-line-soft bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-[family-name:var(--font-display)] text-[32px] leading-tight font-bold">
                {data.name}
              </h1>
              <Badge tone={STATE_TONES[state]}>
                {COACH_STATE_LABELS[state]}
              </Badge>
            </div>
            <p
              dir="ltr"
              className="mt-1 text-start text-[14px] text-text-muted"
            >
              {data.email}
            </p>
            <p className="mt-1 text-[13px] text-text-faint">
              انضم في {longDate(data.createdAt.slice(0, 10))}
              {data.deactivatedAt &&
                ` · أوقف في ${longDate(data.deactivatedAt.slice(0, 10))}`}
              {` · أسبوعه يبدأ ${WEEKDAYS[data.weekStartDay - 1]}`}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {!suspended && (
              <button
                type="button"
                onClick={issueReset}
                disabled={busy}
                className="flex h-12 items-center rounded-full border border-border px-5 text-[14.5px] font-semibold transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
              >
                {data.setupStatus === "INVITED"
                  ? "أصدر رابط تفعيل جديد"
                  : "إعادة تعيين كلمة المرور"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSuspended(!suspended)}
              disabled={busy}
              className={
                suspended
                  ? "flex h-12 items-center rounded-full bg-accent-pressed px-5 text-[14.5px] font-bold text-white transition-colors hover:bg-brand-ink disabled:cursor-not-allowed disabled:opacity-50"
                  : "flex h-12 items-center rounded-full border border-bad/40 px-5 text-[14.5px] font-semibold text-bad transition-colors hover:bg-bad-ghost disabled:cursor-not-allowed disabled:opacity-50"
              }
            >
              {suspended ? "إعادة تفعيل الحساب" : "إيقاف الحساب"}
            </button>
          </div>
        </div>

        {data.setupStatus === "INVITED" && !suspended && (
          <p className="rounded-[12px] border border-warn/30 bg-warn-ghost px-4 py-3 text-[13.5px] leading-relaxed text-warn">
            هذا المدرب لم يفعّل حسابه بعد — لا كلمة مرور لديه ولا يستطيع الدخول.
            إن ضاع رابطه أو انتهت صلاحيته، فأصدر واحدًا جديدًا.
          </p>
        )}
      </header>

      {issued && (
        <SetupLinkPanel
          url={issued.setupUrl}
          expiresAt={issued.expiresAt}
          isReset={data.setupStatus === "ACTIVE"}
        />
      )}

      <section className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
        <Tile label="متدربون نشطون" value={data.traineeCount} />
        <Tile label="متدربون مؤرشفون" value={data.archivedTraineeCount} />
        <Tile label="برامج منشورة" value={data.publishedProgramCount} />
        <Tile label="جداول جاهزة" value={data.templateCount} />
        <Tile label="تمارين بالمكتبة" value={data.libraryItemCount} />
        <Tile label="نماذج مراجعة" value={data.checkInFormCount} />
      </section>

      <section className="flex flex-col gap-3.5">
        <h2 className="font-[family-name:var(--font-display)] text-[22px] font-bold">
          متدربو هذا المدرب
        </h2>
        <TraineeTable
          trainees={data.trainees}
          emptyMessage="لا متدربين لديه بعد."
          onChanged={coach.reload}
        />
      </section>

      <section className="flex flex-col gap-3.5">
        <h2 className="font-[family-name:var(--font-display)] text-[22px] font-bold">
          إجراءات على هذا الحساب
        </h2>
        <AuditList
          entries={data.recentActions}
          currentCoachId={data.id}
          emptyMessage="لا توجد إجراءات إدارية على هذا الحساب بعد."
        />
      </section>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/admin/coaches"
      className="flex min-h-11 w-fit items-center text-[14px] font-semibold text-text-muted transition-colors hover:text-accent-pressed"
    >
      ← رجوع إلى المدربين
    </Link>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[14px] bg-surface px-5 py-[18px]">
      <p className="text-[13px] font-semibold text-text-muted">{label}</p>
      <Num className="stat-num mt-1 text-[28px] text-text">
        {formatNumber(value)}
      </Num>
    </div>
  );
}
