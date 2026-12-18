"use client";

import { ACCESS_REQUEST, ApiRoutes, TRAINEE_BANDS } from "@wizzapp/shared";
import type { AccessRequestReceived, TraineeBand } from "@wizzapp/shared";
import { useId, useState } from "react";
import { ApiError, request } from "@/lib/api";
import styles from "./landing.module.css";

/**
 * The door the page did not have.
 *
 * Until this existed, every primary action on the landing page led to a login
 * form for an account a visitor cannot create — the page converted nobody by
 * construction. Three fields is the whole form: a name, a WhatsApp number, and
 * how many trainees he follows today.
 *
 * The third field is not decoration. It is the only segmentation data we have
 * on who is actually showing up, and it is a band rather than a figure because
 * nobody knows their exact count while filling in a form.
 *
 * Validation here is deliberately thinner than the API's: it catches the empty
 * field and the obviously-wrong number so the visitor is not made to wait for a
 * round trip, and then trusts the server for everything else. The API's message
 * is Arabic and ready to show, so a rejection is displayed verbatim rather than
 * reworded into something vaguer.
 */

const BAND_LABELS: Record<TraineeBand, string> = {
  UP_TO_5: "١ – ٥",
  FROM_6_TO_15: "٦ – ١٥",
  FROM_16_TO_30: "١٦ – ٣٠",
  OVER_30: "أكثر من ٣٠",
};

/** Mirrors the API's rule: `+` optional, then 9–15 digits once punctuation goes. */
function normalise(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, "");
  return digits.startsWith("+")
    ? `+${digits.slice(1).replace(/\+/g, "")}`
    : digits.replace(/\+/g, "");
}

export function RequestAccess() {
  const formId = useId();
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [band, setBand] = useState<TraineeBand | "">("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;

    const trimmedName = name.trim();
    if (trimmedName.length < ACCESS_REQUEST.nameMin) {
      setError("اكتب اسمك.");
      return;
    }

    const digits = normalise(whatsapp).replace("+", "");
    if (
      digits.length < ACCESS_REQUEST.whatsappMinDigits ||
      digits.length > ACCESS_REQUEST.whatsappMaxDigits
    ) {
      setError("اكتب رقم واتساب صحيحًا — مثال: 0501234567");
      return;
    }

    if (band === "") {
      setError("اختر عدد متدربيك اليوم.");
      return;
    }

    setError(null);
    setSending(true);
    try {
      await request<AccessRequestReceived>(ApiRoutes.accessRequests.create, {
        method: "POST",
        body: {
          name: trimmedName,
          whatsapp: normalise(whatsapp),
          traineeBand: band,
        },
        anonymous: true,
      });
      setSent(true);
    } catch (caught) {
      // 429 included: the API's own wording is clearer than "try again".
      setError(
        caught instanceof ApiError
          ? caught.message
          : "تعذّر إرسال الطلب، حاول مرة أخرى.",
      );
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className={styles.formDone} role="status">
        <span className={styles.formDoneMark} aria-hidden="true">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#0B1033"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </span>
        <p className={styles.formDoneTitle}>وصلنا طلبك</p>
        <p className={styles.formDoneText}>
          سنتواصل معك على واتساب خلال يوم عمل. لا يصلك شيء قبل ذلك — لا رسالة
          تلقائية ولا بريد، لأن ردّنا يكتبه إنسان.
        </p>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className={styles.formField}>
        <label className={styles.formLabel} htmlFor={`${formId}-name`}>
          الاسم
        </label>
        <input
          id={`${formId}-name`}
          className={styles.formInput}
          type="text"
          name="name"
          autoComplete="name"
          maxLength={ACCESS_REQUEST.nameMax}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="مثال: فهد الحربي"
          required
        />
      </div>

      <div className={styles.formField}>
        <label className={styles.formLabel} htmlFor={`${formId}-whatsapp`}>
          رقم الواتساب
        </label>
        <input
          id={`${formId}-whatsapp`}
          className={`${styles.formInput} ${styles.ltr}`}
          type="tel"
          name="whatsapp"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          value={whatsapp}
          onChange={(event) => setWhatsapp(event.target.value)}
          placeholder="0501234567"
          required
        />
      </div>

      <div className={styles.formField}>
        <label className={styles.formLabel} htmlFor={`${formId}-band`}>
          كم متدربًا تتابع اليوم؟
        </label>
        <select
          id={`${formId}-band`}
          className={styles.formInput}
          name="traineeBand"
          value={band}
          onChange={(event) => setBand(event.target.value as TraineeBand)}
          required
        >
          <option value="">اختر…</option>
          {TRAINEE_BANDS.map((value) => (
            <option key={value} value={value}>
              {BAND_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className={styles.formError} role="alert">
          {error}
        </p>
      )}

      <button className={styles.formSubmit} type="submit" disabled={sending}>
        {sending ? "جارٍ الإرسال…" : "أرسل الطلب"}
      </button>

      <p className={styles.formNote}>
        لن نشارك رقمك مع أحد، ولن نضيفك إلى أي قائمة. نحفظ هذه الحقول الثلاثة
        وتاريخ الطلب، ولا شيء غيرها.
      </p>
    </form>
  );
}
