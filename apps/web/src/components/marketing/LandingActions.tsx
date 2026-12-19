"use client";

import Link from "next/link";
import { homeFor, useAuth } from "@/lib/auth";
import styles from "./landing.module.css";

/**
 * The top bar's actions.
 *
 * This used to be a single «تسجيل دخول» button, which was the page's problem
 * in miniature: the only action a first-time visitor could take led to a form
 * for an account he cannot create. The request-access form is now the action,
 * and login is a quiet text link beside it for the few people who already have
 * an account.
 *
 * While the session is still being restored we show the visitor version — that
 * is the common case, and it never sends anyone somewhere they cannot go.
 */
export function NavActions() {
  const { user, loading } = useAuth();

  if (!loading && user) {
    return (
      <Link
        href={homeFor(user.role)}
        className={`${styles.btn} ${styles.btnHeader}`}
      >
        افتح لوحتي
      </Link>
    );
  }

  return (
    <>
      <Link href="/login" className={`${styles.quietLink} ${styles.hideSm}`}>
        تسجيل دخول
      </Link>
      <a href="#start" className={`${styles.btn} ${styles.btnHeader}`}>
        اطلب حسابك
      </a>
    </>
  );
}
