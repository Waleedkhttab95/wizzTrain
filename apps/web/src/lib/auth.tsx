'use client';

import { ApiRoutes, Role } from '@wizzapp/shared';
import type { AuthenticatedUser, LoginResponse } from '@wizzapp/shared';
import { useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, api, setUnauthorizedHandler, tokenStore } from './api';

interface AuthState {
  user: AuthenticatedUser | null;
  /** True until the stored token has been checked against the API. */
  loading: boolean;
  /** Why the stored session couldn't be checked. It is kept, not thrown away. */
  sessionError: string | null;
  retrySession: () => void;
  login: (email: string, password: string) => Promise<AuthenticatedUser>;
  acceptInvite: (token: string, password: string) => Promise<AuthenticatedUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

/**
 * Where a role lands after signing in. `useRequireRole` also sends anyone who
 * wanders into the wrong section here, so every role in the union needs a
 * home — a missing branch would bounce them into a redirect loop.
 */
export function homeFor(role: Role): string {
  if (role === Role.Admin) return '/admin';
  return role === Role.Trainer ? '/trainer' : '/client';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    router.replace('/login');
  }, [router]);

  // A 401 from anywhere in the app means the token died — bounce to login
  // rather than letting a screen render half-empty.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      router.replace('/login');
    });
    return () => setUnauthorizedHandler(null);
  }, [router]);

  // Restore the session on load: the token is only trustworthy if the API
  // still recognises it, so ask rather than decode it here. Only the API
  // turning it down ends the session; a dropped connection says nothing.
  useEffect(() => {
    let cancelled = false;

    if (!tokenStore.get()) {
      setLoading(false);
      return;
    }

    api
      .get<AuthenticatedUser>('/auth/me')
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        if (caught instanceof ApiError && (caught.isUnauthorized || caught.status === 403)) {
          tokenStore.clear();
        } else {
          setSessionError(
            caught instanceof ApiError ? caught.message : 'تعذّر التحقق من حسابك، حاول مرة أخرى',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retrySession = useCallback(() => {
    setSessionError(null);
    setLoading(true);
    setAttempt((count) => count + 1);
  }, []);

  /** Shared by login and invite acceptance — both end in a signed-in session. */
  const adopt = useCallback((result: LoginResponse) => {
    tokenStore.set(result.accessToken);
    setSessionError(null);

    const me: AuthenticatedUser = {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      role: result.role,
    };
    setUser(me);
    return me;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await api.post<LoginResponse>('/auth/login', { email, password });
      return adopt(result);
    },
    [adopt],
  );

  /**
   * v0.5 F12 — the client sets their password from an invite link and is
   * signed in by the same response, so they never meet the login screen.
   */
  const acceptInvite = useCallback(
    async (token: string, password: string) => {
      const result = await api.post<LoginResponse>(ApiRoutes.invites.accept, { token, password });
      return adopt(result);
    },
    [adopt],
  );

  const value = useMemo(
    () => ({ user, loading, sessionError, retrySession, login, logout, acceptInvite }),
    [user, loading, sessionError, retrySession, login, logout, acceptInvite],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

/**
 * Guards a role's section of the app. Renders nothing while the session is
 * being restored, so a protected screen never flashes before the redirect.
 */
export function useRequireRole(role: Role): AuthenticatedUser | null {
  const { user, loading, sessionError } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading || sessionError) return;
    if (!user) {
      router.replace('/login');
    } else if (user.role !== role) {
      // Signed in, wrong section — send them to their own.
      router.replace(homeFor(user.role));
    }
  }, [user, loading, sessionError, role, router]);

  return user?.role === role ? user : null;
}

/** True when an error is just "this hasn't been set up yet" (spec: /active routes 404). */
export function isEmptyState(error: unknown): boolean {
  return error instanceof ApiError && error.isNotFound;
}
