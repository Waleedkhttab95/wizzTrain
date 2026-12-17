import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@wizzapp/shared';
import type {
  AuthenticatedUser,
  FinishedWorkoutView,
  ProgramStatus,
  ProgramTemplateView,
  ExerciseLogView,
  WorkoutDayView,
  WorkoutProgramView,
} from '@wizzapp/shared';
import { ClientAccessService } from '../clients/client-access.service';
import { ClockService } from '../common/clock/clock.service';
import { addDays, toIsoDate } from '../common/utils/date.util';
import { DailyLogsRepository } from '../daily-logs/daily-logs.repository';
import { ExerciseLibraryService } from '../exercise-library/exercise-library.service';
import { CreateExerciseItemDto } from './dto/create-exercise-item.dto';
import { CreateExerciseLogDto } from './dto/create-exercise-log.dto';
import { CreateProgramDto } from './dto/create-program.dto';
import { CreateWorkoutDayDto } from './dto/create-workout-day.dto';
import { FinishWorkoutDto } from './dto/finish-workout.dto';
import { SaveSetsDto } from './dto/save-sets.dto';
import { UpdateExerciseItemDto } from './dto/update-exercise-item.dto';
import { UpdateExerciseLogDto } from './dto/update-exercise-log.dto';
import { UpdateProgramDto } from './dto/update-program.dto';
import { UpdateWorkoutDayDto } from './dto/update-workout-day.dto';
import { toExerciseVideo, toWorkoutProgramView } from './programs.mapper';
import { ProgramsRepository } from './programs.repository';
import { TemplatesService } from '../templates/templates.service';
import { VideoStorageService } from './video-storage.service';

type ExerciseView = Omit<WorkoutDayView['exercises'][number], 'logs'>;

/** Just the part of a program day the finished-session helpers read. */
type ProgramDayRow = {
  id: string;
  exercises: { logs: { completedAt: Date }[] }[];
};

@Injectable()
export class ProgramsService {
  constructor(
    private readonly programs: ProgramsRepository,
    private readonly access: ClientAccessService,
    private readonly videos: VideoStorageService,
    private readonly templates: TemplatesService,
    private readonly library: ExerciseLibraryService,
    private readonly dailyLogs: DailyLogsRepository,
    private readonly clock: ClockService,
  ) {}

  /** Bound once so every mapper call resolves upload filenames the same way. */
  private readonly fileUrl = (filename: string) => this.videos.toUrl(filename);

  // ── Programs ───────────────────────────────────────────────────────────

  async createForClient(
    user: AuthenticatedUser,
    clientId: string,
    dto: CreateProgramDto,
  ): Promise<WorkoutProgramView> {
    await this.access.assertCanAccess(user, clientId);

    const meta = { title: dto.title, startDate: new Date(dto.startDate) };

    // Starting from a template copies its content in — the programme is then
    // the client's own, and editing it never touches the template.
    if (dto.templateId) {
      const template = await this.templates.getOwnedOrThrow(user.id, dto.templateId);

      const days = await Promise.all(
        template.days.map(async (day) => ({
          dayLabel: day.dayLabel,
          exercises: await Promise.all(
            day.exercises.map(async (exercise) => ({
              name: exercise.name,
              sets: exercise.sets,
              reps: exercise.reps,
              restInterval: exercise.restInterval,
              notes: exercise.notes,
              videoUrl: exercise.videoUrl,
              // The file is duplicated so the two lifecycles stay independent.
              videoFile: await this.videos.copy(exercise.videoFile),
            })),
          ),
        })),
      );

      const created = await this.programs.createDraftFromTemplate(
        clientId,
        { ...meta, sourceTemplateId: dto.templateId },
        days,
      );
      return toWorkoutProgramView(created, this.fileUrl);
    }

    const row = await this.programs.createDraft(clientId, meta);
    return toWorkoutProgramView(row, this.fileUrl);
  }

  async listForClient(user: AuthenticatedUser, clientId: string): Promise<WorkoutProgramView[]> {
    await this.access.assertCanAccess(user, clientId);
    const rows = await this.programs.findAllForClient(clientId);
    return rows.map((row) => toWorkoutProgramView(row, this.fileUrl));
  }

  /** `GET /programs/active` — the caller is always a client (spec §9). */
  async getActiveForClient(clientId: string): Promise<WorkoutProgramView> {
    const row = await this.programs.findActiveForClient(clientId);
    if (!row) {
      throw new NotFoundException('لا يوجد برنامج تدريبي مُفعّل حاليًا');
    }
    return {
      ...toWorkoutProgramView(row, this.fileUrl),
      finishedToday: await this.finishedToday(clientId, row),
    };
  }

  /**
   * Ends today's session.
   *
   * The client may do this having logged everything, some of it, or none of
   * it — pressing it is a statement about the session, not about the sets.
   * Pressing it twice is the same as pressing it once; the second press just
   * moves the timestamp, which is what someone correcting themselves means.
   */
  async finishWorkout(clientId: string, dto: FinishWorkoutDto): Promise<FinishedWorkoutView> {
    const row = await this.programs.findActiveForClient(clientId);
    if (!row) {
      throw new NotFoundException('لا يوجد برنامج تدريبي مُفعّل حاليًا');
    }

    const day = row.days.find((candidate) => candidate.id === dto.dayId);
    if (!day) {
      // 404 rather than 403: a day outside your own program is a day that,
      // as far as you are concerned, does not exist.
      throw new NotFoundException('هذا اليوم ليس من برنامجك الحالي');
    }

    const finishedAt = this.clock.now();
    await this.dailyLogs.upsert(clientId, this.clock.today(), {
      workoutDayId: day.id,
      workoutFinishedAt: finishedAt,
    });

    return this.toFinishedView(day, finishedAt);
  }

  /** Reopens today's session, for a client who pressed it too early. */
  async reopenWorkout(clientId: string): Promise<void> {
    await this.dailyLogs.clearFinishedWorkout(clientId, this.clock.today());
  }

  /**
   * Today's finished session, or null.
   *
   * Returns null when the finished day is no longer in the active program —
   * the trainer deleted it, or published a new program — because the client
   * is being shown that program, and a session belonging to a day they can no
   * longer see would be a card pointing at nothing.
   */
  private async finishedToday(
    clientId: string,
    row: { days: ProgramDayRow[] },
  ): Promise<FinishedWorkoutView | null> {
    const finished = await this.dailyLogs.findFinishedWorkout(clientId, this.clock.today());
    if (!finished) return null;

    const day = row.days.find((candidate) => candidate.id === finished.workoutDayId);
    if (!day) return null;

    return this.toFinishedView(day, finished.workoutFinishedAt);
  }

  private toFinishedView(day: ProgramDayRow, finishedAt: Date): FinishedWorkoutView {
    const today = toIsoDate(this.clock.today());
    const logged = day.exercises.filter((exercise) =>
      exercise.logs.some((log) => toIsoDate(this.clock.dayOf(log.completedAt)) === today),
    ).length;

    return {
      dayId: day.id,
      finishedAt: finishedAt.toISOString(),
      logged,
      planned: day.exercises.length,
    };
  }

  async getById(user: AuthenticatedUser, programId: string): Promise<WorkoutProgramView> {
    await this.assertProgramAccess(user, programId);
    const row = await this.programs.findById(programId);
    if (!row) {
      throw new NotFoundException('البرنامج غير موجود');
    }
    return toWorkoutProgramView(row, this.fileUrl);
  }

  async updateProgram(
    user: AuthenticatedUser,
    programId: string,
    dto: UpdateProgramDto,
  ): Promise<WorkoutProgramView> {
    await this.assertProgramAccess(user, programId);
    const row = await this.programs.updateProgram(programId, {
      ...(dto.title !== undefined && { title: dto.title }),
      ...(dto.startDate !== undefined && { startDate: new Date(dto.startDate) }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    });
    return toWorkoutProgramView(row, this.fileUrl);
  }

  /**
   * `PATCH /programs/:id/status` — v0.5 F10.
   *
   * Publishing is the moment the client sees the programme, so it is the
   * moment to refuse an empty one: a programme with no exercise is not a
   * programme, and the client would open their app to a title and nothing
   * else.
   */
  async setStatus(
    user: AuthenticatedUser,
    programId: string,
    status: ProgramStatus,
  ): Promise<WorkoutProgramView> {
    const owner = await this.assertProgramAccess(user, programId);

    if (status === 'DRAFT') {
      return toWorkoutProgramView(await this.programs.unpublish(programId), this.fileUrl);
    }

    if (!(await this.programs.hasAnyExercise(programId))) {
      throw new BadRequestException(
        'لا يمكن نشر برنامج بدون تمارين — أضف يومًا وتمرينًا على الأقل',
      );
    }

    const row = await this.programs.publish(programId, owner.clientId);
    return toWorkoutProgramView(row, this.fileUrl);
  }

  /**
   * `POST /programs/:id/save-as-template` — v0.5 F10.
   *
   * Copies the programme onto the trainer's shelf. Logs are not copied: a
   * template is a plan, not a history.
   */
  async saveAsTemplate(
    user: AuthenticatedUser,
    programId: string,
    title?: string,
  ): Promise<ProgramTemplateView> {
    await this.assertProgramAccess(user, programId);

    const program = await this.programs.findById(programId);
    if (!program) {
      throw new NotFoundException('البرنامج غير موجود');
    }

    const days = await Promise.all(
      program.days.map(async (day) => ({
        dayLabel: day.dayLabel,
        exercises: await Promise.all(
          day.exercises.map(async (exercise) => ({
            name: exercise.name,
            sets: exercise.sets,
            reps: exercise.reps,
            restInterval: exercise.restInterval,
            notes: exercise.notes,
            videoUrl: exercise.videoUrl,
            // Duplicated, so deleting the programme never breaks the template.
            videoFile: await this.videos.copy(exercise.videoFile),
          })),
        ),
      })),
    );

    return this.templates.createFromProgram(user.id, {
      title: title?.trim() || program.title,
      notes: null,
      days,
    });
  }

  async deleteProgram(user: AuthenticatedUser, programId: string): Promise<void> {
    await this.assertProgramAccess(user, programId);
    await this.programs.deleteProgram(programId);
  }

  // ── Days ───────────────────────────────────────────────────────────────

  async addDay(
    user: AuthenticatedUser,
    programId: string,
    dto: CreateWorkoutDayDto,
  ): Promise<Omit<WorkoutDayView, 'exercises'>> {
    await this.assertProgramAccess(user, programId);
    const orderIndex = dto.orderIndex ?? (await this.programs.nextDayOrderIndex(programId));
    return this.programs.createDay(programId, { dayLabel: dto.dayLabel, orderIndex });
  }

  async updateDay(
    user: AuthenticatedUser,
    dayId: string,
    dto: UpdateWorkoutDayDto,
  ): Promise<Omit<WorkoutDayView, 'exercises'>> {
    await this.assertDayAccess(user, dayId);
    return this.programs.updateDay(dayId, {
      ...(dto.dayLabel !== undefined && { dayLabel: dto.dayLabel }),
      ...(dto.orderIndex !== undefined && { orderIndex: dto.orderIndex }),
    });
  }

  /**
   * v0.5 F3: a day whose exercises have logs cannot be deleted.
   *
   * Without this the delete cascades through ExerciseItem to ExerciseLog and
   * takes the client's recorded history with it — silently, and with no way
   * back. Archiving a programme is what the trainer wants here.
   */
  async deleteDay(user: AuthenticatedUser, dayId: string): Promise<void> {
    await this.assertDayAccess(user, dayId);

    const logs = await this.programs.countDayLogs(dayId);
    if (logs > 0) {
      throw new ConflictException(
        'لا يمكن حذف يوم فيه تمارين سجّلها المتدرب — التسجيلات ستُحذف معه',
      );
    }

    await this.programs.deleteDay(dayId);
  }

  // ── Exercises ──────────────────────────────────────────────────────────

  async addExercise(
    user: AuthenticatedUser,
    dayId: string,
    dto: CreateExerciseItemDto,
  ): Promise<ExerciseView> {
    await this.assertDayAccess(user, dayId);
    const orderIndex = dto.orderIndex ?? (await this.programs.nextExerciseOrderIndex(dayId));
    const libraryItem = await this.resolveLibraryItem(user, dto);

    const row = await this.programs.createExercise(dayId, {
      name: dto.name,
      sets: dto.sets,
      reps: dto.reps,
      restInterval: dto.restInterval ?? null,
      notes: dto.notes ?? null,
      // Picking from the library saves pasting the demonstration link again —
      // but anything the trainer typed here wins over what the entry holds.
      videoUrl: dto.videoUrl ?? libraryItem?.videoUrl ?? null,
      libraryItemId: libraryItem?.id ?? null,
      orderIndex,
    });
    return this.withVideo(row);
  }

  /**
   * v0.5 F11. Picking from the library links the entry; typing a new name
   * files it away so the next programme can autocomplete it. Either way the
   * exercise keeps its own copy of every detail, so editing or deleting a
   * library entry later never rewrites a plan a client is following.
   */
  private async resolveLibraryItem(
    user: AuthenticatedUser,
    dto: CreateExerciseItemDto,
  ): Promise<{ id: string; videoUrl: string | null } | null> {
    // The route is trainer-only, so `user.id` is the library's owner. Checked
    // rather than assumed: filing an exercise under a client's id would mean a
    // foreign key error at the worst possible moment.
    if (user.role !== Role.Trainer) {
      return null;
    }

    if (dto.libraryItemId) {
      return this.library.getOwnedOrThrow(user.id, dto.libraryItemId);
    }
    if (dto.saveToLibrary === false) {
      return null;
    }
    return this.library.ensure(user.id, dto.name);
  }

  async updateExercise(
    user: AuthenticatedUser,
    exerciseId: string,
    dto: UpdateExerciseItemDto,
  ): Promise<ExerciseView> {
    await this.assertExerciseAccess(user, exerciseId);

    // Setting a link removes any uploaded file, so the two never disagree.
    if (dto.videoUrl) {
      const current = await this.programs.findExerciseVideo(exerciseId);
      await this.videos.remove(current?.videoFile ?? null);
    }

    const row = await this.programs.updateExercise(exerciseId, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.sets !== undefined && { sets: dto.sets }),
      ...(dto.reps !== undefined && { reps: dto.reps }),
      ...(dto.restInterval !== undefined && { restInterval: dto.restInterval }),
      ...(dto.notes !== undefined && { notes: dto.notes }),
      ...(dto.orderIndex !== undefined && { orderIndex: dto.orderIndex }),
      ...(dto.videoUrl !== undefined && { videoUrl: dto.videoUrl || null, videoFile: null }),
    });
    return this.withVideo(row);
  }

  // ── Exercise video ─────────────────────────────────────────────────────

  /** `POST /exercises/:id/video` — replaces whatever was attached before. */
  async attachVideo(
    user: AuthenticatedUser,
    exerciseId: string,
    file: Express.Multer.File,
  ): Promise<ExerciseView> {
    await this.assertExerciseAccess(user, exerciseId);

    const current = await this.programs.findExerciseVideo(exerciseId);
    const filename = await this.videos.save(file);

    const row = await this.programs.updateExercise(exerciseId, {
      videoFile: filename,
      videoUrl: null,
    });

    // Only bin the old file once the new one is safely recorded.
    await this.videos.remove(current?.videoFile ?? null);

    return this.withVideo(row);
  }

  async removeVideo(user: AuthenticatedUser, exerciseId: string): Promise<ExerciseView> {
    await this.assertExerciseAccess(user, exerciseId);

    const current = await this.programs.findExerciseVideo(exerciseId);
    const row = await this.programs.updateExercise(exerciseId, {
      videoFile: null,
      videoUrl: null,
    });
    await this.videos.remove(current?.videoFile ?? null);

    return this.withVideo(row);
  }

  private withVideo(row: {
    id: string;
    name: string;
    sets: number;
    reps: string;
    restInterval: string | null;
    notes: string | null;
    orderIndex: number;
    videoUrl: string | null;
    videoFile: string | null;
  }): ExerciseView {
    return {
      id: row.id,
      name: row.name,
      sets: row.sets,
      reps: row.reps,
      restInterval: row.restInterval,
      notes: row.notes,
      orderIndex: row.orderIndex,
      video: toExerciseVideo(row.videoUrl, row.videoFile, this.fileUrl),
    };
  }

  /** v0.5 F3: see `deleteDay` — the logs would cascade away with it. */
  async deleteExercise(user: AuthenticatedUser, exerciseId: string): Promise<void> {
    await this.assertExerciseAccess(user, exerciseId);

    const logs = await this.programs.countExerciseLogs(exerciseId);
    if (logs > 0) {
      throw new ConflictException('لا يمكن حذف تمرين سجّله المتدرب — التسجيلات ستُحذف معه');
    }

    await this.programs.deleteExercise(exerciseId);
  }

  // ── Exercise logs ──────────────────────────────────────────────────────

  /** `POST /exercises/:id/logs` — the client records what they actually did. */
  async logExercise(
    user: AuthenticatedUser,
    exerciseId: string,
    dto: CreateExerciseLogDto,
  ): Promise<ExerciseLogView> {
    await this.assertExerciseAccess(user, exerciseId);
    const row = await this.programs.createLog(exerciseId, {
      actualWeightKg: dto.actualWeightKg ?? null,
      actualReps: dto.actualReps ?? null,
      setNumber: dto.setNumber,
      ...(dto.completedAt && { completedAt: new Date(dto.completedAt) }),
    });
    return { ...row, completedAt: row.completedAt.toISOString() };
  }

  /**
   * `PUT /exercises/:id/sets` — the day's sets, saved together.
   *
   * The screen holds every set at once, so it sends every set at once and
   * this replaces the day. That makes correcting set 2 and deleting set 3 the
   * same operation as entering them, instead of three endpoints and a diff.
   *
   * A set with neither weight nor reps is dropped rather than stored: an
   * empty row is how the client says they did not do that set, and storing a
   * row of two nulls would make "skipped" and "did it, recorded nothing"
   * indistinguishable.
   */
  async saveSets(
    user: AuthenticatedUser,
    exerciseId: string,
    dto: SaveSetsDto,
  ): Promise<ExerciseLogView[]> {
    await this.assertExerciseAccess(user, exerciseId);

    const seen = new Set<number>();
    for (const set of dto.sets) {
      if (seen.has(set.setNumber)) {
        throw new BadRequestException(`الجولة رقم ${set.setNumber} مكررة`);
      }
      seen.add(set.setNumber);
    }

    const filled = dto.sets
      .filter((set) => set.weightKg != null || set.reps != null)
      .map((set) => ({
        setNumber: set.setNumber,
        actualWeightKg: set.weightKg ?? null,
        actualReps: set.reps ?? null,
      }));

    const today = this.clock.today();
    const rows = await this.programs.replaceSetsForDay(
      exerciseId,
      today,
      addDays(today, 1),
      filled,
      this.clock.now(),
    );

    return rows.map((row) => ({ ...row, completedAt: row.completedAt.toISOString() }));
  }

  /** `PATCH /exercises/logs/:logId` — the client corrects what they recorded. */
  async updateLog(
    user: AuthenticatedUser,
    logId: string,
    dto: UpdateExerciseLogDto,
  ): Promise<ExerciseLogView> {
    await this.assertLogAccess(user, logId);
    const row = await this.programs.updateLog(logId, {
      actualWeightKg: dto.actualWeightKg,
      actualReps: dto.actualReps,
      setNumber: dto.setNumber,
    });
    return { ...row, completedAt: row.completedAt.toISOString() };
  }

  async deleteLog(user: AuthenticatedUser, logId: string): Promise<void> {
    await this.assertLogAccess(user, logId);
    await this.programs.deleteLog(logId);
  }

  // ── Authorisation helpers ──────────────────────────────────────────────
  //
  // Each resource is authorised by resolving it to its owning client and then
  // applying the single rule in ClientAccessService, so trainers can only touch
  // their own clients' programs and a client can only touch their own.

  private async assertLogAccess(user: AuthenticatedUser, logId: string): Promise<void> {
    const owner = await this.programs.findLogOwner(logId);
    if (!owner) {
      throw new NotFoundException('السجل غير موجود');
    }
    await this.access.assertCanAccess(user, owner.clientId);
  }

  /** Returns the owner so callers that need the client id do not re-query. */
  private async assertProgramAccess(
    user: AuthenticatedUser,
    programId: string,
  ): Promise<{ clientId: string }> {
    const owner = await this.programs.findProgramOwner(programId);
    if (!owner) {
      throw new NotFoundException('البرنامج غير موجود');
    }
    await this.access.assertCanAccess(user, owner.clientId);
    return owner;
  }

  private async assertDayAccess(user: AuthenticatedUser, dayId: string): Promise<void> {
    const owner = await this.programs.findDayOwner(dayId);
    if (!owner) {
      throw new NotFoundException('اليوم التدريبي غير موجود');
    }
    await this.access.assertCanAccess(user, owner.clientId);
  }

  private async assertExerciseAccess(user: AuthenticatedUser, exerciseId: string): Promise<void> {
    const owner = await this.programs.findExerciseOwner(exerciseId);
    if (!owner) {
      throw new NotFoundException('التمرين غير موجود');
    }
    await this.access.assertCanAccess(user, owner.clientId);
  }
}
