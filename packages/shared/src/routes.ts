/**
 * Every route is served under `/{API_PREFIX}/v1` (default: `/api/v1`).
 * Keep this file as the single source of truth shared by the API and the web app.
 */
export const API_VERSION = '1';

export const ApiRoutes = {
  auth: {
    login: '/auth/login',
    me: '/auth/me',
    password: '/auth/password',
  },
  clients: {
    list: '/clients',
    create: '/clients',
    byId: (id: string) => `/clients/${id}`,
    password: (id: string) => `/clients/${id}/password`,
    archive: (id: string) => `/clients/${id}/archive`,
    programs: (id: string) => `/clients/${id}/programs`,
    invite: (id: string) => `/clients/${id}/invite`,
    nutritionPlan: (id: string) => `/clients/${id}/nutrition-plan`,
    dailyLogs: (id: string) => `/clients/${id}/daily-logs`,
    weeklySummary: (id: string) => `/clients/${id}/weekly-summary`,
  },
  invites: {
    lookup: (token: string) => `/auth/invite/${encodeURIComponent(token)}`,
    accept: '/auth/accept-invite',
  },
  /**
   * A coach setting their own password, from a one-time link an admin hands
   * over. Public by construction, like the trainee invite above — and for the
   * same reason: nobody but the coach should ever know the value.
   */
  coachSetup: {
    lookup: (token: string) => `/auth/coach-setup/${encodeURIComponent(token)}`,
    accept: '/auth/coach-setup',
  },
  /**
   * Platform operation. Every one of these is `@Roles(Role.Admin)` — a coach's
   * or a trainee's token reaches none of them.
   */
  admin: {
    overview: '/admin/overview',
    coaches: '/admin/coaches',
    coachById: (id: string) => `/admin/coaches/${id}`,
    coachPasswordReset: (id: string) => `/admin/coaches/${id}/password-reset`,
    coachDeactivate: (id: string) => `/admin/coaches/${id}/deactivate`,
    trainees: '/admin/trainees',
    traineeCoach: (id: string) => `/admin/trainees/${id}/coach`,
    auditLog: '/admin/audit-log',
  },
  programs: {
    active: '/programs/active',
    /** The client ends (POST) or reopens (DELETE) today's session. */
    finishToday: '/programs/active/finish',
    byId: (id: string) => `/programs/${id}`,
    status: (id: string) => `/programs/${id}/status`,
    saveAsTemplate: (id: string) => `/programs/${id}/save-as-template`,
    days: (id: string) => `/programs/${id}/days`,
  },
  templates: {
    list: '/templates',
    create: '/templates',
    byId: (id: string) => `/templates/${id}`,
  },
  exerciseLibrary: {
    list: '/exercise-library',
    create: '/exercise-library',
    byId: (id: string) => `/exercise-library/${id}`,
  },
  trainerSettings: {
    get: '/trainer/settings',
    update: '/trainer/settings',
  },
  checkIns: {
    pending: '/checkins/pending',
    byForm: (formId: string) => `/checkins/${formId}`,
    submit: (formId: string) => `/checkins/${formId}/submit`,
  },
  checkInAssignments: {
    forClient: (clientId: string) => `/clients/${clientId}/checkin-assignments`,
    one: (clientId: string, formId: string) =>
      `/clients/${clientId}/checkin-assignments/${formId}`,
    /** Everything the trainee's assigned check-ins have produced so far. */
    history: (clientId: string) => `/clients/${clientId}/checkin-history`,
  },
  checkInForms: {
    list: '/checkin-forms',
    create: '/checkin-forms',
    byId: (id: string) => `/checkin-forms/${id}`,
    questions: (id: string) => `/checkin-forms/${id}/questions`,
    questionById: (formId: string, questionId: string) =>
      `/checkin-forms/${formId}/questions/${questionId}`,
    /** Copy a form, optionally onto one trainee, so it can be tuned for them. */
    duplicate: (id: string) => `/checkin-forms/${id}/duplicate`,
  },
  /** Which built-in daily questions one trainee is asked. */
  clientDailyFields: (clientId: string) => `/clients/${clientId}/daily-fields`,
  days: {
    byId: (id: string) => `/days/${id}`,
    exercises: (id: string) => `/days/${id}/exercises`,
  },
  exercises: {
    byId: (id: string) => `/exercises/${id}`,
    logs: (id: string) => `/exercises/${id}/logs`,
    log: (logId: string) => `/exercises/logs/${logId}`,
    /** Replace today's sets for one exercise, in one request. */
    sets: (id: string) => `/exercises/${id}/sets`,
  },
  nutrition: {
    active: '/nutrition-plan/active',
  },
  dailyLogs: {
    upsert: '/daily-logs',
    mine: '/daily-logs/me',
  },
  me: {
    profile: '/me',
  },
  /** The landing page's only door: a coach asking for an account. Public. */
  accessRequests: {
    create: '/access-requests',
  },
  health: '/health',
} as const;
