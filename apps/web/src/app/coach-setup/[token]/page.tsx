"use client";

import { ApiRoutes } from "@wizzapp/shared";
import type { CoachSetupLookupResponse, LoginResponse } from "@wizzapp/shared";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Brand } from "@/components/shell/Brand";
import { Button } from "@/components/ui/Button";
import { ErrorNote, Spinner } from "@/components/ui/Feedback";
import { Field } from "@/components/ui/Field";
import { ApiError, api, tokenStore } from "@/lib/api";
import { homeFor, useAuth } from "@/lib/auth";

/**
 * Where a coach's setup link lands — the counterpart of `/invite/[token]`.
 *
 * The coach sees their own name, chooses a password, and is signed in by the
 * same request. The admin never learns it, and the coach never meets the login
 * screen. When the link is a reset rather than a first password, the page says
 * so, because somebody who did not ask for one needs to know what just
 * happened to their account.
 *
 * Every failure the API can return — expired, already spent, unknown,
 * suspended — comes back as one message. That is deliberate on the server
 * side, and this page must not try to be more helpful than it.
 */
export default function CoachSetupPage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [lookup, setLookup] = useState<CoachSetupLookupResponse | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Somebody already signed in has no business here.
  useEffect(() => {
    if (user) router.replace(homeFor(user.role));
  }, [user, router]);

  useEffect(() => {
    let cancelled = false;

    api
      .get<CoachSetupLookupResponse>(ApiRoutes.coachSetup.lookup(token))
      .then((result) => {
        if (!cancelled) setLookup(result);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setLookupError(
          caught instanceof ApiError
            ? caught.message
            : "تعذّر فتح الرابط. حاول مرة أخرى.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
      return;
    }
    if (password !== confirm) {
      setError("الكلمتان غير متطابقتين");
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.post<LoginResponse>(
        ApiRoutes.coachSetup.accept,
        {
          token,
          password,
        },
      );
      // The response signs them in. Store the token and send them to their own
      // section with a full navigation, so AuthProvider restores the session
      // from /auth/me rather than from state this page happens to hold.
      tokenStore.set(result.accessToken);
      window.location.replace(homeFor(result.role));
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "تعذّر ضبط كلمة المرور",
      );
      setSubmitting(false);
    }
  }

  const isReset = lookup?.isReset ?? false;

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-5 py-10">
      <div
        className="brand-dots pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-40 start-1/2 size-[520px] -translate-x-1/2 rounded-full bg-surface-alt opacity-70"
        aria-hidden="true"
      />

      <div className="rise relative w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center gap-4 text-center">
          <Brand size={44} />
          {lookup && (
            <div>
              <h1 className="text-[26px] leading-tight font-extrabold">
                أهلًا {lookup.coachName}
              </h1>
              <p className="mt-1.5 text-[14px] leading-relaxed text-text-muted">
                {isReset
                  ? "اختر كلمة مرور جديدة. كل جهاز مسجَّل دخوله بحسابك سيخرج منه بعد أن تختارها."
                  : "اختر كلمة مرور وابدأ — هذا كل المطلوب."}
              </p>
            </div>
          )}
        </div>

        {lookupError ? (
          <div className="flex flex-col gap-4 rounded-[24px] border border-line-soft bg-surface p-6 text-center shadow-[0_22px_40px_-26px_rgba(11,16,51,.45)]">
            <ErrorNote message={lookupError} />
            <p className="text-[13.5px] leading-relaxed text-text-muted">
              ضبطت كلمة مرورك من قبل؟ سجّل دخولك مباشرة.
            </p>
            <Link
              href="/login"
              className="grid h-13 place-items-center rounded-full bg-accent text-[15px] font-bold text-accent-ink transition-colors hover:bg-accent-hover"
            >
              تسجيل دخول
            </Link>
          </div>
        ) : lookup === null ? (
          <div className="grid place-items-center py-10">
            <Spinner />
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            className="flex flex-col gap-4 rounded-[24px] border border-line-soft bg-surface p-6 shadow-[0_22px_40px_-26px_rgba(11,16,51,.45)]"
            noValidate
          >
            {error && <ErrorNote message={error} />}

            <Field
              label="كلمة المرور"
              type="password"
              autoComplete="new-password"
              dir="ltr"
              className="text-start"
              hint="8 أحرف على الأقل"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <Field
              label="أعد كتابتها"
              type="password"
              autoComplete="new-password"
              dir="ltr"
              className="text-start"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />

            <Button
              type="submit"
              variant="accent"
              size="lg"
              full
              loading={submitting}
              className="mt-1"
            >
              {submitting
                ? "جارٍ الحفظ…"
                : isReset
                  ? "احفظ كلمة المرور الجديدة"
                  : "فعّل حسابي"}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
