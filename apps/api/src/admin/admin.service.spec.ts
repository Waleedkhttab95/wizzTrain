import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role } from '@wizzapp/shared';
import type { AuthenticatedUser } from '@wizzapp/shared';
import { InviteService } from '../auth/invite.service';
import { ClockService } from '../common/clock/clock.service';
import { parseIsoDate } from '../common/utils/date.util';
import { AdminRepository } from './admin.repository';
import { AdminService } from './admin.service';
import { AuditService } from './audit.service';

const ADMIN: AuthenticatedUser = {
  id: 'admin-1',
  role: Role.Admin,
  email: 'admin@wizzapp.local',
  name: 'مشرف النظام',
};

const COACH = {
  id: 'coach-1',
  name: 'مدرب أول',
  email: 'coach1@wizzapp.local',
  passwordHash: 'hashed' as string | null,
  createdAt: new Date('2026-11-01T00:00:00.000Z'),
  deactivatedAt: null as Date | null,
  weekStartDay: 1,
};

const OTHER_COACH = { ...COACH, id: 'coach-2', name: 'مدرب ثانٍ', email: 'coach2@wizzapp.local' };

const TRAINEE = {
  id: 'trainee-1',
  name: 'متدرب',
  email: 'trainee@wizzapp.local',
  passwordHash: 'hashed' as string | null,
  createdAt: new Date('2026-11-10T00:00:00.000Z'),
  archivedAt: null as Date | null,
  trainer: { id: COACH.id, name: COACH.name },
};

const TODAY = parseIsoDate('2026-12-17');

describe('AdminService', () => {
  let service: AdminService;
  let repo: jest.Mocked<AdminRepository>;
  let audit: jest.Mocked<AuditService>;

  beforeEach(async () => {
    repo = {
      findCoaches: jest.fn().mockResolvedValue([]),
      findCoachById: jest.fn().mockResolvedValue(null),
      countRosters: jest.fn().mockResolvedValue(new Map()),
      countCoachContent: jest.fn().mockResolvedValue({
        programs: 0,
        publishedPrograms: 0,
        templates: 0,
        libraryItems: 0,
        checkInForms: 0,
      }),
      isEmailTaken: jest.fn().mockResolvedValue(false),
      createCoach: jest.fn(),
      updateCoach: jest.fn().mockResolvedValue(undefined),
      findTrainees: jest.fn().mockResolvedValue([]),
      findTraineeById: jest.fn().mockResolvedValue(null),
      reassignTrainee: jest.fn().mockResolvedValue(undefined),
      findLogFacts: jest
        .fn()
        .mockResolvedValue({ lastLogByClient: new Map(), daysThisWeekByClient: new Map() }),
      countPlatform: jest.fn(),
      findSignupDates: jest.fn().mockResolvedValue({ coaches: [], trainees: [] }),
    } as unknown as jest.Mocked<AdminRepository>;

    audit = {
      record: jest.fn().mockResolvedValue(undefined),
      list: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<AuditService>;

    const moduleRef = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: AdminRepository, useValue: repo },
        { provide: AuditService, useValue: audit },
        // Real: the link-minting is what these tests are checking, not a stub of it.
        {
          provide: InviteService,
          useValue: new InviteService({ webBaseUrl: 'https://app.test' } as never),
        },
        {
          provide: ClockService,
          useValue: { today: () => TODAY, now: () => new Date('2026-12-17T08:00:00.000Z') },
        },
      ],
    }).compile();

    service = moduleRef.get(AdminService);
  });

  describe('registering a coach', () => {
    beforeEach(() => {
      repo.createCoach.mockResolvedValue({ ...COACH, passwordHash: null });
    });

    /**
     * The property this feature exists to have: the admin is handed a link,
     * not a password, and the account is created without one.
     */
    it('creates the account with no password and returns a setup link', async () => {
      const result = await service.registerCoach(ADMIN, {
        name: COACH.name,
        email: COACH.email,
      });

      expect(result.setupUrl).toMatch(/^https:\/\/app\.test\/coach-setup\/[\w-]+$/);
      expect(result.coachId).toBe(COACH.id);

      const created = repo.createCoach.mock.calls[0][0];
      expect(created).not.toHaveProperty('passwordHash');
      // Only the hash is stored; the raw token lives in the response alone.
      expect(result.setupUrl).not.toContain(created.setupTokenHash);
    });

    it('stores the hash of the token, never the token', async () => {
      const result = await service.registerCoach(ADMIN, { name: COACH.name, email: COACH.email });

      const token = result.setupUrl.split('/').pop() as string;
      const invites = new InviteService({ webBaseUrl: 'https://app.test' } as never);
      expect(repo.createCoach.mock.calls[0][0].setupTokenHash).toBe(invites.hash(token));
    });

    it('refuses an address already used by any of the three account types', async () => {
      repo.isEmailTaken.mockResolvedValue(true);

      await expect(
        service.registerCoach(ADMIN, { name: COACH.name, email: COACH.email }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(repo.createCoach).not.toHaveBeenCalled();
    });

    it('writes an audit entry naming the admin who did it', async () => {
      await service.registerCoach(ADMIN, { name: COACH.name, email: COACH.email });

      expect(audit.record).toHaveBeenCalledWith({
        admin: ADMIN,
        action: 'COACH_REGISTERED',
        targetType: 'coach',
        targetId: COACH.id,
        targetLabel: COACH.name,
      });
    });
  });

  describe('issuing a password reset', () => {
    it('issues a fresh link without touching the stored password', async () => {
      repo.findCoachById.mockResolvedValue(COACH);

      const result = await service.issuePasswordReset(ADMIN, COACH.id);

      expect(result.setupUrl).toContain('/coach-setup/');
      const update = repo.updateCoach.mock.calls[0][1];
      expect(update).toEqual({
        setupTokenHash: expect.any(String),
        setupExpiresAt: expect.any(Date),
      });
      // Nothing here sets, clears or reads a password.
      expect(update).not.toHaveProperty('passwordHash');
    });

    it('refuses to issue one for a suspended coach', async () => {
      repo.findCoachById.mockResolvedValue({ ...COACH, deactivatedAt: new Date() });

      await expect(service.issuePasswordReset(ADMIN, COACH.id)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(repo.updateCoach).not.toHaveBeenCalled();
    });

    it('404s on an unknown coach without writing anything', async () => {
      await expect(service.issuePasswordReset(ADMIN, 'nobody')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('logs that a reset was issued', async () => {
      repo.findCoachById.mockResolvedValue(COACH);

      await service.issuePasswordReset(ADMIN, COACH.id);

      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'COACH_PASSWORD_RESET_ISSUED', targetId: COACH.id }),
      );
    });
  });

  describe('suspending a coach', () => {
    it('stamps deactivatedAt and revokes any outstanding setup link', async () => {
      repo.findCoachById.mockResolvedValue(COACH);

      await service.setDeactivated(ADMIN, COACH.id, true);

      expect(repo.updateCoach).toHaveBeenCalledWith(COACH.id, {
        deactivatedAt: new Date('2026-12-17T08:00:00.000Z'),
        setupTokenHash: null,
        setupExpiresAt: null,
      });
    });

    it('clears deactivatedAt on the way back, and leaves the link columns alone', async () => {
      repo.findCoachById.mockResolvedValue({ ...COACH, deactivatedAt: new Date() });

      await service.setDeactivated(ADMIN, COACH.id, false);

      expect(repo.updateCoach).toHaveBeenCalledWith(COACH.id, { deactivatedAt: null });
    });

    /** Otherwise a double-click fills the trail with entries that say nothing. */
    it('is a no-op, unlogged, when the coach is already in that state', async () => {
      repo.findCoachById.mockResolvedValue(COACH);

      await service.setDeactivated(ADMIN, COACH.id, false);

      expect(repo.updateCoach).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    });

    it.each([
      [true, 'COACH_DEACTIVATED'],
      [false, 'COACH_REACTIVATED'],
    ])('logs %s as %s', async (deactivated, action) => {
      repo.findCoachById.mockResolvedValue({
        ...COACH,
        deactivatedAt: deactivated ? null : new Date(),
      });

      await service.setDeactivated(ADMIN, COACH.id, deactivated);

      expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action }));
    });
  });

  describe('reassigning a trainee', () => {
    beforeEach(() => {
      repo.findTraineeById.mockResolvedValue(TRAINEE);
      repo.findCoachById.mockResolvedValue(OTHER_COACH);
      repo.findTrainees.mockResolvedValue([
        { ...TRAINEE, trainer: { id: OTHER_COACH.id, name: OTHER_COACH.name } },
      ]);
    });

    it('moves the trainee and reports them under the new coach', async () => {
      const result = await service.reassignTrainee(ADMIN, TRAINEE.id, {
        coachId: OTHER_COACH.id,
      });

      expect(repo.reassignTrainee).toHaveBeenCalledWith(TRAINEE.id, OTHER_COACH.id);
      expect(result.coachId).toBe(OTHER_COACH.id);
      expect(result.coachName).toBe(OTHER_COACH.name);
    });

    /**
     * Both coach names go in the entry. Without them the line reads "trainee
     * moved" and answers nothing six months later, which is the whole reason
     * the trail exists.
     */
    it('records where the trainee came from as well as where they went', async () => {
      await service.reassignTrainee(ADMIN, TRAINEE.id, { coachId: OTHER_COACH.id });

      expect(audit.record).toHaveBeenCalledWith({
        admin: ADMIN,
        action: 'TRAINEE_REASSIGNED',
        targetType: 'trainee',
        targetId: TRAINEE.id,
        targetLabel: TRAINEE.name,
        detail: {
          fromCoachId: COACH.id,
          fromCoachName: COACH.name,
          toCoachId: OTHER_COACH.id,
          toCoachName: OTHER_COACH.name,
        },
      });
    });

    it('refuses a move to the coach they are already with', async () => {
      await expect(
        service.reassignTrainee(ADMIN, TRAINEE.id, { coachId: COACH.id }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repo.reassignTrainee).not.toHaveBeenCalled();
    });

    /** A suspended coach cannot sign in, so moving anyone to them strands them. */
    it('refuses a move to a suspended coach', async () => {
      repo.findCoachById.mockResolvedValue({ ...OTHER_COACH, deactivatedAt: new Date() });

      await expect(
        service.reassignTrainee(ADMIN, TRAINEE.id, { coachId: OTHER_COACH.id }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(repo.reassignTrainee).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('404s on a coach that does not exist', async () => {
      repo.findCoachById.mockResolvedValue(null);

      await expect(
        service.reassignTrainee(ADMIN, TRAINEE.id, { coachId: 'nobody' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.reassignTrainee).not.toHaveBeenCalled();
    });
  });

  describe('listing', () => {
    it('reads a coach with no password as still pending setup', async () => {
      repo.findCoaches.mockResolvedValue([{ ...COACH, passwordHash: null }]);
      repo.countRosters.mockResolvedValue(new Map([[COACH.id, { active: 3, archived: 1 }]]));

      const [row] = await service.listCoaches();

      expect(row).toMatchObject({
        setupStatus: 'INVITED',
        traineeCount: 3,
        archivedTraineeCount: 1,
      });
    });

    it('asks for the suspended list rather than filtering the live one', async () => {
      await service.listCoaches(undefined, true);

      expect(repo.findCoaches).toHaveBeenCalledWith({ deactivatedAt: { not: null } });
    });

    it('searches name and email together, case-insensitively', async () => {
      await service.listCoaches('  Fahad ');

      expect(repo.findCoaches).toHaveBeenCalledWith({
        deactivatedAt: null,
        OR: [
          { name: { contains: 'Fahad', mode: 'insensitive' } },
          { email: { contains: 'Fahad', mode: 'insensitive' } },
        ],
      });
    });

    it('treats a blank search as no search at all', async () => {
      await service.listCoaches('   ');

      expect(repo.findCoaches).toHaveBeenCalledWith({ deactivatedAt: null });
    });

    it('carries each trainee’s coach, and their logging, onto the row', async () => {
      repo.findTrainees.mockResolvedValue([TRAINEE]);
      repo.findLogFacts.mockResolvedValue({
        lastLogByClient: new Map([[TRAINEE.id, parseIsoDate('2026-12-16')]]),
        daysThisWeekByClient: new Map([[TRAINEE.id, 5]]),
      });

      const [row] = await service.listTrainees();

      expect(row).toMatchObject({
        coachId: COACH.id,
        coachName: COACH.name,
        lastLogDate: '2026-12-16',
        daysLoggedThisWeek: 5,
      });
    });

    it('reports a trainee who has never logged as null, not as day zero', async () => {
      repo.findTrainees.mockResolvedValue([TRAINEE]);

      const [row] = await service.listTrainees();

      expect(row.lastLogDate).toBeNull();
      expect(row.daysLoggedThisWeek).toBe(0);
    });

    /**
     * The window has to be the seven days ending today, resolved by
     * ClockService — not `new Date()`, which is the wrong day for the first
     * three hours of every local one.
     */
    it('counts the week as the seven days ending on the clock’s today', async () => {
      repo.findTrainees.mockResolvedValue([TRAINEE]);

      await service.listTrainees();

      expect(repo.findLogFacts).toHaveBeenCalledWith([TRAINEE.id], parseIsoDate('2026-12-11'));
    });

    it('lists both archived and active trainees when neither is asked for', async () => {
      await service.listTrainees();

      expect(repo.findTrainees).toHaveBeenCalledWith({});
    });

    it('narrows to one roster when a coach is named', async () => {
      await service.listTrainees(undefined, COACH.id, false);

      expect(repo.findTrainees).toHaveBeenCalledWith({
        trainerId: COACH.id,
        archivedAt: null,
      });
    });
  });

  describe('coach detail', () => {
    it('gathers the roster, the content counts and the account’s own history', async () => {
      repo.findCoachById.mockResolvedValue(COACH);
      repo.countRosters.mockResolvedValue(new Map([[COACH.id, { active: 2, archived: 0 }]]));
      repo.countCoachContent.mockResolvedValue({
        programs: 4,
        publishedPrograms: 3,
        templates: 1,
        libraryItems: 10,
        checkInForms: 1,
      });
      repo.findTrainees.mockResolvedValue([TRAINEE]);

      const detail = await service.getCoach(COACH.id);

      expect(detail).toMatchObject({
        id: COACH.id,
        traineeCount: 2,
        programCount: 4,
        publishedProgramCount: 3,
        libraryItemCount: 10,
        weekStartDay: 1,
      });
      expect(detail.trainees).toHaveLength(1);
      // Scoped to this account, not the whole trail.
      expect(audit.list).toHaveBeenCalledWith({ targetId: COACH.id });
    });

    it('404s rather than returning an empty shell', async () => {
      await expect(service.getCoach('nobody')).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('overview', () => {
    it('asks the clock what day it is, and never new Date()', async () => {
      repo.countPlatform.mockResolvedValue({
        coachesTotal: 3,
        coachesDeactivated: 1,
        coachesPendingSetup: 1,
        traineesTotal: 20,
        traineesArchived: 4,
        traineesPendingInvite: 2,
        loggedToday: 5,
        loggedThisWeek: 14,
        quiet: 3,
        activePrograms: 16,
        publishedPrograms: 15,
        assignedCheckIns: 10,
        checkInsSubmittedRecently: 7,
      });

      const overview = await service.overview();

      expect(overview.asOf).toBe('2026-12-17');
      expect(repo.countPlatform).toHaveBeenCalledWith(
        TODAY,
        parseIsoDate('2026-12-11'), // the 7-day window ending today
        parseIsoDate('2026-12-15'), // quiet after 3 days
      );
      expect(overview.coaches.active).toBe(2);
      expect(overview.checkIns.rate).toBeCloseTo(0.7);
    });
  });
});
