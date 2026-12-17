import { Prisma } from '@prisma/client';

/** One performed set, wherever a log is read. */
export const exerciseLogSelect = {
  id: true,
  completedAt: true,
  setNumber: true,
  actualWeightKg: true,
  actualReps: true,
} as const;

export type ExerciseLogRow = {
  id: string;
  completedAt: Date;
  setNumber: number;
  actualWeightKg: number | null;
  actualReps: number | null;
};

/**
 * The full active-program tree: days → exercises → logs, ordered for display.
 * Defined once and reused by ProgramsRepository and the client profile query
 * so both return an identically shaped object.
 */
export const workoutProgramSelect = {
  id: true,
  title: true,
  startDate: true,
  status: true,
  isActive: true,
  sourceTemplateId: true,
  createdAt: true,
  days: {
    orderBy: { orderIndex: 'asc' },
    select: {
      id: true,
      dayLabel: true,
      orderIndex: true,
      exercises: {
        orderBy: { orderIndex: 'asc' },
        select: {
          id: true,
          name: true,
          sets: true,
          reps: true,
          restInterval: true,
          notes: true,
          videoUrl: true,
          videoFile: true,
          orderIndex: true,
          logs: {
            // Newest day first, and within a day the sets in the order they
            // were planned — a client reading "9, 10, 9" bottom-up would be
            // reading their own session backwards.
            orderBy: [{ completedAt: 'desc' }, { setNumber: 'asc' }],
            // A single fetch bounded per exercise — avoids the N+1 that a
            // per-exercise "latest logs" query would create.
            // Bounded per exercise to avoid an N+1; 30 is several days of
            // sets rather than several days of exercises now that a row is
            // one set.
            take: 30,
            select: exerciseLogSelect,
          },
        },
      },
    },
  },
} satisfies Prisma.WorkoutProgramSelect;

export type WorkoutProgramRow = Prisma.WorkoutProgramGetPayload<{
  select: typeof workoutProgramSelect;
}>;
