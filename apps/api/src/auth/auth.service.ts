import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@wizzapp/shared';
import type {
  AuthenticatedUser,
  CoachSetupLookupResponse,
  JwtPayload,
  LoginResponse,
  PasswordChangedResponse,
} from '@wizzapp/shared';
import { createHash, timingSafeEqual } from 'node:crypto';
import { AuthRepository, type CoachSetupCandidate } from './auth.repository';
import { AcceptCoachSetupDto } from './dto/accept-coach-setup.dto';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import { InviteService } from './invite.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { PasswordService } from './password.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly accounts: AuthRepository,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
    private readonly invites: InviteService,
  ) {}

  async login(dto: LoginDto): Promise<LoginResponse> {
    const email = dto.email.trim().toLowerCase();

    // Admin first, then trainer, then client. The three tables share a unique
    // email space in practice, so at most one branch can match; the order is
    // only about which lookup to spend first.
    const admin = await this.accounts.findAdminByEmail(email);
    if (admin) {
      return this.issue(admin, Role.Admin, dto.password);
    }

    const trainer = await this.accounts.findTrainerByEmail(email);
    if (trainer) {
      // Check the password first regardless, so a suspended account cannot be
      // distinguished from a live one by how fast the request comes back.
      const response = await this.issue(trainer, Role.Trainer, dto.password);
      if (trainer.deactivatedAt) {
        throw new UnauthorizedException(DEACTIVATED_MESSAGE);
      }
      return response;
    }

    const client = await this.accounts.findClientByEmail(email);
    if (client) {
      // Check the password first regardless, so an archived account cannot be
      // distinguished from a live one by how fast the request comes back.
      const response = await this.issue(client, Role.Client, dto.password);
      if (client.archivedAt) {
        throw new UnauthorizedException(ARCHIVED_MESSAGE);
      }
      return response;
    }

    // Run a hash comparison against a dummy value even when no account exists,
    // so response timing does not reveal which emails are registered.
    await this.passwords.compare(dto.password, DUMMY_HASH);
    throw new UnauthorizedException('البريد الإلكتروني أو كلمة المرور غير صحيحة');
  }

  /**
   * Changes the caller's own password. Proving the current one matters even
   * though the caller already holds a valid token: a token left behind on a
   * shared device should not be enough to lock its owner out of the account.
   *
   * Every token issued under the old password stops working, the caller's own
   * included, so the caller gets a new one back.
   */
  async changePassword(
    user: AuthenticatedUser,
    dto: ChangePasswordDto,
  ): Promise<PasswordChangedResponse> {
    const account = await this.accounts.findAccountById(user.role, user.id);
    if (!account) {
      throw new UnauthorizedException('الحساب لم يعد موجودًا');
    }

    // 400, not 401: the caller's token is perfectly valid — one field of the
    // body is wrong. The web client treats any 401 as an expired session and
    // signs the user out, so a mistyped password must not look like one.
    const matches = await this.passwords.compare(
      dto.currentPassword,
      account.passwordHash ?? DUMMY_HASH,
    );
    if (!matches) {
      throw new BadRequestException('كلمة المرور الحالية غير صحيحة');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('كلمة المرور الجديدة مطابقة للحالية');
    }

    const passwordHash = await this.passwords.hash(dto.newPassword);
    await this.accounts.updatePassword(user.role, user.id, passwordHash);

    return { accessToken: await this.sign(user.id, user.role, passwordHash) };
  }

  /** Resolves the JWT payload into the principal attached to the request. */
  async validatePayload(payload: JwtPayload): Promise<AuthenticatedUser> {
    const account =
      payload.role === Role.Trainer
        ? await this.accounts.findTrainerById(payload.sub)
        : payload.role === Role.Client
          ? await this.accounts.findClientById(payload.sub)
          : payload.role === Role.Admin
            ? await this.accounts.findAdminById(payload.sub)
            : null;

    // The account may have been deleted since the token was issued.
    if (!account) {
      throw new UnauthorizedException('الحساب لم يعد موجودًا');
    }

    // Archiving has to bite here too. Tokens live for days, so checking only
    // at login would leave an archived client signed in for the rest of the
    // week.
    if ('archivedAt' in account && account.archivedAt) {
      throw new UnauthorizedException(ARCHIVED_MESSAGE);
    }

    // The same argument for a coach an admin has suspended — and it matters
    // more, because a coach holds other people's data.
    if ('deactivatedAt' in account && account.deactivatedAt) {
      throw new UnauthorizedException(DEACTIVATED_MESSAGE);
    }

    // Changing a password is how someone shuts out whoever learned the old
    // one, so a session opened with the old one has to end with it.
    if (!account.passwordHash || !sameMark(payload.pwd, passwordMark(account.passwordHash))) {
      throw new UnauthorizedException('انتهت الجلسة، سجّل دخولك من جديد');
    }

    return { id: account.id, role: payload.role, email: account.email, name: account.name };
  }

  /**
   * `GET /auth/invite/:token` — v0.5 F12.
   *
   * Public, so it says as little as possible: the client's name if the invite
   * is live, and one generic message for every other case. Expired, already
   * used, unknown and archived all look identical from outside.
   */
  async lookupInvite(token: string): Promise<{ clientName: string }> {
    const client = await this.resolveInvite(token);
    return { clientName: client.name };
  }

  /**
   * `POST /auth/accept-invite` — v0.5 F12.
   *
   * Sets the password and signs them straight in, so the trainer never knows
   * it and the client never has to log in twice.
   */
  async acceptInvite(dto: AcceptInviteDto): Promise<LoginResponse> {
    const client = await this.resolveInvite(dto.token);
    const passwordHash = await this.passwords.hash(dto.password);

    await this.accounts.acceptInvite(client.id, passwordHash);

    return this.issue({ ...client, passwordHash }, Role.Client, dto.password);
  }

  /**
   * `GET /auth/coach-setup/:token`
   *
   * The coach half of the admin's "register a coach" and "issue a reset"
   * actions. Public and guessable by construction, so it says as little as the
   * trainee invite above: the coach's name if the link is live, and one
   * generic message for every other case.
   */
  async lookupCoachSetup(token: string): Promise<CoachSetupLookupResponse> {
    const coach = await this.resolveCoachSetup(token);
    // Whether this is a first password or a replacement is the one extra fact
    // the page needs, and it gives nothing away: the holder of a live link
    // already has the account.
    return { coachName: coach.name, isReset: coach.passwordHash !== null };
  }

  /**
   * `POST /auth/coach-setup`
   *
   * Sets the password and signs them straight in, so the admin never knows it
   * and the coach never has to log in twice. Setting it changes the `pwd`
   * claim, which ends every session opened under the old password — which is
   * the point of a reset.
   */
  async acceptCoachSetup(dto: AcceptCoachSetupDto): Promise<LoginResponse> {
    const coach = await this.resolveCoachSetup(dto.token);
    const passwordHash = await this.passwords.hash(dto.password);

    await this.accounts.acceptCoachSetup(coach.id, passwordHash);

    return this.issue({ ...coach, passwordHash }, Role.Trainer, dto.password);
  }

  /**
   * The shared half of the two endpoints above. Never explains itself.
   *
   * Unlike a trainee's invite this does *not* refuse an account that already
   * has a password — a reset has to work for exactly that account. What keeps
   * the link single-use is that accepting it clears both columns in one write.
   */
  private async resolveCoachSetup(token: string): Promise<CoachSetupCandidate> {
    const coach = await this.accounts.findTrainerBySetupHash(this.invites.hash(token));

    if (
      !coach ||
      !coach.setupTokenHash ||
      !this.invites.matches(coach.setupTokenHash, this.invites.hash(token)) ||
      this.invites.isExpired(coach.setupExpiresAt) ||
      coach.deactivatedAt !== null
    ) {
      throw new BadRequestException(INVALID_SETUP_MESSAGE);
    }

    return coach;
  }

  /** The shared half of the two endpoints above. Never explains itself. */
  private async resolveInvite(token: string) {
    const client = await this.accounts.findClientByInviteHash(this.invites.hash(token));

    if (
      !client ||
      !client.inviteTokenHash ||
      !this.invites.matches(client.inviteTokenHash, this.invites.hash(token)) ||
      this.invites.isExpired(client.inviteExpiresAt) ||
      client.passwordHash !== null ||
      client.archivedAt !== null
    ) {
      throw new BadRequestException(INVALID_INVITE_MESSAGE);
    }

    return client;
  }

  private async issue(
    account: { id: string; name: string; email: string; passwordHash: string | null },
    role: Role,
    password: string,
  ): Promise<LoginResponse> {
    // v0.5 F12: a client whose invite is still outstanding has no hash. The
    // refusal is the generic one, and it still costs a comparison — otherwise
    // the response time tells an attacker which addresses are pending invites.
    const matches = await this.passwords.compare(password, account.passwordHash ?? DUMMY_HASH);
    if (!matches || !account.passwordHash) {
      throw new UnauthorizedException('البريد الإلكتروني أو كلمة المرور غير صحيحة');
    }

    return {
      accessToken: await this.sign(account.id, role, account.passwordHash),
      role,
      user: { id: account.id, name: account.name, email: account.email },
    };
  }

  private sign(id: string, role: Role, passwordHash: string): Promise<string> {
    const payload: JwtPayload = { sub: id, role, pwd: passwordMark(passwordHash) };
    return this.jwt.signAsync(payload);
  }
}

/**
 * A short digest of the stored hash. bcrypt salts every hash, so this changes
 * whenever the password is set, and it gives away nothing about either.
 */
export function passwordMark(passwordHash: string): string {
  return createHash('sha256').update(passwordHash).digest('base64url').slice(0, 22);
}

/** Tokens from before the mark existed carry none, and are refused. */
function sameMark(given: unknown, expected: string): boolean {
  if (typeof given !== 'string' || given.length !== expected.length) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** One message for every way an invite can fail, so it reveals nothing. */
const INVALID_INVITE_MESSAGE = 'الرابط غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا من مدربك.';

/** Says the account is closed without hinting at why, or by whom. */
const ARCHIVED_MESSAGE = 'هذا الحساب موقوف. تواصل مع مدربك.';

/** The same, for a coach an admin suspended. Points at the only party who can
    undo it without naming them as an administrator. */
const DEACTIVATED_MESSAGE = 'هذا الحساب موقوف. تواصل مع إدارة المنصة.';

/** One message for every way a coach setup link can fail, so it reveals nothing. */
const INVALID_SETUP_MESSAGE =
  'الرابط غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا من إدارة المنصة.';

/** A real bcrypt hash of a value nobody can guess; only used to equalise timing. */
const DUMMY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO6b5T3dGX4z3n0lQm0K4qBqNqQ8oNQZa';
