import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DAILY_FIELD_KEYS } from '@wizzapp/shared';
import type { ClientProfile, ClientSelfView, ClientSummary } from '@wizzapp/shared';
import { InviteService } from '../auth/invite.service';
import { PasswordService } from '../auth/password.service';
import { VideoStorageService } from '../programs/video-storage.service';
import { toDailyLogView } from '../daily-logs/daily-logs.mapper';
import { toNutritionPlanView } from '../nutrition/nutrition.mapper';
import { toWorkoutProgramView } from '../programs/programs.mapper';
import { toIsoDate } from '../common/utils/date.util';
import {
  ClientsRepository,
  type ClientProfileRow,
  type ClientSummaryRow,
} from './clients.repository';
import { summariseAdherence } from './adherence';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { ClockService } from '../common/clock/clock.service';

@Injectable()
export class ClientsService {
  constructor(
    private readonly clients: ClientsRepository,
    private readonly passwords: PasswordService,
    private readonly videos: VideoStorageService,
    private readonly invites: InviteService,
    private readonly clock: ClockService,
  ) {}

  private readonly fileUrl = (filename: string) => this.videos.toUrl(filename);

  async list(trainerId: string, archived = false): Promise<ClientSummary[]> {
    const rows = await this.clients.findAllForTrainer(trainerId, archived);
    return rows.map((row) => toClientSummary(row, this.clock.today()));
  }

  async create(trainerId: string, dto: CreateClientDto): Promise<ClientProfile> {
    if (await this.clients.isEmailTaken(dto.email)) {
      throw new ConflictException('البريد الإلكتروني مستخدم بالفعل');
    }

    // v0.5 F12: no password means an invite. The raw token is in `invite.url`
    // and nowhere else — it is returned once and only its hash is stored.
    const invite = dto.password ? null : this.invites.mint();

    const row = await this.clients.create({
      trainerId,
      name: dto.name,
      email: dto.email,
      passwordHash: dto.password ? await this.passwords.hash(dto.password) : null,
      inviteTokenHash: invite?.tokenHash ?? null,
      inviteExpiresAt: invite?.expiresAt ?? null,
      heightCm: dto.heightCm ?? null,
      age: dto.age ?? null,
      startDate: dto.startDate ? new Date(dto.startDate) : null,
      phone: dto.phone ?? null,
      startWeightKg: dto.startWeightKg ?? null,
      goalWeightKg: dto.goalWeightKg ?? null,
      goalNote: dto.goalNote ?? null,
    });

    return {
      ...toClientSummary(row, this.clock.today()),
      ...emptyRelations(row),
      ...(invite ? { inviteUrl: invite.url } : {}),
    };
  }

  /**
   * `POST /clients/:id/invite` — v0.5 F12.
   *
   * Regenerates the link, which immediately kills the previous one. Refused
   * for a client who has already set a password: resetting an active client
   * goes through the trainer's password-reset button, which this project
   * already has.
   */
  async regenerateInvite(trainerId: string, id: string): Promise<{ inviteUrl: string }> {
    const client = await this.getOwnedOrThrow(id, trainerId);

    if (client.passwordHash !== null) {
      throw new ConflictException(
        'هذا المتدرب فعّل حسابه بالفعل — استخدم إعادة تعيين كلمة المرور بدلًا من الدعوة',
      );
    }

    const invite = this.invites.mint();
    await this.clients.update(id, {
      inviteTokenHash: invite.tokenHash,
      inviteExpiresAt: invite.expiresAt,
    });

    return { inviteUrl: invite.url };
  }

  /**
   * Archives a client, or brings them back. Archiving keeps every record
   * they have — programs, plans and logs all stay — but takes them out of
   * the roster and the adherence average, and stops them signing in. It is
   * the honest alternative to deleting someone who simply stopped training.
   */
  async setArchived(trainerId: string, id: string, archived: boolean): Promise<void> {
    await this.getOwnedOrThrow(id, trainerId);
    await this.clients.update(id, { archivedAt: archived ? new Date() : null });
  }

  /**
   * Issues a client a new password. Trainer-only, and scoped the same way as
   * every other client route, so a trainer cannot reset an account they do
   * not own. The client's existing tokens keep working until they expire —
   * the JWT carries no password state — so this locks nobody out mid-session.
   */
  async resetPassword(trainerId: string, id: string, password: string): Promise<void> {
    await this.getOwnedOrThrow(id, trainerId);
    await this.clients.update(id, { passwordHash: await this.passwords.hash(password) });
  }

  /**
   * Corrects a client's details. An absent field is left alone; an explicit
   * null clears it, which is why `startDate` can't go straight to `new Date`
   * (that would file them as having started in 1970).
   */
  async update(trainerId: string, id: string, dto: UpdateClientDto): Promise<ClientProfile> {
    await this.getOwnedOrThrow(id, trainerId);

    await this.clients.update(id, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.heightCm !== undefined && { heightCm: dto.heightCm }),
      ...(dto.age !== undefined && { age: dto.age }),
      ...(dto.startDate !== undefined && {
        startDate: dto.startDate ? new Date(dto.startDate) : null,
      }),
      ...(dto.phone !== undefined && { phone: dto.phone }),
      ...(dto.startWeightKg !== undefined && { startWeightKg: dto.startWeightKg }),
      ...(dto.goalWeightKg !== undefined && { goalWeightKg: dto.goalWeightKg }),
      ...(dto.goalNote !== undefined && { goalNote: dto.goalNote }),
    });

    return this.getProfile(id, trainerId);
  }

  /**
   * The trainer's client detail view: personal data, the active program, the
   * active nutrition plan and the most recent daily log — one round trip.
   */
  async getProfile(id: string, trainerId: string): Promise<ClientProfile> {
    const row = await this.clients.findProfileWithRelations(id, trainerId);
    if (!row) {
      throw new NotFoundException('المتدرب غير موجود');
    }

    const [activeProgram] = row.workoutPrograms;
    const [activePlan] = row.nutritionPlans;
    const [latestLog] = row.dailyLogs;

    return {
      ...toClientSummary(row, this.clock.today()),
      heightCm: row.heightCm,
      age: row.age,
      goalNote: row.goalNote,
      activeProgram: activeProgram ? toWorkoutProgramView(activeProgram, this.fileUrl) : null,
      activeNutritionPlan: activePlan ? toNutritionPlanView(activePlan) : null,
      latestDailyLog: latestLog ? toDailyLogView(latestLog) : null,
      dailyFields: orderDailyFields(row.dailyFields),
    };
  }

  /** `GET /me` — what a client is allowed to see about themselves. */
  async getSelf(clientId: string): Promise<ClientSelfView> {
    const row = await this.clients.findSelf(clientId);
    if (!row) {
      throw new NotFoundException('الحساب غير موجود');
    }

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      heightCm: row.heightCm,
      age: row.age,
      startDate: row.startDate ? toIsoDate(row.startDate) : null,
      startWeightKg: row.startWeightKg,
      goalWeightKg: row.goalWeightKg,
      goalNote: row.goalNote,
      trainerName: row.trainer.name,
      dailyFields: orderDailyFields(row.dailyFields),
    };
  }

  private async getOwnedOrThrow(id: string, trainerId: string): Promise<ClientProfileRow> {
    const row = await this.clients.findByIdForTrainer(id, trainerId);
    if (!row) {
      throw new NotFoundException('المتدرب غير موجود');
    }
    return row;
  }
}

/**
 * `today` is a parameter rather than a `new Date()` inside, because the
 * adherence chip it feeds says "logged yesterday" or "two weeks quiet" and
 * those are answers about a calendar day — see `ClockService`.
 */
function toClientSummary(row: ClientSummaryRow, today: Date): ClientSummary {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    // A client who has never set a password still has an invite outstanding.
    inviteStatus: row.passwordHash === null ? 'INVITED' : 'ACTIVE',
    phone: row.phone,
    goalWeightKg: row.goalWeightKg,
    startWeightKg: row.startWeightKg,
    startDate: row.startDate ? toIsoDate(row.startDate) : null,
    createdAt: row.createdAt.toISOString(),
    archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
    ...summariseAdherence(
      row.dailyLogs,
      {
        createdAt: row.createdAt,
        startDate: row.startDate,
        activated: row.passwordHash !== null,
      },
      today,
    ),
  };
}

function emptyRelations(row: ClientProfileRow) {
  return {
    heightCm: row.heightCm,
    age: row.age,
    goalNote: row.goalNote,
    dailyFields: orderDailyFields(row.dailyFields),
    activeProgram: null,
    activeNutritionPlan: null,
    latestDailyLog: null,
  };
}

/**
 * The built-in daily questions in the order they are asked, never the order
 * they happen to sit in the column. The wizard renders this list straight
 * through, so two trainees asked the same questions must get the same log.
 */
function orderDailyFields(fields: string[]): string[] {
  const chosen = new Set(fields);
  return DAILY_FIELD_KEYS.filter((key) => chosen.has(key));
}
