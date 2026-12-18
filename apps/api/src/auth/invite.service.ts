import { Inject, Injectable } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { appConfig } from '../config/app.config';

/** How long an invite stays usable (v0.5 §F12). */
const INVITE_TTL_DAYS = 7;

/**
 * A coach's setup link is shorter-lived than a trainee's invite.
 *
 * A trainee's week is generous because the coach often sends it and then
 * chases. A coach's link is handed over by an admin who is usually already in
 * touch, and it is the more valuable of the two: following it yields an
 * account that manages other people's accounts.
 */
const COACH_SETUP_TTL_HOURS = 48;

export interface MintedInvite {
  /** Shown to the trainer exactly once. Never stored. */
  url: string;
  /** What goes in the database. */
  tokenHash: string;
  expiresAt: Date;
}

/**
 * Mints and checks client invite tokens (v0.5 F12).
 *
 * The raw token exists only in the response that creates it. What is stored is
 * its SHA-256, so a database leak hands over no usable invites — the same
 * reasoning as storing password hashes, and the reason this is a service
 * rather than three lines inside ClientsService.
 *
 * SHA-256 without a salt or a work factor is deliberate here and would be
 * wrong for a password: the token is 32 random bytes, so there is no
 * dictionary to attack and nothing a slow hash would buy. It also has to be
 * looked up by value, which a per-row salt would make impossible.
 */
@Injectable()
export class InviteService {
  constructor(@Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>) {}

  mint(): MintedInvite {
    return this.mintAt('invite', INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
  }

  /**
   * A coach's one-time link for setting their own password, after an admin
   * registers them or issues a reset.
   *
   * Same construction as a trainee's invite, and deliberately so: the admin
   * never chooses, sees or is told a password, exactly as a coach never learns
   * their trainee's. What differs is only the landing page and the shorter life.
   */
  mintCoachSetup(): MintedInvite {
    return this.mintAt('coach-setup', COACH_SETUP_TTL_HOURS * 60 * 60 * 1000);
  }

  private mintAt(path: string, ttlMs: number): MintedInvite {
    const token = randomBytes(32).toString('base64url');

    return {
      url: `${this.config.webBaseUrl}/${path}/${token}`,
      tokenHash: this.hash(token),
      expiresAt: new Date(Date.now() + ttlMs),
    };
  }

  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  /**
   * Constant-time comparison of two stored hashes.
   *
   * The lookup itself is by unique index, so this guards the final check
   * rather than the search — but a plain `===` on a secret-derived value is
   * the kind of detail that is free to get right and awkward to add later.
   */
  matches(a: string, b: string): boolean {
    const left = Buffer.from(a, 'utf8');
    const right = Buffer.from(b, 'utf8');
    if (left.length !== right.length) return false;
    return timingSafeEqual(left, right);
  }

  isExpired(expiresAt: Date | null): boolean {
    return expiresAt === null || expiresAt.getTime() <= Date.now();
  }
}
