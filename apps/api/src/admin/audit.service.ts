import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ADMIN_AUDIT_PAGE_SIZE } from '@wizzapp/shared';
import type {
  AdminAction,
  AdminAuditDetail,
  AdminAuditEntry,
  AdminTargetType,
  AuthenticatedUser,
} from '@wizzapp/shared';
import { PrismaService } from '../prisma/prisma.service';

/** One thing an admin did, on its way into the log. */
export interface AuditRecord {
  admin: AuthenticatedUser;
  action: AdminAction;
  targetType: AdminTargetType;
  targetId: string;
  /** The target's name at the time. A snapshot, not a join. */
  targetLabel: string;
  detail?: AdminAuditDetail;
}

/**
 * Writes and reads the admin audit trail.
 *
 * An admin panel without one is hard to trust: these are the only actions in
 * the platform taken *about* an account by someone who does not own it, and
 * "who suspended this coach, and when" has to be answerable six months later
 * by somebody who was not there.
 *
 * Three decisions worth stating:
 *
 *   **Writes only.** There is no update and no delete, and nothing in the API
 *   calls one. A trail an admin can edit is not a trail.
 *
 *   **Snapshots, not joins.** The admin's name and email, and the target's
 *   name, are copied in at write time. Removing an admin account must not
 *   quietly erase what they did, and renaming a coach must not rewrite the
 *   history of a coach by that name.
 *
 *   **Actions, not reads.** Opening a page is not logged. Logging every page
 *   view would bury the handful of entries that matter under thousands that
 *   do not, and the five actions here are the whole mutating surface.
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditRecord): Promise<void> {
    await this.prisma.adminAuditLog.create({
      data: {
        adminId: entry.admin.id,
        adminName: entry.admin.name,
        adminEmail: entry.admin.email,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        targetLabel: entry.targetLabel,
        detail: (entry.detail ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  /**
   * The trail, newest first. `action` narrows by what was done, `targetId` to
   * one account's history — which is what the coach detail page shows.
   */
  async list(
    filter: { action?: AdminAction; targetId?: string; take?: number } = {},
  ): Promise<AdminAuditEntry[]> {
    const rows = await this.prisma.adminAuditLog.findMany({
      where: {
        ...(filter.action ? { action: filter.action } : {}),
        ...(filter.targetId ? { targetId: filter.targetId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(filter.take ?? ADMIN_AUDIT_PAGE_SIZE, ADMIN_AUDIT_PAGE_SIZE),
    });

    return rows.map((row) => ({
      id: row.id,
      at: row.createdAt.toISOString(),
      adminName: row.adminName,
      adminEmail: row.adminEmail,
      action: row.action,
      targetType: row.targetType as AdminTargetType,
      targetId: row.targetId,
      targetLabel: row.targetLabel,
      // Written by `record` from an AdminAuditDetail and never from user input,
      // so the only shape in the column is the one above.
      detail: (row.detail ?? {}) as AdminAuditDetail,
    }));
  }
}
