import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  exerciseLogSelect,
  workoutProgramSelect,
  type ExerciseLogRow,
  type WorkoutProgramRow,
} from './programs.select';

/** Just enough of the ownership chain to authorise a request. */
export interface OwnerRef {
  clientId: string;
}

@Injectable()
export class ProgramsRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ── Programs ───────────────────────────────────────────────────────────

  /**
   * What the client's app resolves. v0.5 F10: a DRAFT is invisible to them,
   * so the status filter here is the whole protection — it is the one query a
   * client's request reaches.
   */
  findActiveForClient(clientId: string): Promise<WorkoutProgramRow | null> {
    return this.prisma.workoutProgram.findFirst({
      where: { clientId, isActive: true, status: 'PUBLISHED' },
      orderBy: { createdAt: 'desc' },
      select: workoutProgramSelect,
    });
  }

  findAllForClient(clientId: string): Promise<WorkoutProgramRow[]> {
    return this.prisma.workoutProgram.findMany({
      where: { clientId },
      orderBy: [{ isActive: 'desc' }, { startDate: 'desc' }],
      select: workoutProgramSelect,
    });
  }

  findById(id: string): Promise<WorkoutProgramRow | null> {
    return this.prisma.workoutProgram.findUnique({ where: { id }, select: workoutProgramSelect });
  }

  /**
   * Creates a DRAFT program.
   *
   * It deliberately does **not** retire the client's current program: in v0.5
   * the trainer builds the next one while the client is still following the
   * live one, and the handover happens at publish. Retiring here would blank
   * their app for however long the build takes.
   */
  createDraft(
    clientId: string,
    data: { title: string; startDate: Date; sourceTemplateId?: string },
  ): Promise<WorkoutProgramRow> {
    return this.prisma.workoutProgram.create({
      data: {
        clientId,
        title: data.title,
        startDate: data.startDate,
        sourceTemplateId: data.sourceTemplateId ?? null,
        status: 'DRAFT',
        isActive: true,
      },
      select: workoutProgramSelect,
    });
  }

  /**
   * Publishes a program and retires every other one the client has, in one
   * transaction — `GET /programs/active` must resolve to exactly one, and a
   * half-applied publish would leave two.
   */
  async publish(id: string, clientId: string): Promise<WorkoutProgramRow> {
    return this.prisma.$transaction(async (tx) => {
      await tx.workoutProgram.updateMany({
        where: { clientId, id: { not: id } },
        data: { isActive: false },
      });

      return tx.workoutProgram.update({
        where: { id },
        data: { status: 'PUBLISHED', isActive: true },
        select: workoutProgramSelect,
      });
    });
  }

  /** Back to DRAFT, which hides it from the client again. */
  unpublish(id: string): Promise<WorkoutProgramRow> {
    return this.prisma.workoutProgram.update({
      where: { id },
      data: { status: 'DRAFT' },
      select: workoutProgramSelect,
    });
  }

  /** Whether a program has a day holding at least one exercise (F10). */
  async hasAnyExercise(id: string): Promise<boolean> {
    const count = await this.prisma.exerciseItem.count({
      where: { workoutDay: { programId: id } },
    });
    return count > 0;
  }

  /** How many logs a client has recorded against this exercise. */
  countExerciseLogs(exerciseId: string): Promise<number> {
    return this.prisma.exerciseLog.count({ where: { exerciseItemId: exerciseId } });
  }

  /** How many logs exist across every exercise of a day. */
  countDayLogs(dayId: string): Promise<number> {
    return this.prisma.exerciseLog.count({
      where: { exerciseItem: { workoutDayId: dayId } },
    });
  }

  /**
   * Creates a programme with its days and exercises already populated, used
   * when applying a template.
   */
  async createDraftFromTemplate(
    clientId: string,
    data: { title: string; startDate: Date; sourceTemplateId: string },
    days: {
      dayLabel: string;
      exercises: Omit<Prisma.ExerciseItemUncheckedCreateInput, 'workoutDayId' | 'id'>[];
    }[],
  ): Promise<WorkoutProgramRow> {
    // One transaction, so a client never ends up with a half-copied programme.
    // Like `createDraft`, it leaves the live programme alone until publish.
    return this.prisma.$transaction(async (tx) => {
      return tx.workoutProgram.create({
        data: {
          clientId,
          title: data.title,
          startDate: data.startDate,
          sourceTemplateId: data.sourceTemplateId,
          status: 'DRAFT',
          isActive: true,
          days: {
            create: days.map((day, dayIndex) => ({
              dayLabel: day.dayLabel,
              orderIndex: dayIndex,
              exercises: {
                create: day.exercises.map((exercise, index) => ({
                  ...exercise,
                  orderIndex: index,
                })),
              },
            })),
          },
        },
        select: workoutProgramSelect,
      });
    });
  }

  updateProgram(id: string, data: Prisma.WorkoutProgramUpdateInput): Promise<WorkoutProgramRow> {
    return this.prisma.workoutProgram.update({ where: { id }, data, select: workoutProgramSelect });
  }

  async deleteProgram(id: string): Promise<void> {
    await this.prisma.workoutProgram.delete({ where: { id } });
  }

  findProgramOwner(id: string): Promise<OwnerRef | null> {
    return this.prisma.workoutProgram.findUnique({ where: { id }, select: { clientId: true } });
  }

  // ── Days ───────────────────────────────────────────────────────────────

  createDay(programId: string, data: { dayLabel: string; orderIndex: number }) {
    return this.prisma.workoutDay.create({
      data: { programId, ...data },
      select: { id: true, dayLabel: true, orderIndex: true },
    });
  }

  updateDay(id: string, data: Prisma.WorkoutDayUpdateInput) {
    return this.prisma.workoutDay.update({
      where: { id },
      data,
      select: { id: true, dayLabel: true, orderIndex: true },
    });
  }

  async deleteDay(id: string): Promise<void> {
    await this.prisma.workoutDay.delete({ where: { id } });
  }

  async findDayOwner(id: string): Promise<OwnerRef | null> {
    const row = await this.prisma.workoutDay.findUnique({
      where: { id },
      select: { program: { select: { clientId: true } } },
    });
    return row ? { clientId: row.program.clientId } : null;
  }

  /** Next free slot, so the trainer never has to supply orderIndex by hand. */
  async nextDayOrderIndex(programId: string): Promise<number> {
    const last = await this.prisma.workoutDay.findFirst({
      where: { programId },
      orderBy: { orderIndex: 'desc' },
      select: { orderIndex: true },
    });
    return last ? last.orderIndex + 1 : 0;
  }

  // ── Exercises ──────────────────────────────────────────────────────────

  createExercise(
    workoutDayId: string,
    data: Omit<Prisma.ExerciseItemUncheckedCreateInput, 'workoutDayId'>,
  ) {
    return this.prisma.exerciseItem.create({
      data: { workoutDayId, ...data },
      select: exerciseFields,
    });
  }

  updateExercise(id: string, data: Prisma.ExerciseItemUpdateInput) {
    return this.prisma.exerciseItem.update({ where: { id }, data, select: exerciseFields });
  }

  async deleteExercise(id: string): Promise<void> {
    await this.prisma.exerciseItem.delete({ where: { id } });
  }

  /** The video currently attached, so an old upload can be cleaned up. */
  findExerciseVideo(id: string): Promise<{ videoFile: string | null } | null> {
    return this.prisma.exerciseItem.findUnique({
      where: { id },
      select: { videoFile: true },
    });
  }

  async findExerciseOwner(id: string): Promise<OwnerRef | null> {
    const row = await this.prisma.exerciseItem.findUnique({
      where: { id },
      select: { workoutDay: { select: { program: { select: { clientId: true } } } } },
    });
    return row ? { clientId: row.workoutDay.program.clientId } : null;
  }

  async nextExerciseOrderIndex(workoutDayId: string): Promise<number> {
    const last = await this.prisma.exerciseItem.findFirst({
      where: { workoutDayId },
      orderBy: { orderIndex: 'desc' },
      select: { orderIndex: true },
    });
    return last ? last.orderIndex + 1 : 0;
  }

  // ── Exercise logs ──────────────────────────────────────────────────────

  createLog(
    exerciseItemId: string,
    data: {
      actualWeightKg?: number | null;
      actualReps?: number | null;
      setNumber?: number;
      completedAt?: Date;
    },
  ) {
    return this.prisma.exerciseLog.create({
      data: {
        exerciseItemId,
        actualWeightKg: data.actualWeightKg ?? null,
        actualReps: data.actualReps ?? null,
        setNumber: data.setNumber ?? 1,
        ...(data.completedAt && { completedAt: data.completedAt }),
      },
      select: exerciseLogSelect,
    });
  }

  /** An undefined field is left as it is; null clears it. */
  updateLog(
    id: string,
    data: { actualWeightKg?: number | null; actualReps?: number | null; setNumber?: number },
  ) {
    return this.prisma.exerciseLog.update({
      where: { id },
      data,
      select: exerciseLogSelect,
    });
  }

  /**
   * Replaces one exercise's sets for one day.
   *
   * Delete-then-create in a transaction rather than diffing: the client's
   * screen holds the whole day's sets, so what it sends IS the day. Diffing
   * would mean matching rows by set number and inventing an answer for the
   * ones that moved, which is work in aid of nothing.
   */
  async replaceSetsForDay(
    exerciseItemId: string,
    from: Date,
    toExclusive: Date,
    sets: { setNumber: number; actualWeightKg: number | null; actualReps: number | null }[],
    completedAt: Date,
  ): Promise<ExerciseLogRow[]> {
    return this.prisma.$transaction(async (tx) => {
      await tx.exerciseLog.deleteMany({
        where: { exerciseItemId, completedAt: { gte: from, lt: toExclusive } },
      });

      if (sets.length > 0) {
        await tx.exerciseLog.createMany({
          data: sets.map((set) => ({ exerciseItemId, completedAt, ...set })),
        });
      }

      return tx.exerciseLog.findMany({
        where: { exerciseItemId, completedAt: { gte: from, lt: toExclusive } },
        orderBy: { setNumber: 'asc' },
        select: exerciseLogSelect,
      });
    });
  }

  async deleteLog(id: string): Promise<void> {
    await this.prisma.exerciseLog.delete({ where: { id } });
  }

  async findLogOwner(id: string): Promise<OwnerRef | null> {
    const row = await this.prisma.exerciseLog.findUnique({
      where: { id },
      select: {
        exerciseItem: {
          select: { workoutDay: { select: { program: { select: { clientId: true } } } } },
        },
      },
    });
    return row ? { clientId: row.exerciseItem.workoutDay.program.clientId } : null;
  }
}

const exerciseFields = {
  id: true,
  name: true,
  sets: true,
  reps: true,
  restInterval: true,
  notes: true,
  videoUrl: true,
  videoFile: true,
  orderIndex: true,
} satisfies Prisma.ExerciseItemSelect;
