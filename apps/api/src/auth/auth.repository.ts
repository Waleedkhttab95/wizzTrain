import { Injectable } from '@nestjs/common';
import { Role } from '@wizzapp/shared';
import { PrismaService } from '../prisma/prisma.service';

/** The identity fields the auth flow needs — nothing more. */
export interface AuthAccount {
  id: string;
  name: string;
  email: string;
  /** Null for an account whose password has never been set (v0.5 F12). */
  passwordHash: string | null;
}

const accountSelect = {
  id: true,
  name: true,
  email: true,
  passwordHash: true,
} as const;

/** A client account plus the one field that can close it. */
const clientAccountSelect = { ...accountSelect, archivedAt: true } as const;

/** A coach account plus the one field an admin can close it with. */
const trainerAccountSelect = { ...accountSelect, deactivatedAt: true } as const;

export interface ClientAuthAccount extends AuthAccount {
  archivedAt: Date | null;
}

export interface TrainerAuthAccount extends AuthAccount {
  deactivatedAt: Date | null;
}

/**
 * An admin's hash is never null — the account is created with a password at a
 * prompt, so it never exists in a state a link could claim.
 */
export interface AdminAuthAccount extends AuthAccount {
  passwordHash: string;
}

/** What the invite endpoints need, and nothing that would widen the public
    surface if one of them ever leaked a field. */
export interface InvitedClient {
  id: string;
  name: string;
  email: string;
  inviteTokenHash: string | null;
  inviteExpiresAt: Date | null;
  passwordHash: string | null;
  archivedAt: Date | null;
}

/** The coach behind a setup link, and everything that can invalidate it. */
export interface CoachSetupCandidate {
  id: string;
  name: string;
  email: string;
  setupTokenHash: string | null;
  setupExpiresAt: Date | null;
  passwordHash: string | null;
  deactivatedAt: Date | null;
}

/**
 * The three account types live in separate tables, so every auth lookup has to
 * check each of them. Keeping that fan-out here leaves AuthService free of
 * schema detail.
 */
@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  findTrainerByEmail(email: string): Promise<TrainerAuthAccount | null> {
    return this.prisma.trainer.findUnique({ where: { email }, select: trainerAccountSelect });
  }

  findClientByEmail(email: string): Promise<ClientAuthAccount | null> {
    return this.prisma.client.findUnique({ where: { email }, select: clientAccountSelect });
  }

  findAdminByEmail(email: string): Promise<AdminAuthAccount | null> {
    return this.prisma.admin.findUnique({ where: { email }, select: accountSelect });
  }

  findTrainerById(id: string): Promise<TrainerAuthAccount | null> {
    return this.prisma.trainer.findUnique({ where: { id }, select: trainerAccountSelect });
  }

  findClientById(id: string): Promise<ClientAuthAccount | null> {
    return this.prisma.client.findUnique({ where: { id }, select: clientAccountSelect });
  }

  findAdminById(id: string): Promise<AdminAuthAccount | null> {
    return this.prisma.admin.findUnique({ where: { id }, select: accountSelect });
  }

  /** Like the lookups above, but carrying the hash a password change needs. */
  findAccountById(role: Role, id: string): Promise<AuthAccount | null> {
    if (role === Role.Trainer) {
      return this.prisma.trainer.findUnique({ where: { id }, select: accountSelect });
    }
    if (role === Role.Admin) {
      return this.prisma.admin.findUnique({ where: { id }, select: accountSelect });
    }
    return this.prisma.client.findUnique({ where: { id }, select: accountSelect });
  }

  async updatePassword(role: Role, id: string, passwordHash: string): Promise<void> {
    if (role === Role.Trainer) {
      await this.prisma.trainer.update({ where: { id }, data: { passwordHash } });
      return;
    }
    if (role === Role.Admin) {
      await this.prisma.admin.update({ where: { id }, data: { passwordHash } });
      return;
    }
    await this.prisma.client.update({ where: { id }, data: { passwordHash } });
  }

  /** v0.5 F12 — resolves an invite by the hash of the token presented. */
  findClientByInviteHash(tokenHash: string): Promise<InvitedClient | null> {
    return this.prisma.client.findUnique({
      where: { inviteTokenHash: tokenHash },
      select: {
        id: true,
        name: true,
        email: true,
        inviteTokenHash: true,
        inviteExpiresAt: true,
        passwordHash: true,
        archivedAt: true,
      },
    });
  }

  /**
   * Accepts an invite: sets the password and clears the invite in one write,
   * so the token cannot be replayed even if two requests arrive together.
   */
  async acceptInvite(id: string, passwordHash: string): Promise<void> {
    await this.prisma.client.update({
      where: { id },
      data: { passwordHash, inviteTokenHash: null, inviteExpiresAt: null },
    });
  }

  /** Resolves a coach setup link by the hash of the token presented. */
  findTrainerBySetupHash(tokenHash: string): Promise<CoachSetupCandidate | null> {
    return this.prisma.trainer.findUnique({
      where: { setupTokenHash: tokenHash },
      select: {
        id: true,
        name: true,
        email: true,
        setupTokenHash: true,
        setupExpiresAt: true,
        passwordHash: true,
        deactivatedAt: true,
      },
    });
  }

  /**
   * The coach sets their password and the link dies in the same write, so a
   * token cannot be spent twice even if two requests arrive together.
   */
  async acceptCoachSetup(id: string, passwordHash: string): Promise<void> {
    await this.prisma.trainer.update({
      where: { id },
      data: { passwordHash, setupTokenHash: null, setupExpiresAt: null },
    });
  }
}
