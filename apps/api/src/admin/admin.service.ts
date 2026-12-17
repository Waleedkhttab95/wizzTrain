import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { createWeekMath, WEEK_START_DAY } from '@wizzapp/shared';
import type {
  AdminCoachDetail,
  AdminCoachRow,
  AdminOverview,
  AdminTraineeRow,
  AuthenticatedUser,
  CoachSetupLinkResponse,
  WeekStartDay,
} from '@wizzapp/shared';
import { InviteService } from '../auth/invite.service';
import { ClockService } from '../common/clock/clock.service';
import { addDays, toIsoDate } from '../common/utils/date.util';
import {
  AdminRepository,
  type CoachRow,
  type TraineeLogFacts,
  type TraineeRow,
} from './admin.repository';
import { AuditService } from './audit.service';
import { CreateCoachDto } from './dto/create-coach.dto';
import { ReassignTraineeDto } from './dto/reassign-trainee.dto';
import {
  ACTIVITY_WINDOW_DAYS,
  QUIET_AFTER_DAYS,
  bucketSignups,
  signupWindowStart,
  toOverview,
} from './platform-stats';

/**
 * The platform operator's read and write surface.
 *
 * Every method here crosses coaches. That is the whole point of the role and
 * also its whole risk, so the only thing standing between this service and the
 * rest of the platform is `@Roles(Role.Admin)` on the controller — which is
 * why there is a test that a coach's token reaches none of it.
 *
 * What is deliberately absent: this service never sets a password, never
 * returns one, and never touches a coach's programmes, plans or check-in
 * forms. An operator manages accounts. Coaching is the coach's job.
 */
@Injectable()
export class AdminService {
  constructor(
    private readonly repo: AdminRepository,
    private readonly invites: InviteService,
    private readonly audit: AuditService,
    private readonly clock: ClockService,
  ) {}

  /* ── the dashboard ───────────────────────────────────────────────── */

  async overview(): Promise<AdminOverview> {
    const today = this.clock.today();
    // The platform's own week, not any one coach's: a figure spanning every
    // coach cannot be sliced by a setting each of them owns separately.
    const weekStart = addDays(today, -(ACTIVITY_WINDOW_DAYS - 1));
    const quietSince = addDays(today, -(QUIET_AFTER_DAYS - 1));

    const platformWeek = createWeekMath(WEEK_START_DAY).startOfWeek(today);

    const [counts, signups] = await Promise.all([
      this.repo.countPlatform(today, weekStart, quietSince),
      this.repo.findSignupDates(signupWindowStart(platformWeek)),
    ]);

    return toOverview(
      counts,
      bucketSignups(signups.coaches, signups.trainees, platformWeek),
      today,
    );
  }

  /* ── coaches ─────────────────────────────────────────────────────── */

  /** `search` matches name or email; `deactivated` asks for the other list. */
  async listCoaches(search?: string, deactivated = false): Promise<AdminCoachRow[]> {
    const where: Prisma.TrainerWhereInput = {
      deactivatedAt: deactivated ? { not: null } : null,
      ...matchNameOrEmail(search),
    };

    const rows = await this.repo.findCoaches(where);
    const rosters = await this.repo.countRosters(rows.map((row) => row.id));

    return rows.map((row) => {
      const roster = rosters.get(row.id) ?? { active: 0, archived: 0 };
      return toCoachRow(row, roster.active, roster.archived);
    });
  }

  async getCoach(id: string): Promise<AdminCoachDetail> {
    const coach = await this.repo.findCoachById(id);
    if (!coach) throw new NotFoundException(COACH_NOT_FOUND);

    const [rosters, content, trainees, recentActions] = await Promise.all([
      this.repo.countRosters([id]),
      this.repo.countCoachContent(id),
      this.listTrainees(undefined, id, undefined),
      this.audit.list({ targetId: id }),
    ]);

    const roster = rosters.get(id) ?? { active: 0, archived: 0 };

    return {
      ...toCoachRow(coach, roster.active, roster.archived),
      weekStartDay: coach.weekStartDay as WeekStartDay,
      programCount: content.programs,
      publishedProgramCount: content.publishedPrograms,
      templateCount: content.templates,
      libraryItemCount: content.libraryItems,
      checkInFormCount: content.checkInForms,
      trainees,
      recentActions,
    };
  }

  /**
   * Registers a coach and returns the one-time link they set their own
   * password with.
   *
   * The admin never chooses it, is never shown it and never has to relay it —
   * the same shape a coach already uses for a trainee (v0.5 F12). The raw
   * token exists in this response and nowhere else.
   */
  async registerCoach(
    admin: AuthenticatedUser,
    dto: CreateCoachDto,
  ): Promise<CoachSetupLinkResponse> {
    if (await this.repo.isEmailTaken(dto.email)) {
      throw new ConflictException('البريد الإلكتروني مستخدم بالفعل');
    }

    const setup = this.invites.mintCoachSetup();
    const coach = await this.repo.createCoach({
      name: dto.name,
      email: dto.email,
      setupTokenHash: setup.tokenHash,
      setupExpiresAt: setup.expiresAt,
    });

    await this.audit.record({
      admin,
      action: 'COACH_REGISTERED',
      targetType: 'coach',
      targetId: coach.id,
      targetLabel: coach.name,
    });

    return {
      coachId: coach.id,
      setupUrl: setup.url,
      expiresAt: setup.expiresAt.toISOString(),
    };
  }

  /**
   * Issues a coach a fresh setup link, which is this platform's password
   * reset: it sends no email, so the admin hands the link over directly.
   *
   * Issuing one does **not** end the coach's current sessions — nothing has
   * changed about their password yet. Following it does, because setting a
   * password changes the `pwd` claim every live token is checked against. That
   * ordering is deliberate: a coach who asks for a reset and then remembers
   * their password is not locked out of a session they are in the middle of.
   */
  async issuePasswordReset(admin: AuthenticatedUser, id: string): Promise<CoachSetupLinkResponse> {
    const coach = await this.repo.findCoachById(id);
    if (!coach) throw new NotFoundException(COACH_NOT_FOUND);
    if (coach.deactivatedAt) {
      throw new ConflictException('هذا الحساب موقوف — أعد تفعيله قبل إرسال رابط جديد');
    }

    const setup = this.invites.mintCoachSetup();
    await this.repo.updateCoach(id, {
      setupTokenHash: setup.tokenHash,
      setupExpiresAt: setup.expiresAt,
    });

    await this.audit.record({
      admin,
      action: 'COACH_PASSWORD_RESET_ISSUED',
      targetType: 'coach',
      targetId: id,
      targetLabel: coach.name,
    });

    return { coachId: id, setupUrl: setup.url, expiresAt: setup.expiresAt.toISOString() };
  }

  /**
   * Suspends a coach, or brings them back.
   *
   * Suspending keeps every record they hold — trainees, programmes, plans and
   * history are all untouched — and only stops them signing in, on every
   * request rather than only at the door. It is the honest alternative to
   * deleting a coach, whose trainees would cascade away with them.
   *
   * An outstanding setup link is revoked on the way out: a suspended account
   * must not be reachable through a link issued before it was suspended.
   */
  async setDeactivated(admin: AuthenticatedUser, id: string, deactivated: boolean): Promise<void> {
    const coach = await this.repo.findCoachById(id);
    if (!coach) throw new NotFoundException(COACH_NOT_FOUND);

    const alreadyThere = Boolean(coach.deactivatedAt) === deactivated;
    if (alreadyThere) return;

    await this.repo.updateCoach(id, {
      deactivatedAt: deactivated ? this.clock.now() : null,
      ...(deactivated ? { setupTokenHash: null, setupExpiresAt: null } : {}),
    });

    await this.audit.record({
      admin,
      action: deactivated ? 'COACH_DEACTIVATED' : 'COACH_REACTIVATED',
      targetType: 'coach',
      targetId: id,
      targetLabel: coach.name,
    });
  }

  /* ── trainees ────────────────────────────────────────────────────── */

  /**
   * Every trainee on the platform, each with the coach they belong to.
   *
   * `coachId` narrows to one roster, which is how the coach detail page gets
   * its list. `archived` asks for the ones taken off a roster instead.
   */
  async listTrainees(
    search?: string,
    coachId?: string,
    archived?: boolean,
  ): Promise<AdminTraineeRow[]> {
    const where: Prisma.ClientWhereInput = {
      ...(coachId ? { trainerId: coachId } : {}),
      ...(archived === undefined ? {} : { archivedAt: archived ? { not: null } : null }),
      ...matchNameOrEmail(search),
    };

    const rows = await this.repo.findTrainees(where);
    const weekStart = addDays(this.clock.today(), -(ACTIVITY_WINDOW_DAYS - 1));
    const facts = await this.repo.findLogFacts(
      rows.map((row) => row.id),
      weekStart,
    );

    return rows.map((row) => toTraineeRow(row, facts));
  }

  /**
   * Moves a trainee to a different coach.
   *
   * This is why an operator role exists at all: a coach who leaves the
   * platform strands a roster, and the alternative — recreating each trainee
   * under the new coach — would throw away every log, programme and check-in
   * they have. The trainee's whole history follows them, because nothing in it
   * is keyed on the coach.
   *
   * What it does **not** do is re-scope the trainee's programme content, which
   * was copied from the old coach's templates and stays as it is. The new
   * coach inherits a plan they did not write, and can change it. That is the
   * honest outcome; silently clearing it would lose the trainee's current week.
   */
  async reassignTrainee(
    admin: AuthenticatedUser,
    id: string,
    dto: ReassignTraineeDto,
  ): Promise<AdminTraineeRow> {
    const trainee = await this.repo.findTraineeById(id);
    if (!trainee) throw new NotFoundException('المتدرب غير موجود');

    if (trainee.trainer.id === dto.coachId) {
      throw new BadRequestException('هذا المتدرب مسجّل مع هذا المدرب بالفعل');
    }

    const coach = await this.repo.findCoachById(dto.coachId);
    if (!coach) throw new NotFoundException(COACH_NOT_FOUND);
    if (coach.deactivatedAt) {
      throw new ConflictException('لا يمكن نقل متدرب إلى حساب موقوف');
    }

    await this.repo.reassignTrainee(id, dto.coachId);

    await this.audit.record({
      admin,
      action: 'TRAINEE_REASSIGNED',
      targetType: 'trainee',
      targetId: id,
      targetLabel: trainee.name,
      detail: {
        fromCoachId: trainee.trainer.id,
        fromCoachName: trainee.trainer.name,
        toCoachId: coach.id,
        toCoachName: coach.name,
      },
    });

    const [updated] = await this.listTrainees(undefined, dto.coachId, undefined).then((rows) =>
      rows.filter((row) => row.id === id),
    );
    return updated;
  }
}

const COACH_NOT_FOUND = 'المدرب غير موجود';

/** Case-insensitive match on either identifying field, or nothing at all. */
function matchNameOrEmail(search?: string): { OR?: { name?: object; email?: object }[] } {
  const term = search?.trim();
  if (!term) return {};
  return {
    OR: [
      { name: { contains: term, mode: 'insensitive' } },
      { email: { contains: term, mode: 'insensitive' } },
    ],
  };
}

function toCoachRow(
  row: CoachRow,
  traineeCount: number,
  archivedTraineeCount: number,
): AdminCoachRow {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    // A coach who has never set a password still has a link outstanding — the
    // same state an invited trainee is in, and read the same way.
    setupStatus: row.passwordHash === null ? 'INVITED' : 'ACTIVE',
    createdAt: row.createdAt.toISOString(),
    deactivatedAt: row.deactivatedAt ? row.deactivatedAt.toISOString() : null,
    traineeCount,
    archivedTraineeCount,
  };
}

function toTraineeRow(row: TraineeRow, facts: TraineeLogFacts): AdminTraineeRow {
  const lastLog = facts.lastLogByClient.get(row.id);

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    coachId: row.trainer.id,
    coachName: row.trainer.name,
    setupStatus: row.passwordHash === null ? 'INVITED' : 'ACTIVE',
    createdAt: row.createdAt.toISOString(),
    archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
    lastLogDate: lastLog ? toIsoDate(lastLog) : null,
    daysLoggedThisWeek: facts.daysThisWeekByClient.get(row.id) ?? 0,
  };
}
