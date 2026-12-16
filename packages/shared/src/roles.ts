/** The two account types in the platform. Encoded in the JWT `role` claim. */
export const Role = {
  Trainer: 'trainer',
  Client: 'client',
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
