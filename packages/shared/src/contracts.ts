import type { Role } from './roles';
import type { WeekStartDay } from './week';

/** `POST /auth/login` */
export interface LoginResponse {
  accessToken: string;
  role: Role;
  user: { id: string; name: string; email: string };
}

/** `POST /auth/password` — a fresh token, since the change ended the old one. */
export interface PasswordChangedResponse {
  accessToken: string;
}

/**
 * How consistently a client has been logging, derived from the last 7 days.
 * `new` means there is too little history to judge: an unaccepted invite, or
 * their first few days. `behind` means nothing logged for three days or more.
 */
export type AdherenceStatus = 'new' | 'committed' | 'partial' | 'behind';

/**
 * v0.5 F12. `INVITED` means the client exists but has never set a password,
 * so they cannot sign in yet — the trainer still has a link to send.
 */
export type InviteStatus = 'INVITED' | 'ACTIVE';

export interface ClientSummary {
  id: string;
  name: string;
  email: string;
  inviteStatus: InviteStatus;
  phone: string | null;
  goalWeightKg: number | null;
  /** Weight recorded when the trainer set them up, in kg. */
  startWeightKg: number | null;
  startDate: string | null;
  createdAt: string;

  /** ISO date of their most recent daily log, or null if they never logged. */
  lastLogDate: string | null;
  /** Weight from that most recent log — the figure the trainer scans for. */
  latestWeightKg: number | null;
  /**
   * Seven booleans, oldest first, ending today: did they log that day?
   * Drives the week strip on the client card.
   */
  weekStrip: boolean[];
  /** Count of `true` in `weekStrip`, 0-7. */
  daysLoggedThisWeek: number;
  status: AdherenceStatus;
  /**
   * When the trainer archived them, or null while they are active. Archived
   * clients keep their history but leave the roster, drop out of the
   * adherence average, and cannot sign in.
   */
  archivedAt: string | null;
}

export interface ClientProfile extends ClientSummary {
  heightCm: number | null;
  age: number | null;
  goalNote: string | null;
  activeProgram: WorkoutProgramView | null;
  activeNutritionPlan: NutritionPlanView | null;
  latestDailyLog: DailyLogView | null;
  /** Which built-in daily questions this trainee is asked. See `DAILY_FIELD_KEYS`. */
  dailyFields: string[];
  /**
   * v0.5 F12 — present only in the response that creates a client without a
   * password, or that regenerates their invite. It is the single time the raw
   * token exists outside the client's own browser.
   */
  inviteUrl?: string;
}

/**
 * What a client may see about themselves. Deliberately narrower than the
 * trainer's `ClientProfile`: their own goal and their coach's note, without the
 * roster metadata the trainer uses to triage.
 */
export interface ClientSelfView {
  id: string;
  name: string;
  email: string;
  heightCm: number | null;
  age: number | null;
  startDate: string | null;
  startWeightKg: number | null;
  goalWeightKg: number | null;
  /** The trainer's note about this client's goal — shown as the coach's note. */
  goalNote: string | null;
  trainerName: string;
  /**
   * Which of the built-in daily questions this trainee's own log asks, in the
   * canonical order of `DAILY_FIELD_KEYS`. The wizard renders these and then
   * the trainer's own daily questions after them.
   */
  dailyFields: string[];
}

/**
 * The built-in daily-log questions, in the order they are asked.
 *
 * They live in the shared package rather than in the web app because the API
 * validates against them: a trainer may switch any of them off for a trainee,
 * but may not invent an eleventh key here — anything the trainer adds beyond
 * these is a question on a DAILY check-in form, which is a different thing
 * with a different home. Each key maps to one column on `DailyLog`, which is
 * what lets weight, sleep and the rest be charted; a free-text answer to a
 * trainer's own question cannot be.
 */
export const DAILY_FIELD_KEYS = [
  'weight',
  'kcal',
  'protein',
  'carb',
  'fat',
  'fiber',
  'water',
  'sleep',
  'steps',
  'note',
] as const;

export type DailyFieldKey = (typeof DAILY_FIELD_KEYS)[number];

export function isDailyFieldKey(value: string): value is DailyFieldKey {
  return (DAILY_FIELD_KEYS as readonly string[]).includes(value);
}

/** The most sets one exercise can carry, so a typo cannot create thousands. */
export const EXERCISE_MAX_SETS = 20;

/**
 * One performed set.
 *
 * Until v0.5 a whole exercise was one row and every set lived in a string:
 * "10/9/9". That could not answer whether the third set dropped off, or
 * whether the weight moved week to week, because none of it was data.
 */
export interface ExerciseLogView {
  id: string;
  completedAt: string;
  /** 1-based, in the order the trainer planned them. */
  setNumber: number;
  actualWeightKg: number | null;
  /**
   * Reps performed in this set. Null when the client left it blank — the
   * planned reps stay free text on the exercise ("8-10", "AMRAP",
   * "20 دقيقة"), because that is the trainer's instruction, not a count.
   */
  actualReps: number | null;
}

/** One set as the client enters it. Both fields blank means "did not do it". */
export interface ExerciseSetInput {
  setNumber: number;
  weightKg: number | null;
  reps: number | null;
}

/**
 * A demonstration video attached to an exercise, already resolved to something
 * the client can open — the app does not need to know whether the trainer
 * pasted a link or uploaded a file.
 */
export interface ExerciseVideo {
  kind: 'link' | 'upload';
  url: string;
}

export interface ExerciseItemView {
  id: string;
  name: string;
  sets: number;
  reps: string;
  restInterval: string | null;
  notes: string | null;
  orderIndex: number;
  /** Null when the trainer hasn't attached one — it is optional. */
  video: ExerciseVideo | null;
  logs: ExerciseLogView[];
}

/** Limits the API enforces on an uploaded exercise video. */
export const VIDEO_UPLOAD = {
  maxBytes: 50 * 1024 * 1024,
  mimeTypes: ['video/mp4', 'video/quicktime', 'video/webm'] as const,
  extensions: ['.mp4', '.mov', '.webm'] as const,
} as const;

export interface WorkoutDayView {
  id: string;
  dayLabel: string;
  orderIndex: number;
  exercises: ExerciseItemView[];
}

/**
 * v0.5 F10. A program is DRAFT until the trainer publishes it; the client only
 * ever receives PUBLISHED programs, so a half-built plan is never visible.
 */
export type ProgramStatus = 'DRAFT' | 'PUBLISHED';

/**
 * A session the client ended, as the client's own app reads it back.
 *
 * Ending a session is a separate fact from logging an exercise. Logs say what
 * was lifted; this says the client considers the day done — which they may do
 * having skipped half of it, and which is the only way the app can tell an
 * abandoned session from one still in progress.
 */
export interface FinishedWorkoutView {
  /** The program day that was finished. */
  dayId: string;
  /** When they ended it, ISO-8601. */
  finishedAt: string;
  /** How many of that day's exercises carried a log on that date. */
  logged: number;
  /** How many that day plans. `logged < planned` is a deliberate partial. */
  planned: number;
}

export interface WorkoutProgramView {
  id: string;
  title: string;
  startDate: string;
  status: ProgramStatus;
  isActive: boolean;
  /** Which template it was built from, for provenance. Null once that
      template is deleted, or if it was built from scratch. */
  sourceTemplateId: string | null;
  createdAt: string;
  days: WorkoutDayView[];
  /**
   * Today's finished session, or null if the client has not ended one.
   *
   * "Today" is the server's calendar day in `APP_TIMEZONE`, not the device's,
   * so the answer does not change when a client travels or crosses midnight
   * mid-session. Only sent on the client's own `GET /programs/active`; a
   * trainer reading a program gets null.
   */
  finishedToday: FinishedWorkoutView | null;
}

// ── Program templates ───────────────────────────────────────────────────

export interface TemplateExerciseView {
  id: string;
  name: string;
  sets: number;
  reps: string;
  restInterval: string | null;
  notes: string | null;
  orderIndex: number;
  video: ExerciseVideo | null;
}

export interface TemplateDayView {
  id: string;
  dayLabel: string;
  orderIndex: number;
  exercises: TemplateExerciseView[];
}

/** A reusable plan. Applying it copies into a WorkoutProgram — never links. */
export interface ProgramTemplateView {
  id: string;
  title: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  days: TemplateDayView[];
}

/** Row shape for the templates list, without loading every exercise. */
export interface ProgramTemplateSummary {
  id: string;
  title: string;
  notes: string | null;
  updatedAt: string;
  dayCount: number;
  exerciseCount: number;
}

export interface MealView {
  id: string;
  name: string;
  description: string;
}

export interface NutritionPlanView {
  id: string;
  dailyCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberMinG: number | null;
  waterMinL: number | null;
  stepsMin: number | null;
  isActive: boolean;
  createdAt: string;
  meals: MealView[];
}

export interface DailyLogView {
  id: string;
  /** ISO date, `YYYY-MM-DD`. One record per client per date. */
  logDate: string;
  weightKg: number | null;
  caloriesActual: number | null;
  carbsGActual: number | null;
  proteinGActual: number | null;
  fatGActual: number | null;
  fiberGActual: number | null;
  waterLActual: number | null;
  sleepHours: number | null;
  stepsActual: number | null;
  notes: string | null;
}

/**
 * A daily log as the trainer sees it: the client's own numbers plus whether
 * they trained that day, which lives in ExerciseLog rather than DailyLog.
 */
export interface ClientDailyLogView extends DailyLogView {
  /** True when at least one exercise was logged on this date. */
  workedOut: boolean;
}

/** One nutrient tracked in the weekly summary: what was eaten vs. what was targeted. */
export interface NutrientTotals {
  /** Sum of the client's logged values across the week. */
  actual: number;
  /** Plan target × 7 (null when no active nutrition plan sets this target). */
  target: number | null;
  /** `target - actual`, floored at 0. Null when there is no target. */
  remaining: number | null;
  /** Average per logged day (not per calendar day). Null when nothing was logged. */
  dailyAverage: number | null;
}

export interface WeightTrendPoint {
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  weightKg: number;
}

/** One training day in the active program, and whether it happened this week. */
export interface AdherenceDay {
  id: string;
  label: string;
  /** True when at least one exercise from this day was logged during the week. */
  logged: boolean;
  /**
   * True when the client ended a session on this day during the week.
   *
   * `logged` without `finished` is a session that was started and never
   * closed — one exercise entered and then nothing. The pair is the whole
   * reason this field exists: before it, a client who logged a single
   * exercise and a client who completed the session were indistinguishable.
   */
  finished: boolean;
}

export interface WeeklyAdherence {
  /** ExerciseItems planned for the week (one pass through the active program). */
  planned: number;
  /** Distinct ExerciseItems the client logged during the week. */
  logged: number;
  /** `logged / planned`, 0–1. Null when nothing was planned. */
  rate: number | null;
  /**
   * Day-level view of the same week, in program order. A trainer thinks in
   * sessions ("3 of 4 days"), which the exercise counts above do not answer.
   */
  days: AdherenceDay[];
}

export interface WeekComparison {
  averageWeightKg: number | null;
  averageCaloriesPerLoggedDay: number | null;
  averageSleepHours: number | null;
  adherenceRate: number | null;
}

/** `GET /clients/:id/weekly-summary?week=YYYY-Www` */
export interface WeeklySummaryView {
  /** Week identifier, e.g. `2026-W35`. */
  week: string;
  /**
   * First day of the week, `YYYY-MM-DD`. Which weekday that is depends on the
   * trainer's `weekStartDay`, so do not assume Monday — read it from here.
   */
  weekStart: string;
  /** Last day of the week, `YYYY-MM-DD`, inclusive. */
  weekEnd: string;
  daysLogged: number;
  averageWeightKg: number | null;
  weightChangeKg: number | null;
  weightTrend: WeightTrendPoint[];
  nutrition: {
    calories: NutrientTotals;
    protein: NutrientTotals;
    carbs: NutrientTotals;
    fat: NutrientTotals;
    fiber: NutrientTotals;
    waterL: NutrientTotals;
    steps: NutrientTotals;
  };
  averageSleepHours: number | null;
  adherence: WeeklyAdherence;
  previousWeek: WeekComparison;
  /**
   * The week's check-ins, so the trainer reads what the client said beside
   * what the numbers did. Empty when nothing was assigned that week.
   */
  checkIns: WeeklyCheckInView[];
}

/** Unified error body produced by the global exception filter. */
export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
  timestamp: string;
  path: string;
}

// ── Exercise library (v0.5 F11) ─────────────────────────────────────────

/**
 * Coarse muscle grouping, used to filter the library. Deliberately short:
 * a trainer picking from a dropdown mid-build wants eight choices, not forty.
 * `OTHER` is the default so an exercise saved in passing never forces a
 * decision the trainer has not made yet.
 */
export type MuscleGroup =
  | 'CHEST'
  | 'BACK'
  | 'SHOULDERS'
  | 'ARMS'
  | 'LEGS'
  | 'GLUTES'
  | 'CORE'
  | 'CARDIO'
  | 'FULL_BODY'
  | 'OTHER';

/** Display order for pickers — not alphabetical, but push → pull → legs → rest. */
export const MUSCLE_GROUPS: readonly MuscleGroup[] = [
  'CHEST',
  'BACK',
  'SHOULDERS',
  'ARMS',
  'LEGS',
  'GLUTES',
  'CORE',
  'CARDIO',
  'FULL_BODY',
  'OTHER',
];

/** One entry in a trainer's private exercise library. */
export interface ExerciseLibraryItemView {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  /** Free text: "بار", "دمبل", "كيبل", "وزن الجسم"… */
  equipment: string | null;
  /** A demonstration link that new exercises inherit when none is given. */
  videoUrl: string | null;
  notes: string | null;
  /** How many exercises across all this trainer's programmes point at it. */
  usageCount: number;
  updatedAt: string;
}

/**
 * The search endpoint never returns more than this. An autocomplete list is
 * read, not scrolled — past twenty rows the trainer should type another letter.
 */
export const EXERCISE_LIBRARY_SEARCH_LIMIT = 20;

/* ------------------------------------------------------------------ *
 * v0.5 F9 — weekly check-ins
 * ------------------------------------------------------------------ */

/** What a check-in question asks for, and so how its answer is stored. */
export type QuestionType = 'TEXT' | 'NUMBER' | 'SCALE' | 'SINGLE_CHOICE' | 'MULTI_CHOICE';

/** Display order for the question-type picker: plainest first. */
export const QUESTION_TYPES: readonly QuestionType[] = [
  'TEXT',
  'NUMBER',
  'SCALE',
  'SINGLE_CHOICE',
  'MULTI_CHOICE',
];

/** The two types whose answers come from a fixed list. */
export const CHOICE_QUESTION_TYPES: readonly QuestionType[] = ['SINGLE_CHOICE', 'MULTI_CHOICE'];

export interface CheckInQuestionView {
  id: string;
  prompt: string;
  type: QuestionType;
  isRequired: boolean;
  orderIndex: number;
  isArchived: boolean;
  /** Non-empty only for the choice types. */
  options: string[];
  /** Inclusive bounds, `SCALE` only. */
  scaleMin: number | null;
  scaleMax: number | null;
  /** What the figure is measured in, `NUMBER` only — «سم», «كجم». */
  unit: string | null;
  /**
   * True once somebody has answered it. The editor uses this to grey out the
   * prompt, the type and the options — changing those would rewrite what past
   * answers meant, so the API refuses with a 409.
   */
  hasAnswers: boolean;
}

export interface CheckInFormView {
  id: string;
  title: string;
  description: string | null;
  isArchived: boolean;
  questions: CheckInQuestionView[];
  /** How many clients are currently assigned this form. */
  assignedCount: number;
  /**
   * Null for a template on the trainer's library; set for a form that belongs
   * to one trainee and may be edited without touching anybody else. See the
   * `clientId` note on `CheckInForm` in the schema for why both exist.
   */
  clientId: string | null;
  /** The trainee's name when the form is theirs; null for a shared template. */
  clientName: string | null;
  updatedAt: string;
}

/**
 * A form is read week after week on a phone, so it stays short on purpose:
 * the spec makes submission rate a success metric, and long forms are how
 * that metric dies.
 */
export const CHECKIN_MAX_QUESTIONS = 7;

/** Bounds a `SCALE` question's own bounds must sit inside. */
export const CHECKIN_SCALE_LIMITS = { min: 0, max: 10 } as const;

/** A choice question needs at least this many options to be worth asking. */
export const CHECKIN_MIN_OPTIONS = 2;
export const CHECKIN_MAX_OPTIONS = 8;

/**
 * The handful of choices that belong to the trainer rather than to any one
 * client. Small on purpose — a settings screen nobody opens is worse than no
 * settings screen.
 */
export interface TrainerSettingsView {
  /**
   * Which day this trainer's week begins: 1 = Monday … 7 = Sunday. It decides
   * which days the weekly summary adds up and the period a check-in is filed
   * under, so the two can never drift apart.
   */
  weekStartDay: WeekStartDay;
}

/** How often a check-in comes round. */
export type CheckInCadence = 'DAILY' | 'WEEKLY' | 'EVERY_N_DAYS' | 'MONTHLY';

export const CHECKIN_CADENCES: readonly CheckInCadence[] = [
  'DAILY',
  'WEEKLY',
  'EVERY_N_DAYS',
  'MONTHLY',
];

/** Bounds on an `EVERY_N_DAYS` cycle. */
export const CHECKIN_INTERVAL_LIMITS = { min: 2, max: 90 } as const;

/**
 * The highest day of the month a `MONTHLY` check-in may fall on.
 *
 * February is why. A check-in due on the 30th would simply not happen in
 * February, and a rule that silently moves it to the 28th makes the period
 * boundaries disagree with the trainer's own setting. 28 is the last day
 * every month has.
 */
export const CHECKIN_MAX_DAY_OF_MONTH = 28;

/**
 * When a check-in is expected. A discriminated union rather than four
 * nullable fields, so a WEEKLY schedule cannot be constructed without its
 * day and an EVERY_N_DAYS one cannot be constructed without its anchor.
 */
export type CheckInSchedule =
  | { cadence: 'DAILY' }
  | { cadence: 'WEEKLY'; dueDayOfWeek: number }
  | { cadence: 'EVERY_N_DAYS'; intervalDays: number; anchorDate: string }
  | { cadence: 'MONTHLY'; dueDayOfMonth: number };

/** A form a client is expected to fill in, and when. */
export interface CheckInAssignmentView {
  formId: string;
  title: string;
  schedule: CheckInSchedule;
  isActive: boolean;
  /** True once the form itself has been retired. */
  isFormArchived: boolean;
  /** Set when this form belongs to this trainee alone rather than the library. */
  clientId: string | null;
}

/**
 * Where a check-in stands this week, relative to the day it is expected.
 * There is no `DONE`: `submittedAt` says whether it has been answered, and
 * keeping the two apart means a late submission still reads as late.
 */
export type CheckInStatus = 'UPCOMING' | 'DUE' | 'OVERDUE';

/** A question as the client sees it — no editing metadata. */
export interface ClientQuestionView {
  id: string;
  prompt: string;
  type: QuestionType;
  isRequired: boolean;
  options: string[];
  scaleMin: number | null;
  scaleMax: number | null;
  unit: string | null;
}

/** One check-in the client owes this period. */
export interface PendingCheckInView {
  formId: string;
  title: string;
  description: string | null;
  cadence: CheckInCadence;
  /** First day of the period this is filed under, `YYYY-MM-DD`. */
  periodStart: string;
  /** The calendar date the answers are expected, `YYYY-MM-DD`. */
  dueDate: string;
  status: CheckInStatus;
  /** Null until they answer it this period. */
  submittedAt: string | null;
  questionCount: number;
}

/** A check-in opened for answering. */
export interface ClientCheckInView extends PendingCheckInView {
  questions: ClientQuestionView[];
  /** What they already sent this period, so re-opening it is an edit. */
  answers: CheckInAnswerInput[];
}

/**
 * One answer on the way in. Exactly one field is filled, chosen by the
 * question's type: `TEXT` sends `text`, `NUMBER` and `SCALE` send `number`,
 * the two choice types send `choices`.
 */
export interface CheckInAnswerInput {
  questionId: string;
  text?: string;
  number?: number;
  choices?: string[];
}

export const CHECKIN_TEXT_MAX = 1000;

/** One answer as the trainer reads it, carrying the question it answers. */
export interface CheckInAnswerView {
  questionId: string;
  prompt: string;
  type: QuestionType;
  text: string | null;
  number: number | null;
  choices: string[];
  /** Only set on a SCALE question — a bare 4 does not say 4 out of what. */
  scaleMin: number | null;
  scaleMax: number | null;
  /** True when the question was answered; a skipped optional one is false. */
  answered: boolean;
}

/**
 * A check-in as it appears beside the week's numbers.
 *
 * `submittedAt: null` with no answers is a week the client did not check in —
 * which is the thing the trainer most needs to see, so it is a row rather
 * than an absence.
 */
export interface WeeklyCheckInView {
  formId: string;
  title: string;
  submittedAt: string | null;
  answers: CheckInAnswerView[];
}

/* ── A trainee's check-in history, on their profile ────────────────────── */

/**
 * One numeric question followed across every submission of its form.
 *
 * This is the reason a `NUMBER` question carries a unit. A waist measurement
 * is only worth asking for repeatedly if the trainer can see it move, and a
 * column of bare figures is not a trend — so every numeric question gets its
 * own series, oldest first, and the profile draws it.
 */
export interface CheckInSeriesView {
  questionId: string;
  prompt: string;
  unit: string | null;
  /** Oldest first. A period the trainee skipped is simply absent. */
  points: { periodStart: string; value: number }[];
}

/** One past submission, with everything that was answered. */
export interface CheckInHistoryEntryView {
  periodStart: string;
  submittedAt: string;
  answers: CheckInAnswerView[];
}

/**
 * Everything one assigned check-in has produced for one trainee.
 *
 * Returned per form rather than as one flat list of submissions, because a
 * trainee on two check-ins has two unrelated histories: a daily mood question
 * and a fortnightly set of measurements share a trainee and nothing else, and
 * interleaving them by date would make neither readable.
 */
export interface ClientCheckInHistoryView {
  formId: string;
  title: string;
  description: string | null;
  schedule: CheckInSchedule;
  isActive: boolean;
  /** Numeric questions, each with its own series. Empty when none are numeric. */
  series: CheckInSeriesView[];
  /** Most recent first — the trainer reads the latest check-in, not the first. */
  entries: CheckInHistoryEntryView[];
}

/* ── Request access (public landing page) ──────────────────────────────── */

/**
 * How many trainees a coach follows today. A band, not a figure: nobody knows
 * their exact count while filling in a form, and the band is what a pricing
 * decision can actually be made on.
 */
export const TRAINEE_BANDS = ['UP_TO_5', 'FROM_6_TO_15', 'FROM_16_TO_30', 'OVER_30'] as const;
export type TraineeBand = (typeof TRAINEE_BANDS)[number];

/** Field limits the public request-access endpoint enforces. */
export const ACCESS_REQUEST = {
  nameMin: 2,
  nameMax: 120,
  /** Digits after normalisation, `+` excluded: 9 covers `5XXXXXXXX`, 15 is E.164. */
  whatsappMinDigits: 9,
  whatsappMaxDigits: 15,
} as const;

/**
 * All the endpoint says back.
 *
 * Deliberately not the stored row: an unauthenticated caller gets no id to
 * probe with and no echo of what was written.
 */
export interface AccessRequestReceived {
  received: true;
}

/* ------------------------------------------------------------------ *
 * Platform administration (مشرف النظام)
 *
 * Everything below is served only to `Role.Admin`. The vocabulary is the
 * schema's, not the console's: a **coach** is a `Trainer` (المدرب) and a
 * **trainee** is a `Client` (المتدرب). The admin console reads across every
 * coach, which is the one thing no coach-scoped route may ever do.
 * ------------------------------------------------------------------ */

/**
 * A coach as the console lists them.
 *
 * `setupStatus` reuses `InviteStatus` on purpose: a coach an admin has just
 * registered is in exactly the state a freshly-invited trainee is in — the
 * account exists, has no password, and cannot sign in until they follow their
 * one-time link.
 */
export interface AdminCoachRow {
  id: string;
  name: string;
  email: string;
  setupStatus: InviteStatus;
  createdAt: string;
  /**
   * When an admin suspended the account, or null while it is live. A
   * deactivated coach cannot sign in and every session they had ends at once;
   * their trainees, programmes and history are untouched.
   */
  deactivatedAt: string | null;
  /** Trainees currently on their roster. */
  traineeCount: number;
  /** Trainees they archived — kept, but off the roster. */
  archivedTraineeCount: number;
}

/** One coach, opened. */
export interface AdminCoachDetail extends AdminCoachRow {
  /** 1 = Monday … 7 = Sunday. Their own setting, shown read-only here. */
  weekStartDay: WeekStartDay;
  /** Workout programmes across their whole roster. */
  programCount: number;
  /** How many of those the trainee can actually see. */
  publishedProgramCount: number;
  templateCount: number;
  libraryItemCount: number;
  checkInFormCount: number;
  /** Their roster, newest first. */
  trainees: AdminTraineeRow[];
  /** Admin actions taken against this coach, newest first. */
  recentActions: AdminAuditEntry[];
}

/**
 * A trainee as the console lists them — every trainee on the platform, each
 * carrying the coach they belong to.
 *
 * Deliberately thinner than the coach's own `ClientSummary`: an operator is
 * triaging accounts, not coaching anyone, so there is no weight, no goal and
 * no programme here.
 */
export interface AdminTraineeRow {
  id: string;
  name: string;
  email: string;
  coachId: string;
  coachName: string;
  setupStatus: InviteStatus;
  createdAt: string;
  archivedAt: string | null;
  /** ISO date of their most recent daily log, or null if they never logged. */
  lastLogDate: string | null;
  /** Days logged in the last 7 calendar days, 0–7. */
  daysLoggedThisWeek: number;
}

/**
 * `POST /admin/coaches` and `POST /admin/coaches/:id/password-reset`.
 *
 * The admin never learns, sets or is shown a password: both endpoints answer
 * with a one-time link the coach follows to choose their own. This response
 * is the only place the raw token ever exists outside the coach's browser.
 */
export interface CoachSetupLinkResponse {
  coachId: string;
  setupUrl: string;
  /** When the link stops working, ISO-8601. */
  expiresAt: string;
}

/** `GET /auth/coach-setup/:token` — what the setup page shows before the form. */
export interface CoachSetupLookupResponse {
  coachName: string;
  /** True when this link is resetting a password rather than setting the first. */
  isReset: boolean;
}

/**
 * What an admin did, as a closed set. Strings rather than free text because
 * the console filters on them and because an audit trail whose vocabulary
 * drifts is an audit trail nobody can query.
 */
export type AdminAction =
  | 'COACH_REGISTERED'
  | 'COACH_DEACTIVATED'
  | 'COACH_REACTIVATED'
  | 'COACH_PASSWORD_RESET_ISSUED'
  | 'TRAINEE_REASSIGNED';

export const ADMIN_ACTIONS: readonly AdminAction[] = [
  'COACH_REGISTERED',
  'COACH_DEACTIVATED',
  'COACH_REACTIVATED',
  'COACH_PASSWORD_RESET_ISSUED',
  'TRAINEE_REASSIGNED',
];

/** What kind of account an audit entry was about. */
export type AdminTargetType = 'coach' | 'trainee';

/**
 * One line of the audit trail.
 *
 * `adminName` and `adminEmail` are snapshots taken when the action happened,
 * not a join: an admin account removed later must not quietly erase who did
 * what. `detail` holds the few extra facts a line needs to be readable on its
 * own — which coach a trainee moved from and to, for instance.
 */
export interface AdminAuditEntry {
  id: string;
  /** ISO-8601 timestamp. */
  at: string;
  adminName: string;
  adminEmail: string;
  action: AdminAction;
  targetType: AdminTargetType;
  targetId: string;
  /** The name the target had at the time, so a rename does not rewrite history. */
  targetLabel: string;
  detail: AdminAuditDetail;
}

/** The extra facts an entry carries. Every field is optional by design. */
export interface AdminAuditDetail {
  fromCoachId?: string;
  fromCoachName?: string;
  toCoachId?: string;
  toCoachName?: string;
}

/** The audit log never returns more than this in one page. */
export const ADMIN_AUDIT_PAGE_SIZE = 50;

/** One week of new accounts, for the signups strip on the dashboard. */
export interface AdminSignupPoint {
  /** First day of the week, `YYYY-MM-DD`. */
  weekStart: string;
  coaches: number;
  trainees: number;
}

/** How many weeks of signups the dashboard plots. */
export const ADMIN_SIGNUP_WEEKS = 8;

/**
 * `GET /admin/overview` — the numbers an operator opens the console for.
 *
 * Counts are platform-wide and include every coach. "This week" means the
 * platform week (`WEEK_START_DAY`) in `APP_TIMEZONE`, resolved on the server,
 * so two admins in two timezones read the same figures.
 */
export interface AdminOverview {
  /** The server's calendar day the figures were computed for, `YYYY-MM-DD`. */
  asOf: string;
  coaches: {
    total: number;
    active: number;
    deactivated: number;
    /** Registered, link issued, password never set. */
    pendingSetup: number;
  };
  trainees: {
    total: number;
    active: number;
    archived: number;
    pendingInvite: number;
  };
  activity: {
    /** Active trainees with a daily log dated today. */
    loggedToday: number;
    /** Active trainees with at least one log in the last 7 days. */
    loggedThisWeek: number;
    /** Active trainees with no log for three days or more. */
    quiet: number;
    activePrograms: number;
    publishedPrograms: number;
  };
  checkIns: {
    /** Active assignments across the platform — what is expected each week. */
    assigned: number;
    /**
     * Submissions filed in the last 7 days.
     *
     * Counted by when they arrived rather than by which period they are filed
     * under, because `periodStart` is resolved against each coach's own
     * `weekStartDay` — two coaches on different week starts have different
     * current periods, and a platform-wide figure cannot be filed under both.
     */
    submittedThisWeek: number;
    /** `submittedThisWeek / assigned`, 0–1. Null when nothing is assigned. */
    rate: number | null;
  };
  /** Oldest week first, ending with the current one. */
  signups: AdminSignupPoint[];
}
