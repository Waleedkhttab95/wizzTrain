import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { countAnswered } from './platform-stats';

/** A coach row as the console lists them, before the counts are attached. */
export interface CoachRow {
  id: string;
  name: string;
  email: string;
  /** Null while they have never set one — registered, link not yet followed. */
  passwordHash: string | null;
  createdAt: Date;
  deactivatedAt: Date | null;
}

export interface CoachDetailRow extends CoachRow {
  weekStartDay: number;
}

/** A trainee row, carrying the coach it belongs to. */
export interface TraineeRow {
  id: string;
  name: string;
  email: string;
  passwordHash: string | null;
  createdAt: Date;
  archivedAt: Date | null;
  trainer: { id: string; name: string };
}

/** Per-trainee log facts, keyed by trainee id. */
export interface TraineeLogFacts {
  lastLogByClient: Map<string, Date>;
  daysThisWeekByClient: Map<string, number>;
}

/** Trainee counts for one coach, split by whether they are still on the roster. */
export interface CoachRosterCounts {
  active: number;
  archived: number;
}

/** Everything `GET /admin/overview` counts, in one round of queries. */
export interface PlatformCounts {
  coachesTotal: number;
  coachesDeactivated: number;
  coachesPendingSetup: number;
  traineesTotal: number;
  traineesArchived: number;
  traineesPendingInvite: number;
  loggedToday: number;
  loggedThisWeek: number;
  quiet: number;
  activePrograms: number;
  publishedPrograms: number;
  assignedCheckIns: number;
  checkInsSubmittedRecently: number;
}

/** A coach's own content, counted for the detail view. */
export interface CoachContentCounts {
  programs: number;
  publishedPrograms: number;
  templates: number;
  libraryItems: number;
  checkInForms: number;
}

const coachSelect = {
  id: true,
  name: true,
  email: true,
  passwordHash: true,
  createdAt: true,
  deactivatedAt: true,
} as const;

const traineeSelect = {
  id: true,
  name: true,
  email: true,
  passwordHash: true,
  createdAt: true,
  archivedAt: true,
  trainer: { select: { id: true, name: true } },
} as const;

/**
 * Every read here deliberately crosses coaches, which is the one thing no
 * other repository in this API is allowed to do — `ClientsRepository` and the
 * rest all take a `trainerId` and scope to it. Keeping the unscoped queries in
 * a file of their own means a reviewer can see the whole cross-coach surface
 * at once, and that it is reachable only from the admin controller.
 *
 * Note the deliberate omission: there is no write here that touches a coach's
 * *content*. An admin can operate accounts — register, suspend, reassign — and
 * read figures. Editing somebody's programme is not an operator's job.
 */
@Injectable()
export class AdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  /* ── coaches ─────────────────────────────────────────────────────── */

  findCoaches(where: Prisma.TrainerWhereInput): Promise<CoachRow[]> {
    return this.prisma.trainer.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: coachSelect,
    });
  }

  findCoachById(id: string): Promise<CoachDetailRow | null> {
    return this.prisma.trainer.findUnique({
      where: { id },
      select: { ...coachSelect, weekStartDay: true },
    });
  }

  /**
   * Roster sizes for the given coaches, as two grouped counts rather than a
   * query per coach. Served by the `clients(trainerId, archivedAt)` index.
   */
  async countRosters(coachIds: string[]): Promise<Map<string, CoachRosterCounts>> {
    const counts = new Map<string, CoachRosterCounts>(
      coachIds.map((id) => [id, { active: 0, archived: 0 }]),
    );
    if (coachIds.length === 0) return counts;

    // Promise.all rather than $transaction: Prisma's array-form transaction
    // widens a groupBy's conditional return type into a union, and two
    // read-only counts need no snapshot between them.
    const [active, archived] = await Promise.all([
      this.prisma.client.groupBy({
        by: ['trainerId'],
        where: { trainerId: { in: coachIds }, archivedAt: null },
        orderBy: { trainerId: 'asc' },
        _count: true,
      }),
      this.prisma.client.groupBy({
        by: ['trainerId'],
        where: { trainerId: { in: coachIds }, archivedAt: { not: null } },
        orderBy: { trainerId: 'asc' },
        _count: true,
      }),
    ] as const);

    for (const row of active) {
      const entry = counts.get(row.trainerId);
      if (entry) entry.active = row._count;
    }
    for (const row of archived) {
      const entry = counts.get(row.trainerId);
      if (entry) entry.archived = row._count;
    }

    return counts;
  }

  async countCoachContent(coachId: string): Promise<CoachContentCounts> {
    const ofCoach = { client: { trainerId: coachId } };

    const [programs, publishedPrograms, templates, libraryItems, checkInForms] =
      await this.prisma.$transaction([
        this.prisma.workoutProgram.count({ where: ofCoach }),
        this.prisma.workoutProgram.count({ where: { ...ofCoach, status: 'PUBLISHED' } }),
        this.prisma.programTemplate.count({ where: { trainerId: coachId } }),
        this.prisma.exerciseLibraryItem.count({ where: { trainerId: coachId } }),
        this.prisma.checkInForm.count({ where: { trainerId: coachId, isArchived: false } }),
      ]);

    return { programs, publishedPrograms, templates, libraryItems, checkInForms };
  }

  isEmailTaken(email: string): Promise<boolean> {
    // All three tables: login resolves an address against each in turn, so the
    // same address in two of them makes the role you get depend on lookup order.
    return Promise.all([
      this.prisma.admin.count({ where: { email } }),
      this.prisma.trainer.count({ where: { email } }),
      this.prisma.client.count({ where: { email } }),
    ]).then((counts) => counts.some((count) => count > 0));
  }

  createCoach(data: {
    name: string;
    email: string;
    setupTokenHash: string;
    setupExpiresAt: Date;
  }): Promise<CoachRow> {
    // No passwordHash: the coach sets it from the link. The account exists
    // without one, exactly as an invited trainee's does.
    return this.prisma.trainer.create({ data, select: coachSelect });
  }

  async updateCoach(id: string, data: Prisma.TrainerUpdateInput): Promise<void> {
    await this.prisma.trainer.update({ where: { id }, data });
  }

  /* ── trainees ────────────────────────────────────────────────────── */

  findTrainees(where: Prisma.ClientWhereInput): Promise<TraineeRow[]> {
    return this.prisma.client.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: traineeSelect,
    });
  }

  findTraineeById(id: string): Promise<TraineeRow | null> {
    return this.prisma.client.findUnique({ where: { id }, select: traineeSelect });
  }

  async reassignTrainee(id: string, coachId: string): Promise<void> {
    await this.prisma.client.update({ where: { id }, data: { trainerId: coachId } });
  }

  /**
   * Last log date and this week's log count for the given trainees.
   *
   * Two grouped queries scoped to the ids actually being listed, rather than
   * one query per row or one unbounded scan of `daily_logs`.
   */
  async findLogFacts(traineeIds: string[], weekStart: Date): Promise<TraineeLogFacts> {
    const facts: TraineeLogFacts = {
      lastLogByClient: new Map(),
      daysThisWeekByClient: new Map(),
    };
    if (traineeIds.length === 0) return facts;

    const [latest, thisWeek] = await Promise.all([
      this.prisma.dailyLog.groupBy({
        by: ['clientId'],
        where: { clientId: { in: traineeIds } },
        orderBy: { clientId: 'asc' },
        _max: { logDate: true },
      }),
      this.prisma.dailyLog.groupBy({
        by: ['clientId'],
        where: { clientId: { in: traineeIds }, logDate: { gte: weekStart } },
        orderBy: { clientId: 'asc' },
        _count: true,
      }),
    ] as const);

    for (const row of latest) {
      if (row._max.logDate) facts.lastLogByClient.set(row.clientId, row._max.logDate);
    }
    for (const row of thisWeek) {
      facts.daysThisWeekByClient.set(row.clientId, row._count);
    }

    return facts;
  }

  /* ── the dashboard ───────────────────────────────────────────────── */

  /**
   * Every figure on the dashboard, as counts in one transaction. Nothing is
   * loaded into memory: at a thousand coaches this is still thirteen COUNTs.
   *
   * `today`, `weekStart` and `quietSince` are passed in rather than computed
   * here, because what day it is is `ClockService`'s answer and nobody else's.
   */
  async countPlatform(today: Date, weekStart: Date, quietSince: Date): Promise<PlatformCounts> {
    const [
      coachesTotal,
      coachesDeactivated,
      coachesPendingSetup,
      traineesTotal,
      traineesArchived,
      traineesPendingInvite,
      loggedToday,
      loggedThisWeek,
      quiet,
      activePrograms,
      publishedPrograms,
      assignments,
      submissions,
    ] = await this.prisma.$transaction([
      this.prisma.trainer.count(),
      this.prisma.trainer.count({ where: { deactivatedAt: { not: null } } }),
      this.prisma.trainer.count({ where: { passwordHash: null, deactivatedAt: null } }),
      this.prisma.client.count(),
      this.prisma.client.count({ where: { archivedAt: { not: null } } }),
      this.prisma.client.count({ where: { archivedAt: null, passwordHash: null } }),
      this.prisma.client.count({
        where: { archivedAt: null, dailyLogs: { some: { logDate: today } } },
      }),
      this.prisma.client.count({
        where: { archivedAt: null, dailyLogs: { some: { logDate: { gte: weekStart } } } },
      }),
      this.prisma.client.count({
        where: { archivedAt: null, dailyLogs: { none: { logDate: { gte: quietSince } } } },
      }),
      this.prisma.workoutProgram.count({ where: { isActive: true } }),
      this.prisma.workoutProgram.count({ where: { isActive: true, status: 'PUBLISHED' } }),
      // Both sides of the check-in rate are read as (client, form) pairs so
      // the ratio is between comparable things. Counting raw submissions
      // instead let one assignment contribute twice — a late submission for
      // last period and an early one for this period both land inside a
      // seven-day window, and `@@unique([clientId, formId, periodStart])`
      // permits exactly that — which put the rate above 100%.
      this.prisma.checkInAssignment.findMany({
        where: { isActive: true, client: { archivedAt: null } },
        select: { clientId: true, formId: true },
      }),
      this.prisma.checkInSubmission.findMany({
        where: { submittedAt: { gte: weekStart }, client: { archivedAt: null } },
        distinct: ['clientId', 'formId'],
        select: { clientId: true, formId: true },
      }),
    ]);

    // An assignment counts as answered only if that same pair submitted. A
    // submission whose assignment has since been switched off is not counted,
    // because its assignment is not in the denominator either.
    const answered = countAnswered(assignments, submissions);

    return {
      coachesTotal,
      coachesDeactivated,
      coachesPendingSetup,
      traineesTotal,
      traineesArchived,
      traineesPendingInvite,
      loggedToday,
      loggedThisWeek,
      quiet,
      activePrograms,
      publishedPrograms,
      assignedCheckIns: assignments.length,
      checkInsSubmittedRecently: answered,
    };
  }

  /**
   * When every account was created, for the signups strip.
   *
   * Dates only — the bucketing into weeks happens in `platform-stats.ts`,
   * where it can be tested without a database.
   */
  async findSignupDates(since: Date): Promise<{ coaches: Date[]; trainees: Date[] }> {
    const [coaches, trainees] = await this.prisma.$transaction([
      this.prisma.trainer.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
      this.prisma.client.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
    ]);

    return {
      coaches: coaches.map((row) => row.createdAt),
      trainees: trainees.map((row) => row.createdAt),
    };
  }
}
