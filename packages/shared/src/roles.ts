/**
 * The three account types in the platform. Encoded in the JWT `role` claim.
 *
 * `Trainer` and `Client` are the two that use the product: a coach (المدرب)
 * and the trainees they manage (المتدرب). `Admin` (مشرف النظام) sits above
 * both and uses it on nobody's behalf — it operates the platform itself.
 *
 * An admin has no trainees, no programmes and no data of their own, which is
 * why the role is a separate table rather than a flag on `Trainer`: a coach
 * who could be promoted is a coach who can be escalated, and every admin
 * route would then have to re-check a boolean it could forget to check.
 * Admins also cannot be created over HTTP at all — see `prisma/create-admin.ts`.
 */
export const Role = {
  Trainer: 'trainer',
  Client: 'client',
  Admin: 'admin',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

/** Shape of the decoded JWT payload issued by `POST /auth/login`. */
export interface JwtPayload {
  sub: string;
  role: Role;
  /**
   * Marks the password the token was issued under. Changing the password
   * changes the mark, which ends every session opened with the old one.
   */
  pwd: string;
}

/** The authenticated principal attached to every guarded request. */
export interface AuthenticatedUser {
  id: string;
  role: Role;
  email: string;
  name: string;
}
