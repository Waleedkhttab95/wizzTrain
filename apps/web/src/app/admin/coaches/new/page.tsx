"use client";

import { ApiRoutes } from "@wizzapp/shared";
import type { CoachSetupLinkResponse } from "@wizzapp/shared";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { SetupLinkPanel } from "@/components/admin/SetupLinkPanel";
import { ErrorNote } from "@/components/ui/Feedback";
import { GhostPill, PillField, PrimaryPill } from "@/components/ui/PillField";
import { useToast } from "@/components/ui/Toast";
import { ApiError, api } from "@/lib/api";
import { nameError } from "@/lib/clientForm";

/**
 * Registering a coach.
 *
 * Two fields, and no password — not even an optional one. The API's DTO has no
 * password field at all and rejects a request carrying one, so a form offering
 * it would be lying about what the platform does. The admin's part ends with
 * handing over the link this produces.
 */
export default function NewCoachPage() {
  const { notify } = useToast();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** The one-time link, shown once the account exists. */
  const [issued, setIssued] = useState<CoachSetupLinkResponse | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();

    const found: { name?: string; email?: string } = {};
    const nameProblem = nameError(name);
    if (nameProblem) found.name = nameProblem;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      found.email = "صيغة البريد الإلكتروني غير صحيحة";
    }
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    setSaving(true);
    setSubmitError(null);

    try {
      const result = await api.post<CoachSetupLinkResponse>(
        ApiRoutes.admin.coaches,
        {
          name: name.trim(),
          email: email.trim().toLowerCase(),
        },
      );
      notify("تم إنشاء حساب المدرب");
      setIssued(result);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setSubmitError(caught.fieldMessages[0] ?? caught.message);
        if (caught.status === 409) setErrors({ email: caught.message });
      } else {
        setSubmitError("تعذّر إنشاء الحساب");
      }
      setSaving(false);
    }
  }

  // The link replaces the form once the account exists: there is nothing left
  // to fill in, and the token is the only thing on this screen that matters.
  if (issued) {
    return (
      <div className="flex max-w-[720px] flex-col gap-6">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-[36px] font-bold">
            تم إنشاء الحساب
          </h1>
          <p className="text-[15px] text-text-muted">{name.trim()}</p>
        </div>

        <SetupLinkPanel url={issued.setupUrl} expiresAt={issued.expiresAt} />

        <div className="flex flex-wrap gap-2.5">
          <Link
            href={`/admin/coaches/${issued.coachId}`}
            className="flex h-12 items-center rounded-full bg-accent-pressed px-6 text-[15px] font-bold text-white transition-colors hover:bg-brand-ink"
          >
            افتح ملف المدرب
          </Link>
          <Link
            href="/admin/coaches"
            className="flex h-12 items-center rounded-full border border-border px-6 text-[15px] font-semibold text-text-muted transition-colors hover:bg-surface-alt"
          >
            رجوع إلى القائمة
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex max-w-[720px] flex-col gap-6">
      <div>
        <Link
          href="/admin/coaches"
          className="flex min-h-11 w-fit items-center text-[14px] font-semibold text-text-muted transition-colors hover:text-accent-pressed"
        >
          ← رجوع إلى المدربين
        </Link>
        <h1 className="font-[family-name:var(--font-display)] text-[36px] font-bold">
          مدرب جديد
        </h1>
      </div>

      <form
        onSubmit={submit}
        noValidate
        className="flex flex-col gap-5 rounded-[16px] border border-line-soft bg-surface p-7"
      >
        {submitError && <ErrorNote message={submitError} />}

        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
          <PillField
            label="اسم المدرب"
            placeholder="مثال: فهد الحربي"
            autoComplete="off"
            value={name}
            error={errors.name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((current) => ({ ...current, name: undefined }));
            }}
          />
          <PillField
            label="البريد الإلكتروني"
            type="email"
            latin
            placeholder="coach@mail.com"
            autoComplete="off"
            value={email}
            error={errors.email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors((current) => ({ ...current, email: undefined }));
            }}
          />
        </div>

        <p className="rounded-[14px] bg-surface-alt px-5 py-3.5 text-[13.5px] leading-relaxed text-text-muted">
          لا تحتاج إلى ضبط كلمة مرور، ولا تستطيع. نُنشئ رابط تفعيل تُرسله إلى
          المدرب، وهو يختار كلمته بنفسه — فلا تمرّ من يدك ولا تُعرض لك أبدًا.
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <GhostPill
            type="button"
            onClick={() => {
              setName("");
              setEmail("");
              setErrors({});
            }}
            disabled={saving}
          >
            تفريغ الحقول
          </GhostPill>

          <PrimaryPill type="submit" disabled={saving}>
            {saving ? "جارٍ الإنشاء…" : "إنشاء الحساب ورابط التفعيل"}
          </PrimaryPill>
        </div>
      </form>
    </div>
  );
}
