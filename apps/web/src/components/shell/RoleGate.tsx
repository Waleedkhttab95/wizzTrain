'use client';

import type { Role } from '@wizzapp/shared';
import type { ReactNode } from 'react';
import { ErrorNote, Loading } from '@/components/ui/Feedback';
import { useAuth, useRequireRole } from '@/lib/auth';

/**
 * Holds a role's section back until the session is confirmed, so a protected
 * screen never flashes before the redirect. When the session can't be checked
 * — no network, server down — it says so and offers another go; the stored
 * sign-in is kept.
 */
export function RoleGate({ role, children }: { role: Role; children: ReactNode }) {
  const user = useRequireRole(role);
  const { sessionError, retrySession } = useAuth();

  if (user) return <>{children}</>;

  return (
    <main className="grid min-h-dvh place-items-center px-5">
      {sessionError ? (
        <div className="w-full max-w-[460px]">
          <ErrorNote message={sessionError} onRetry={retrySession} />
        </div>
      ) : (
        <Loading />
      )}
    </main>
  );
}
