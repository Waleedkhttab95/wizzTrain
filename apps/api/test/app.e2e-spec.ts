import type { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import {
  CHECKIN_MAX_QUESTIONS,
  EXERCISE_LIBRARY_SEARCH_LIMIT,
  createWeekMath,
} from '@wizzapp/shared';
import { calendarDateIn, toIsoDate } from '../src/common/utils/date.util';
import type { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, uniqueEmail } from './setup';

const API = '/api/v1';
const TRAINER_PASSWORD = 'TrainerPass123';
const CLIENT_PASSWORD = 'ClientPass123';

/** Today in UTC as YYYY-MM-DD — the same convention DailyLog stores. */
const TODAY = new Date().toISOString().slice(0, 10);

/**
 * Walks the three end-to-end flows in spec §7.3 and the role matrix in §F1,
 * against a real PostgreSQL. Every record it creates is namespaced to this run
 * and removed afterwards.
 */
describe('Personal Training Platform (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let http: ReturnType<typeof request>;

  let trainerId: string;
  let trainerToken: string;
  let clientId: string;
  let clientToken: string;
  let clientEmail: string;
  let programId: string;
  let exerciseIds: string[] = [];
  let dayIds: string[] = [];
  let exerciseLogId: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    http = request(app.getHttpServer());

    const trainer = await prisma.trainer.create({
      data: {
        name: 'مدرب الاختبار',
        email: uniqueEmail('trainer'),
        passwordHash: await bcrypt.hash(TRAINER_PASSWORD, 10),
      },
    });
    trainerId = trainer.id;

    const login = await http
      .post(`${API}/auth/login`)
      .send({ email: trainer.email, password: TRAINER_PASSWORD })
      .expect(200);
    trainerToken = login.body.accessToken;
  }, 30_000);

  afterAll(async () => {
    // Cascades clear every program, plan and log belonging to this trainer.
    if (trainerId) {
      await prisma.trainer.delete({ where: { id: trainerId } }).catch(() => undefined);
    }
    await app?.close();
  });

  const asTrainer = () => ({ Authorization: `Bearer ${trainerToken}` });
  const asClient = () => ({ Authorization: `Bearer ${clientToken}` });

  describe('F1 — authentication', () => {
    it('rejects an unauthenticated request', () => http.get(`${API}/clients`).expect(401));

    it('rejects a malformed token', () =>
      http.get(`${API}/clients`).set('Authorization', 'Bearer nonsense').expect(401));

    it('returns the same message for a wrong password as for an unknown email', async () => {
      const wrongPassword = await http
        .post(`${API}/auth/login`)
        .send({ email: 'nobody@e2e.local', password: 'wrong-password' })
        .expect(401);

      expect(wrongPassword.body.message).toBe('البريد الإلكتروني أو كلمة المرور غير صحيحة');
    });

    it('reports the caller identity on /auth/me', async () => {
      const { body } = await http.get(`${API}/auth/me`).set(asTrainer()).expect(200);

      expect(body).toMatchObject({ id: trainerId, role: 'trainer' });
    });
  });

  describe('F2 — the trainer creates a client', () => {
    it('creates a client with the full profile', async () => {
      clientEmail = uniqueEmail('client');

      const { body } = await http
        .post(`${API}/clients`)
        .set(asTrainer())
        .send({
          name: 'سارة',
          email: clientEmail,
          password: CLIENT_PASSWORD,
          heightCm: 165,
          age: 29,
          startDate: '2026-08-01',
          phone: '+201001234567',
          goalWeightKg: 62,
          goalNote: 'خسارة دهون',
        })
        .expect(201);

      clientId = body.id;
      expect(body).toMatchObject({ name: 'سارة', heightCm: 165, age: 29, goalWeightKg: 62 });
    });

    it('never returns the password hash', async () => {
      const { text } = await http.get(`${API}/clients/${clientId}`).set(asTrainer()).expect(200);

      expect(text).not.toContain('passwordHash');
      expect(text).not.toContain(CLIENT_PASSWORD);
    });

    it('rejects a duplicate email with 409', () =>
      http
        .post(`${API}/clients`)
        .set(asTrainer())
        .send({ name: 'مكرر', email: clientEmail, password: CLIENT_PASSWORD })
        .expect(409));

    it('strips unknown fields rather than trusting them', () =>
      // A client must not be able to reassign themselves to another trainer.
      http
        .post(`${API}/clients`)
        .set(asTrainer())
        .send({
          name: 'حقن',
          email: uniqueEmail('inject'),
          password: CLIENT_PASSWORD,
          trainerId: 'some-other-trainer',
        })
        .expect(400));

    it('validates field ranges', () =>
      http
        .post(`${API}/clients`)
        .set(asTrainer())
        .send({ name: 'س', email: 'not-an-email', password: 'short' })
        .expect(400));
  });

  describe('F3 — the trainer builds a program', () => {
    it('creates a program for the client', async () => {
      const { body } = await http
        .post(`${API}/clients/${clientId}/programs`)
        .set(asTrainer())
        .send({ title: 'برنامج المرحلة الأولى', startDate: '2026-08-24' })
        .expect(201);

      programId = body.id;
      // v0.5 F10: a new programme is a draft. It is the trainer's workbench
      // until they publish it.
      expect(body).toMatchObject({
        title: 'برنامج المرحلة الأولى',
        status: 'DRAFT',
        isActive: true,
        days: [],
      });
    });

    it('adds days and exercises, defaulting their order', async () => {
      exerciseIds = [];
      dayIds = [];

      for (const label of ['الصدر', 'الظهر', 'الأرجل']) {
        const day = await http
          .post(`${API}/programs/${programId}/days`)
          .set(asTrainer())
          .send({ dayLabel: label })
          .expect(201);

        dayIds.push(day.body.id);

        for (const name of ['تمرين أول', 'تمرين ثانٍ']) {
          const exercise = await http
            .post(`${API}/days/${day.body.id}/exercises`)
            .set(asTrainer())
            .send({ name, sets: 4, reps: '8-10', restInterval: '90 ثانية' })
            .expect(201);

          exerciseIds.push(exercise.body.id);
        }
      }

      const { body } = await http.get(`${API}/programs/${programId}`).set(asTrainer()).expect(200);

      expect(body.days).toHaveLength(3);
      expect(body.days.map((day: { orderIndex: number }) => day.orderIndex)).toEqual([0, 1, 2]);
      expect(body.days[0].exercises.map((e: { orderIndex: number }) => e.orderIndex)).toEqual([
        0, 1,
      ]);
    });

    it('accepts a free-form rep target such as AMRAP', async () => {
      const { body: day } = await http
        .post(`${API}/programs/${programId}/days`)
        .set(asTrainer())
        .send({ dayLabel: 'إضافي' })
        .expect(201);

      const { body } = await http
        .post(`${API}/days/${day.body?.id ?? day.id}/exercises`)
        .set(asTrainer())
        .send({ name: 'سحب', sets: 3, reps: 'AMRAP' })
        .expect(201);

      expect(body.reps).toBe('AMRAP');

      await http.delete(`${API}/days/${day.id}`).set(asTrainer()).expect(204);
    });

    it('edits and deletes an exercise', async () => {
      const { body: day } = await http
        .post(`${API}/programs/${programId}/days`)
        .set(asTrainer())
        .send({ dayLabel: 'مؤقت' })
        .expect(201);

      const { body: exercise } = await http
        .post(`${API}/days/${day.id}/exercises`)
        .set(asTrainer())
        .send({ name: 'قديم', sets: 3, reps: '10' })
        .expect(201);

      const { body: updated } = await http
        .patch(`${API}/exercises/${exercise.id}`)
        .set(asTrainer())
        .send({ name: 'جديد', sets: 5 })
        .expect(200);

      expect(updated).toMatchObject({ name: 'جديد', sets: 5, reps: '10' });

      await http.delete(`${API}/exercises/${exercise.id}`).set(asTrainer()).expect(204);
      await http.delete(`${API}/days/${day.id}`).set(asTrainer()).expect(204);
    });

    /**
     * v0.5 F10 changed this. In v0, creating a programme retired the previous
     * one immediately — which blanked the client's app for as long as the
     * trainer took to build the replacement. Now the handover happens at
     * publish, so the client keeps following the live plan until the new one
     * is ready.
     */
    it('leaves the previous programme alone until the replacement is published', async () => {
      const { body: replacement } = await http
        .post(`${API}/clients/${clientId}/programs`)
        .set(asTrainer())
        .send({ title: 'برنامج بديل', startDate: '2026-09-01' })
        .expect(201);

      const { body: list } = await http
        .get(`${API}/clients/${clientId}/programs`)
        .set(asTrainer())
        .expect(200);

      // Both are still flagged active; what separates them is status.
      expect(list.filter((p: { isActive: boolean }) => p.isActive)).toHaveLength(2);
      expect(replacement.status).toBe('DRAFT');

      await http.delete(`${API}/programs/${replacement.id}`).set(asTrainer()).expect(204);
    });
  });

  describe('F10 (v0.5) — draft and publish', () => {
    beforeAll(async () => {
      const { body } = await http
        .post(`${API}/auth/login`)
        .send({ email: clientEmail, password: CLIENT_PASSWORD })
        .expect(200);
      clientToken = body.accessToken;
    });

    it('hides a draft programme from the client', async () => {
      await http.get(`${API}/programs/active`).set(asClient()).expect(404);
    });

    it('refuses to publish a programme with no exercises', async () => {
      const { body: empty } = await http
        .post(`${API}/clients/${clientId}/programs`)
        .set(asTrainer())
        .send({ title: 'فارغ', startDate: '2026-08-24' })
        .expect(201);

      await http
        .patch(`${API}/programs/${empty.id}/status`)
        .set(asTrainer())
        .send({ status: 'PUBLISHED' })
        .expect(400);

      await http.delete(`${API}/programs/${empty.id}`).set(asTrainer()).expect(204);
    });

    it('publishes the built programme and shows it to the client', async () => {
      const { body } = await http
        .patch(`${API}/programs/${programId}/status`)
        .set(asTrainer())
        .send({ status: 'PUBLISHED' })
        .expect(200);

      expect(body).toMatchObject({ status: 'PUBLISHED', isActive: true });

      const active = await http.get(`${API}/programs/active`).set(asClient()).expect(200);
      expect(active.body.id).toBe(programId);
    });

    it('hides it again when unpublished, and restores it on republish', async () => {
      await http
        .patch(`${API}/programs/${programId}/status`)
        .set(asTrainer())
        .send({ status: 'DRAFT' })
        .expect(200);

      await http.get(`${API}/programs/active`).set(asClient()).expect(404);

      await http
        .patch(`${API}/programs/${programId}/status`)
        .set(asTrainer())
        .send({ status: 'PUBLISHED' })
        .expect(200);

      await http.get(`${API}/programs/active`).set(asClient()).expect(200);
    });

    it('saves the programme as a template without copying its logs', async () => {
      const { body } = await http
        .post(`${API}/programs/${programId}/save-as-template`)
        .set(asTrainer())
        .send({ title: 'قالب من برنامج' })
        .expect(201);

      expect(body.title).toBe('قالب من برنامج');
      expect(body.days.length).toBeGreaterThan(0);
      expect(JSON.stringify(body)).not.toContain('actualReps');

      await http.delete(`${API}/templates/${body.id}`).set(asTrainer()).expect(204);
    });

    it('rejects a status that is not DRAFT or PUBLISHED', async () => {
      await http
        .patch(`${API}/programs/${programId}/status`)
        .set(asTrainer())
        .send({ status: 'LIVE' })
        .expect(400);
    });
  });

  describe('F4 — the trainer sets nutrition targets', () => {
    it('creates a plan with meals', async () => {
      const { body } = await http
        .post(`${API}/clients/${clientId}/nutrition-plan`)
        .set(asTrainer())
        .send({
          dailyCalories: 2000,
          proteinG: 150,
          carbsG: 200,
          fatG: 60,
          fiberMinG: 30,
          waterMinL: 3,
          stepsMin: 8000,
          meals: [
            { name: 'الإفطار', description: 'شوفان وبيض' },
            { name: 'الغداء', description: 'أرز ودجاج' },
          ],
        })
        .expect(201);

      expect(body).toMatchObject({ dailyCalories: 2000, fiberMinG: 30, stepsMin: 8000 });
      expect(body.meals).toHaveLength(2);
    });

    it('rejects an unsafe calorie target', () =>
      http
        .post(`${API}/clients/${clientId}/nutrition-plan`)
        .set(asTrainer())
        .send({ dailyCalories: 100, proteinG: 10, carbsG: 10, fatG: 5 })
        .expect(400));
  });

  describe('F5/F6 — the client views and logs', () => {
    beforeAll(async () => {
      const { body } = await http
        .post(`${API}/auth/login`)
        .send({ email: clientEmail, password: CLIENT_PASSWORD })
        .expect(200);

      clientToken = body.accessToken;
      expect(body.role).toBe('client');
    });

    it('shows the client their active program', async () => {
      const { body } = await http.get(`${API}/programs/active`).set(asClient()).expect(200);

      expect(body.id).toBe(programId);
      expect(body.days).toHaveLength(3);
    });

    it('shows the client every nutrition target, including fibre, water and steps', async () => {
      const { body } = await http.get(`${API}/nutrition-plan/active`).set(asClient()).expect(200);

      expect(body).toMatchObject({
        dailyCalories: 2000,
        proteinG: 150,
        carbsG: 200,
        fatG: 60,
        fiberMinG: 30,
        waterMinL: 3,
        stepsMin: 8000,
      });
      expect(body.meals).toHaveLength(2);
    });

    /**
     * A log row is one SET. The free-form "10/9/9" this used to send could not
     * answer whether the third set dropped off, which is most of what a
     * trainer reads a log for.
     */
    it('records three sets the trainer can see as three sets', async () => {
      const saved = await http
        .put(`${API}/exercises/${exerciseIds[0]}/sets`)
        .set(asClient())
        .send({
          sets: [
            { setNumber: 1, weightKg: 40, reps: 10 },
            { setNumber: 2, weightKg: 40, reps: 9 },
            { setNumber: 3, weightKg: 40, reps: 9 },
          ],
        })
        .expect(200);

      expect(saved.body).toHaveLength(3);

      const { body } = await http.get(`${API}/programs/${programId}`).set(asTrainer()).expect(200);
      const logs = body.days.flatMap((d: { exercises: { logs: unknown[] }[] }) =>
        d.exercises.flatMap((e) => e.logs),
      );

      expect(logs).toHaveLength(3);
      // In planned order, and the tail-off is visible rather than buried.
      expect(
        logs.map((log: { setNumber: number; actualReps: number }) => [
          log.setNumber,
          log.actualReps,
        ]),
      ).toEqual([
        [1, 10],
        [2, 9],
        [3, 9],
      ]);
      exerciseLogId = logs[0].id;
    });

    it('replaces the day rather than piling a second session on top', async () => {
      await http
        .put(`${API}/exercises/${exerciseIds[0]}/sets`)
        .set(asClient())
        .send({ sets: [{ setNumber: 1, weightKg: 45, reps: 8 }] })
        .expect(200);

      const { body } = await http.get(`${API}/programs/${programId}`).set(asTrainer()).expect(200);
      const logs = body.days.flatMap((d: { exercises: { logs: { setNumber: number }[] }[] }) =>
        d.exercises.flatMap((e) => e.logs),
      );

      expect(logs).toHaveLength(1);
      expect(logs[0]).toMatchObject({ setNumber: 1, actualWeightKg: 45, actualReps: 8 });
    });

    it('drops an empty set rather than storing two nulls', async () => {
      const { body } = await http
        .put(`${API}/exercises/${exerciseIds[0]}/sets`)
        .set(asClient())
        .send({
          sets: [
            { setNumber: 1, weightKg: 40, reps: 10 },
            // The client did not do this one.
            { setNumber: 2, weightKg: null, reps: null },
            { setNumber: 3, weightKg: 40, reps: 8 },
          ],
        })
        .expect(200);

      // Set 3 keeps its number: the sets a client did are not renumbered to
      // close the gap, because "skipped the second" is the fact being kept.
      expect(body.map((log: { setNumber: number }) => log.setNumber)).toEqual([1, 3]);
    });

    it('records reps without a weight, for bodyweight work', async () => {
      const { body } = await http
        .put(`${API}/exercises/${exerciseIds[1]}/sets`)
        .set(asClient())
        .send({ sets: [{ setNumber: 1, weightKg: null, reps: 15 }] })
        .expect(200);

      expect(body[0]).toMatchObject({ actualWeightKg: null, actualReps: 15 });
    });

    it('clears the day when sent nothing', async () => {
      await http
        .put(`${API}/exercises/${exerciseIds[1]}/sets`)
        .set(asClient())
        .send({ sets: [] })
        .expect(200);

      const { body } = await http.get(`${API}/programs/active`).set(asClient()).expect(200);
      const cleared = body.days
        .flatMap((d: { exercises: { id: string; logs: unknown[] }[] }) => d.exercises)
        .find((e: { id: string }) => e.id === exerciseIds[1]);

      expect(cleared.logs).toHaveLength(0);
    });

    it('refuses a fractional rep', async () => {
      await http
        .put(`${API}/exercises/${exerciseIds[0]}/sets`)
        .set(asClient())
        .send({ sets: [{ setNumber: 1, weightKg: 40, reps: 9.5 }] })
        .expect(400);
    });

    it('refuses the same set number twice', async () => {
      await http
        .put(`${API}/exercises/${exerciseIds[0]}/sets`)
        .set(asClient())
        .send({
          sets: [
            { setNumber: 1, weightKg: 40, reps: 10 },
            { setNumber: 1, weightKg: 40, reps: 9 },
          ],
        })
        .expect(400);
    });

    it('refuses more sets than anyone does', async () => {
      await http
        .put(`${API}/exercises/${exerciseIds[0]}/sets`)
        .set(asClient())
        .send({
          sets: Array.from({ length: 21 }, (_, i) => ({ setNumber: i + 1, weightKg: 40, reps: 8 })),
        })
        .expect(400);
    });

    it("refuses to touch another client's exercise", async () => {
      await http
        .put(`${API}/exercises/${exerciseIds[0]}/sets`)
        .set(asTrainer())
        .send({ sets: [{ setNumber: 1, weightKg: 40, reps: 10 }] })
        .expect(403);
    });

    it('restores the three sets the later cases expect', async () => {
      const { body } = await http
        .put(`${API}/exercises/${exerciseIds[0]}/sets`)
        .set(asClient())
        .send({
          sets: [
            { setNumber: 1, weightKg: 40, reps: 10 },
            { setNumber: 2, weightKg: 40, reps: 9 },
            { setNumber: 3, weightKg: 40, reps: 9 },
          ],
        })
        .expect(200);

      exerciseLogId = body[0].id;
    });

    /**
     * Ending a session is a different fact from logging an exercise, and the
     * whole point of it is the case where the two disagree: a client who
     * logged one exercise out of several and then stopped. Before this, the
     * trainer's week could not tell that from a session still under way.
     */
    describe('ending the session', () => {
      it('reports no finished session before the client ends one', async () => {
        const { body } = await http.get(`${API}/programs/active`).set(asClient()).expect(200);
        expect(body.finishedToday).toBeNull();
      });

      it('ends the day the client names, counting what they actually logged', async () => {
        const { body } = await http
          .post(`${API}/programs/active/finish`)
          .set(asClient())
          .send({ dayId: dayIds[0] })
          .expect(201);

        // One exercise logged by the case above, out of the day's three.
        expect(body).toMatchObject({ dayId: dayIds[0], logged: 1, planned: 2 });
        expect(Date.parse(body.finishedAt)).not.toBeNaN();
      });

      it('reads the finished session back on the program', async () => {
        const { body } = await http.get(`${API}/programs/active`).set(asClient()).expect(200);
        expect(body.finishedToday).toMatchObject({ dayId: dayIds[0], logged: 1, planned: 2 });
      });

      it('shows the trainer a day that was started and one that was finished', async () => {
        const { body } = await http
          .get(`${API}/clients/${clientId}/weekly-summary`)
          .set(asTrainer())
          .expect(200);

        const finished = body.adherence.days.find((day: { id: string }) => day.id === dayIds[0]);
        expect(finished).toMatchObject({ logged: true, finished: true });

        // Every other day is neither, which is what makes the pair readable.
        const others = body.adherence.days.filter((day: { id: string }) => day.id !== dayIds[0]);
        expect(others.every((day: { finished: boolean }) => !day.finished)).toBe(true);
      });

      it('is idempotent — pressing it twice just moves the timestamp', async () => {
        const first = await http
          .post(`${API}/programs/active/finish`)
          .set(asClient())
          .send({ dayId: dayIds[0] })
          .expect(201);
        const second = await http
          .post(`${API}/programs/active/finish`)
          .set(asClient())
          .send({ dayId: dayIds[0] })
          .expect(201);

        expect(Date.parse(second.body.finishedAt)).toBeGreaterThanOrEqual(
          Date.parse(first.body.finishedAt),
        );

        // And it is still one session, not three.
        const { body } = await http.get(`${API}/programs/active`).set(asClient()).expect(200);
        expect(body.finishedToday.dayId).toBe(dayIds[0]);
      });

      it('reopens a session pressed too early', async () => {
        await http.delete(`${API}/programs/active/finish`).set(asClient()).expect(204);

        const { body } = await http.get(`${API}/programs/active`).set(asClient()).expect(200);
        expect(body.finishedToday).toBeNull();
      });

      it('reopening twice is not an error', async () => {
        await http.delete(`${API}/programs/active/finish`).set(asClient()).expect(204);
      });

      it("refuses a day from somebody else's program", async () => {
        await http
          .post(`${API}/programs/active/finish`)
          .set(asClient())
          .send({ dayId: '00000000-0000-4000-8000-000000000000' })
          .expect(404);
      });

      it('refuses a day id that is not a uuid', async () => {
        await http
          .post(`${API}/programs/active/finish`)
          .set(asClient())
          .send({ dayId: 'the-leg-day' })
          .expect(400);
      });

      it("is the client's own action — a trainer cannot end it for them", async () => {
        await http
          .post(`${API}/programs/active/finish`)
          .set(asTrainer())
          .send({ dayId: dayIds[0] })
          .expect(403);
      });
    });

    it('corrects a logged entry in place, leaving absent fields alone', async () => {
      const { body } = await http
        .patch(`${API}/exercises/logs/${exerciseLogId}`)
        .set(asClient())
        .send({ actualWeightKg: 42.5 })
        .expect(200);
      expect(body).toMatchObject({ id: exerciseLogId, actualWeightKg: 42.5, actualReps: 10 });

      const cleared = await http
        .patch(`${API}/exercises/logs/${exerciseLogId}`)
        .set(asClient())
        .send({ actualWeightKg: null })
        .expect(200);
      expect(cleared.body).toMatchObject({ actualWeightKg: null, actualReps: 10 });
    });

    it('refuses a nonsense weight and will not re-date an entry', async () => {
      const patch = (body: object) =>
        http.patch(`${API}/exercises/logs/${exerciseLogId}`).set(asClient()).send(body);
      await patch({ actualWeightKg: 'abc' }).expect(400);
      await patch({ actualWeightKg: -5 }).expect(400);
      await patch({ completedAt: '2020-01-01' }).expect(400);
    });

    it("leaves the client's record to the client", () =>
      http
        .patch(`${API}/exercises/logs/${exerciseLogId}`)
        .set(asTrainer())
        .send({ actualReps: '1' })
        .expect(403));
  });

  describe('F3 (v0.5) — deleting something the client has logged', () => {
    it('refuses to delete an exercise that has logs', async () => {
      const { body } = await http
        .delete(`${API}/exercises/${exerciseIds[0]}`)
        .set(asTrainer())
        .expect(409);

      expect(body.message).toContain('سجّله المتدرب');
    });

    it('refuses to delete the day that exercise belongs to', async () => {
      const { body: program } = await http
        .get(`${API}/programs/${programId}`)
        .set(asTrainer())
        .expect(200);

      const day = program.days.find((d: { exercises: { id: string }[] }) =>
        d.exercises.some((e) => e.id === exerciseIds[0]),
      );

      await http.delete(`${API}/days/${day.id}`).set(asTrainer()).expect(409);
    });

    it('still deletes an exercise nobody has logged', async () => {
      // A throwaway rather than one of the programme's own: later tests count
      // what is planned, and deleting a real exercise would move that number.
      const { body: day } = await http
        .post(`${API}/programs/${programId}/days`)
        .set(asTrainer())
        .send({ dayLabel: 'مؤقت' })
        .expect(201);

      const { body: exercise } = await http
        .post(`${API}/days/${day.id}/exercises`)
        .set(asTrainer())
        .send({ name: 'تمرين مؤقت', sets: 3, reps: '10' })
        .expect(201);

      await http.delete(`${API}/exercises/${exercise.id}`).set(asTrainer()).expect(204);
      await http.delete(`${API}/days/${day.id}`).set(asTrainer()).expect(204);
    });
  });

  describe('F7 — the daily log is one record per day', () => {
    it('creates the day', async () => {
      const { body } = await http
        .post(`${API}/daily-logs`)
        .set(asClient())
        .send({
          logDate: TODAY,
          weightKg: 68.4,
          caloriesActual: 1850,
          proteinGActual: 140,
          carbsGActual: 180,
          fatGActual: 55,
          fiberGActual: 25,
          waterLActual: 2.5,
          sleepHours: 7.5,
          stepsActual: 9000,
          notes: 'يوم جيد',
        })
        .expect(201);

      expect(body.logDate).toBe(TODAY);
    });

    it('updates rather than duplicating when the same date is submitted again', async () => {
      await http
        .post(`${API}/daily-logs`)
        .set(asClient())
        .send({ logDate: TODAY, weightKg: 68.1, caloriesActual: 1900 })
        .expect(201);

      const { body } = await http
        .get(`${API}/clients/${clientId}/daily-logs`)
        .query({ from: TODAY, to: TODAY })
        .set(asTrainer())
        .expect(200);

      expect(body).toHaveLength(1);
      expect(body[0].weightKg).toBe(68.1);
      // Fields omitted on resubmission are cleared, not silently retained.
      expect(body[0].sleepHours).toBeNull();
    });

    it('rejects a future date', () =>
      http
        .post(`${API}/daily-logs`)
        .set(asClient())
        .send({ logDate: '2099-01-01', weightKg: 70 })
        .expect(400));

    it('rejects a malformed date', () =>
      http.post(`${API}/daily-logs`).set(asClient()).send({ logDate: '24-08-2026' }).expect(400));
  });

  describe('F8 — the weekly summary', () => {
    it('aggregates the current week when no week is given', async () => {
      const { body } = await http
        .get(`${API}/clients/${clientId}/weekly-summary`)
        .set(asTrainer())
        .expect(200);

      expect(body.week).toMatch(/^\d{4}-W\d{2}$/);
      expect(body.daysLogged).toBe(1);
      expect(body.nutrition.calories.actual).toBe(1900);
      expect(body.nutrition.calories.target).toBe(14_000);
      expect(body.nutrition.calories.remaining).toBe(12_100);
      expect(body.adherence).toMatchObject({ planned: 6, logged: 1 });
      expect(body.weightTrend).toHaveLength(1);
      expect(body.previousWeek).toBeDefined();
    });

    it('accepts an explicit ISO week', async () => {
      const { body } = await http
        .get(`${API}/clients/${clientId}/weekly-summary`)
        .query({ week: '2026-W35' })
        .set(asTrainer())
        .expect(200);

      expect(body.week).toBe('2026-W35');
      expect(body.weekStart).toBe('2026-08-24');
      expect(body.weekEnd).toBe('2026-08-30');
    });

    it('rejects a malformed week', () =>
      http
        .get(`${API}/clients/${clientId}/weekly-summary`)
        .query({ week: 'banana' })
        .set(asTrainer())
        .expect(400));
  });

  describe('F9 — password changes', () => {
    // Left as the trainer's password at the end of this block, so the order
    // of assertions below matters.
    const ROTATED = 'RotatedPass456';
    const CLIENT_REPLACEMENT = 'Replacement789';

    // 400, so the web client does not mistake it for an expired session.
    it('refuses a change when the current password is wrong', async () => {
      await http
        .post(`${API}/auth/password`)
        .set('Authorization', `Bearer ${trainerToken}`)
        .send({ currentPassword: 'not-the-password', newPassword: ROTATED })
        .expect(400);
    });

    it('refuses a new password identical to the current one', async () => {
      await http
        .post(`${API}/auth/password`)
        .set('Authorization', `Bearer ${trainerToken}`)
        .send({ currentPassword: TRAINER_PASSWORD, newPassword: TRAINER_PASSWORD })
        .expect(400);
    });

    it('refuses a new password under eight characters', async () => {
      await http
        .post(`${API}/auth/password`)
        .set('Authorization', `Bearer ${trainerToken}`)
        .send({ currentPassword: TRAINER_PASSWORD, newPassword: 'short' })
        .expect(400);
    });

    it('rejects an unauthenticated caller', async () => {
      await http
        .post(`${API}/auth/password`)
        .send({ currentPassword: TRAINER_PASSWORD, newPassword: ROTATED })
        .expect(401);
    });

    it('changes the trainer password, and only the new one then works', async () => {
      const changed = await http
        .post(`${API}/auth/password`)
        .set('Authorization', `Bearer ${trainerToken}`)
        .send({ currentPassword: TRAINER_PASSWORD, newPassword: ROTATED })
        .expect(200);

      // The old session is over; the token that came back carries on.
      await http.get(`${API}/auth/me`).set('Authorization', `Bearer ${trainerToken}`).expect(401);
      await http
        .get(`${API}/auth/me`)
        .set('Authorization', `Bearer ${changed.body.accessToken}`)
        .expect(200);

      const trainer = await prisma.trainer.findUniqueOrThrow({ where: { id: trainerId } });

      await http
        .post(`${API}/auth/login`)
        .send({ email: trainer.email, password: TRAINER_PASSWORD })
        .expect(401);

      const { body } = await http
        .post(`${API}/auth/login`)
        .send({ email: trainer.email, password: ROTATED })
        .expect(200);

      // Later blocks keep using the trainer, so carry the fresh token forward.
      trainerToken = body.accessToken;
    });

    it('lets the trainer issue a client a replacement password', async () => {
      await http
        .post(`${API}/clients/${clientId}/password`)
        .set('Authorization', `Bearer ${trainerToken}`)
        .send({ password: CLIENT_REPLACEMENT })
        .expect(204);

      // Whoever was signed in under the old password is signed out.
      await http.get(`${API}/auth/me`).set('Authorization', `Bearer ${clientToken}`).expect(401);

      await http
        .post(`${API}/auth/login`)
        .send({ email: clientEmail, password: CLIENT_PASSWORD })
        .expect(401);

      const { body } = await http
        .post(`${API}/auth/login`)
        .send({ email: clientEmail, password: CLIENT_REPLACEMENT })
        .expect(200);

      clientToken = body.accessToken;
    });

    it("does not let a client reset anyone's password", async () => {
      await http
        .post(`${API}/clients/${clientId}/password`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ password: 'ClientChosen123' })
        .expect(403);
    });

    it('lets the client change their own password', async () => {
      await http
        .post(`${API}/auth/password`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ currentPassword: CLIENT_REPLACEMENT, newPassword: 'ClientChosen123' })
        .expect(200);

      await http
        .post(`${API}/auth/login`)
        .send({ email: clientEmail, password: 'ClientChosen123' })
        .expect(200);
    });
  });

  describe('F10 — archiving a client', () => {
    // This block archives and then restores, so later blocks still find the
    // client live on the roster.
    const CLIENT_PASSWORD_NOW = 'ClientChosen123';

    const roster = (archived?: boolean) =>
      http
        .get(`${API}/clients${archived ? '?archived=true' : ''}`)
        .set('Authorization', `Bearer ${trainerToken}`)
        .expect(200);

    it('starts with the client on the active roster and none archived', async () => {
      const active = await roster();
      expect(active.body.map((c: { id: string }) => c.id)).toContain(clientId);
      expect(active.body.find((c: { id: string }) => c.id === clientId).archivedAt).toBeNull();

      const archived = await roster(true);
      expect(archived.body.map((c: { id: string }) => c.id)).not.toContain(clientId);
    });

    it('moves them to the archived roster, keeping their records', async () => {
      await http
        .post(`${API}/clients/${clientId}/archive`)
        .set('Authorization', `Bearer ${trainerToken}`)
        .expect(204);

      const active = await roster();
      expect(active.body.map((c: { id: string }) => c.id)).not.toContain(clientId);

      const archived = await roster(true);
      const row = archived.body.find((c: { id: string }) => c.id === clientId);
      expect(row).toBeDefined();
      expect(row.archivedAt).not.toBeNull();

      // The profile — and everything hanging off it — is still reachable.
      const { body } = await http
        .get(`${API}/clients/${clientId}`)
        .set('Authorization', `Bearer ${trainerToken}`)
        .expect(200);
      expect(body.activeProgram).not.toBeNull();
    });

    it('stops an archived client signing in', async () => {
      await http
        .post(`${API}/auth/login`)
        .send({ email: clientEmail, password: CLIENT_PASSWORD_NOW })
        .expect(401);
    });

    it('invalidates a token the archived client already held', async () => {
      await http.get(`${API}/auth/me`).set('Authorization', `Bearer ${clientToken}`).expect(401);
    });

    it('does not let a client archive anyone', async () => {
      await http
        .post(`${API}/clients/${clientId}/archive`)
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(401);
    });

    it('restores them, and they can sign in again', async () => {
      await http
        .delete(`${API}/clients/${clientId}/archive`)
        .set('Authorization', `Bearer ${trainerToken}`)
        .expect(204);

      const active = await roster();
      expect(active.body.map((c: { id: string }) => c.id)).toContain(clientId);

      const { body } = await http
        .post(`${API}/auth/login`)
        .send({ email: clientEmail, password: CLIENT_PASSWORD_NOW })
        .expect(200);

      clientToken = body.accessToken;
    });

    it('returns 404 archiving a client the trainer does not own', async () => {
      await http
        .post(`${API}/clients/${trainerId}/archive`)
        .set('Authorization', `Bearer ${trainerToken}`)
        .expect(404);
    });
  });

  describe('F12 (v0.5) — client invite links', () => {
    let invitedId = '';
    let inviteToken = '';
    const invitedEmail = `invited-${Date.now()}@example.com`;
    const chosenPassword = 'ChosenByTheClient1';

    it('creates a client with no password and returns a one-time link', async () => {
      const { body } = await http
        .post(`${API}/clients`)
        .set(asTrainer())
        .send({ name: 'مدعو', email: invitedEmail })
        .expect(201);

      invitedId = body.id;
      expect(body.inviteStatus).toBe('INVITED');
      expect(body.inviteUrl).toMatch(/\/invite\/[A-Za-z0-9_-]{20,}$/);

      inviteToken = body.inviteUrl.split('/invite/')[1];
    });

    it('shows the invited name to an anonymous visitor', async () => {
      const { body } = await http.get(`${API}/auth/invite/${inviteToken}`).expect(200);
      expect(body).toEqual({ clientName: 'مدعو' });
    });

    it('refuses to log the client in before they accept', async () => {
      await http
        .post(`${API}/auth/login`)
        .send({ email: invitedEmail, password: chosenPassword })
        .expect(401);
    });

    it('gives an unknown token the same answer as an expired one', async () => {
      const { body } = await http.get(`${API}/auth/invite/not-a-real-token`).expect(400);
      expect(body.message).toContain('غير صالح');
    });

    it('sets the password and signs the client straight in', async () => {
      const { body } = await http
        .post(`${API}/auth/accept-invite`)
        .send({ token: inviteToken, password: chosenPassword })
        .expect(200);

      expect(body.role).toBe('client');
      expect(body.accessToken).toBeTruthy();
    });

    it('burns the token — it cannot be used twice', async () => {
      await http
        .post(`${API}/auth/accept-invite`)
        .send({ token: inviteToken, password: 'AnotherPassword1' })
        .expect(400);
    });

    it('now lets the client log in, and reads as ACTIVE to the trainer', async () => {
      await http
        .post(`${API}/auth/login`)
        .send({ email: invitedEmail, password: chosenPassword })
        .expect(200);

      const { body } = await http.get(`${API}/clients/${invitedId}`).set(asTrainer()).expect(200);
      expect(body.inviteStatus).toBe('ACTIVE');
    });

    it('refuses to regenerate an invite for a client who already activated', async () => {
      await http.post(`${API}/clients/${invitedId}/invite`).set(asTrainer()).expect(409);
    });

    it('regenerates for a pending client, and the old link stops working', async () => {
      const { body: pending } = await http
        .post(`${API}/clients`)
        .set(asTrainer())
        .send({ name: 'معلّق', email: `pending-${Date.now()}@example.com` })
        .expect(201);

      const firstToken = pending.inviteUrl.split('/invite/')[1];

      const { body: again } = await http
        .post(`${API}/clients/${pending.id}/invite`)
        .set(asTrainer())
        .expect(200);

      const secondToken = again.inviteUrl.split('/invite/')[1];
      expect(secondToken).not.toBe(firstToken);

      await http.get(`${API}/auth/invite/${firstToken}`).expect(400);
      await http.get(`${API}/auth/invite/${secondToken}`).expect(200);
    });

    it('still accepts a password at creation, which skips the invite', async () => {
      const { body } = await http
        .post(`${API}/clients`)
        .set(asTrainer())
        .send({
          name: 'بكلمة مرور',
          email: `withpw-${Date.now()}@example.com`,
          password: 'TrainerChose1',
        })
        .expect(201);

      expect(body.inviteStatus).toBe('ACTIVE');
      expect(body.inviteUrl).toBeUndefined();
    });
  });

  describe('F11 (v0.5) — the exercise library', () => {
    let libraryDayId: string;

    beforeAll(async () => {
      const { body } = await http
        .post(`${API}/programs/${programId}/days`)
        .set(asTrainer())
        .send({ dayLabel: 'يوم المكتبة' })
        .expect(201);
      libraryDayId = body.id;
    });

    it('filled itself from the exercises the trainer already added', async () => {
      const { body } = await http.get(`${API}/exercise-library`).set(asTrainer()).expect(200);

      expect(body.length).toBeGreaterThan(0);
      expect(body.map((item: { name: string }) => item.name)).toEqual(
        expect.arrayContaining(['تمرين أول']),
      );
      // Nothing was categorised, because nothing asked the trainer to.
      expect(body.every((item: { muscleGroup: string }) => item.muscleGroup === 'OTHER')).toBe(
        true,
      );
    });

    it('counts how many exercises point at an entry', async () => {
      const { body } = await http
        .get(`${API}/exercise-library`)
        .query({ q: 'تمرين أول' })
        .set(asTrainer())
        .expect(200);

      // Three days of the F3 build each added it once.
      expect(body[0].usageCount).toBeGreaterThanOrEqual(3);
    });

    it('matches a search that ignores diacritics and the hamza', async () => {
      await http
        .post(`${API}/exercise-library`)
        .set(asTrainer())
        .send({ name: 'سحب أرضي', muscleGroup: 'BACK', equipment: 'بار' })
        .expect(201);

      const { body } = await http
        .get(`${API}/exercise-library`)
        .query({ q: 'سَحب ارضي' })
        .set(asTrainer())
        .expect(200);

      expect(body).toHaveLength(1);
      expect(body[0]).toMatchObject({ name: 'سحب أرضي', muscleGroup: 'BACK', equipment: 'بار' });
    });

    it('filters by muscle group', async () => {
      const { body } = await http
        .get(`${API}/exercise-library`)
        .query({ muscleGroup: 'BACK' })
        .set(asTrainer())
        .expect(200);

      expect(body.map((item: { name: string }) => item.name)).toEqual(['سحب أرضي']);
    });

    it('rejects an unknown muscle group', () =>
      http
        .get(`${API}/exercise-library`)
        .query({ muscleGroup: 'BICEPS' })
        .set(asTrainer())
        .expect(400));

    it('refuses a second entry that is the same exercise spelled differently', () =>
      http
        .post(`${API}/exercise-library`)
        .set(asTrainer())
        .send({ name: 'سحب  ارضي' })
        .expect(409));

    it('never returns more than the search limit', async () => {
      for (let i = 0; i < EXERCISE_LIBRARY_SEARCH_LIMIT + 3; i += 1) {
        await http
          .post(`${API}/exercise-library`)
          .set(asTrainer())
          .send({ name: `تمرين ضخم رقم ${i}` })
          .expect(201);
      }

      const { body } = await http
        .get(`${API}/exercise-library`)
        .query({ q: 'تمرين ضخم' })
        .set(asTrainer())
        .expect(200);

      expect(body).toHaveLength(EXERCISE_LIBRARY_SEARCH_LIMIT);
    });

    it('inherits the entry’s video when an exercise is picked from the library', async () => {
      const { body: item } = await http
        .post(`${API}/exercise-library`)
        .set(asTrainer())
        .send({ name: 'عقلة', videoUrl: 'https://videos.example/pullup' })
        .expect(201);

      const { body: exercise } = await http
        .post(`${API}/days/${libraryDayId}/exercises`)
        .set(asTrainer())
        .send({ name: 'عقلة', sets: 3, reps: 'AMRAP', libraryItemId: item.id })
        .expect(201);

      expect(exercise.video).toEqual({ kind: 'link', url: 'https://videos.example/pullup' });
    });

    it('lets what the trainer typed win over the entry’s video', async () => {
      const { body: item } = await http
        .get(`${API}/exercise-library`)
        .query({ q: 'عقلة' })
        .set(asTrainer())
        .expect(200);

      const { body: exercise } = await http
        .post(`${API}/days/${libraryDayId}/exercises`)
        .set(asTrainer())
        .send({
          name: 'عقلة',
          sets: 3,
          reps: '6',
          libraryItemId: item[0].id,
          videoUrl: 'https://videos.example/override',
        })
        .expect(201);

      expect(exercise.video.url).toBe('https://videos.example/override');
    });

    it('keeps a one-off out of the library when asked', async () => {
      await http
        .post(`${API}/days/${libraryDayId}/exercises`)
        .set(asTrainer())
        .send({ name: 'تمرين لمرة واحدة', sets: 1, reps: '1', saveToLibrary: false })
        .expect(201);

      const { body } = await http
        .get(`${API}/exercise-library`)
        .query({ q: 'تمرين لمرة واحدة' })
        .set(asTrainer())
        .expect(200);

      expect(body).toHaveLength(0);
    });

    it('404s on a library entry belonging to someone else', () =>
      http
        .post(`${API}/days/${libraryDayId}/exercises`)
        .set(asTrainer())
        .send({
          name: 'تمرين',
          sets: 1,
          reps: '1',
          libraryItemId: '00000000-0000-4000-8000-000000000000',
        })
        .expect(404));

    it('refuses a rename that collides with another entry', async () => {
      const { body: created } = await http
        .post(`${API}/exercise-library`)
        .set(asTrainer())
        .send({ name: 'ضغط كتف' })
        .expect(201);

      await http
        .patch(`${API}/exercise-library/${created.id}`)
        .set(asTrainer())
        .send({ name: 'سحب ارضي' })
        .expect(409);
    });

    it('edits the library without touching plans already written', async () => {
      const { body: list } = await http
        .get(`${API}/exercise-library`)
        .query({ q: 'عقلة' })
        .set(asTrainer())
        .expect(200);

      await http
        .patch(`${API}/exercise-library/${list[0].id}`)
        .set(asTrainer())
        .send({ name: 'عقلة واسعة', muscleGroup: 'BACK', videoUrl: '' })
        .expect(200);

      const { body: program } = await http
        .get(`${API}/programs/${programId}`)
        .set(asTrainer())
        .expect(200);

      const day = program.days.find((d: { id: string }) => d.id === libraryDayId);
      const picked = day.exercises.find((e: { reps: string }) => e.reps === 'AMRAP');

      // The exercise kept the name and the video it was saved with: the
      // library describes how the trainer works, not what anyone was asked
      // to do.
      expect(picked.name).toBe('عقلة');
      expect(picked.video.url).toBe('https://videos.example/pullup');
    });

    it('deleting an entry leaves the exercises that used it intact', async () => {
      const { body: list } = await http
        .get(`${API}/exercise-library`)
        .query({ q: 'عقلة واسعة' })
        .set(asTrainer())
        .expect(200);

      expect(list[0].usageCount).toBe(2);

      await http.delete(`${API}/exercise-library/${list[0].id}`).set(asTrainer()).expect(204);

      const { body: program } = await http
        .get(`${API}/programs/${programId}`)
        .set(asTrainer())
        .expect(200);

      const day = program.days.find((d: { id: string }) => d.id === libraryDayId);
      expect(day.exercises.some((e: { name: string }) => e.name === 'عقلة')).toBe(true);
    });

    it('is private to the trainer', async () => {
      const email = uniqueEmail('rival');
      const rival = await prisma.trainer.create({
        data: {
          name: 'مدرب منافس',
          email,
          passwordHash: await bcrypt.hash(TRAINER_PASSWORD, 10),
        },
      });

      try {
        const { body: login } = await http
          .post(`${API}/auth/login`)
          .send({ email, password: TRAINER_PASSWORD })
          .expect(200);

        const { body } = await http
          .get(`${API}/exercise-library`)
          .set({ Authorization: `Bearer ${login.accessToken}` })
          .expect(200);

        expect(body).toEqual([]);
      } finally {
        await prisma.trainer.delete({ where: { id: rival.id } }).catch(() => undefined);
      }
    });

    it('is closed to clients', () =>
      http.get(`${API}/exercise-library`).set(asClient()).expect(403));
  });

  describe('F9 (v0.5) — check-in forms', () => {
    let formId: string;

    it('starts a form with no questions on it', async () => {
      const { body } = await http
        .post(`${API}/checkin-forms`)
        .set(asTrainer())
        .send({ title: 'مراجعة الأسبوع', description: 'ثلاثة أسئلة كل أحد' })
        .expect(201);

      expect(body).toMatchObject({ title: 'مراجعة الأسبوع', isArchived: false, questions: [] });
      formId = body.id;
    });

    it('keeps a question to the shape its type implies', async () => {
      const text = await http
        .post(`${API}/checkin-forms/${formId}/questions`)
        .set(asTrainer())
        .send({ prompt: 'كيف كان أسبوعك؟', type: 'TEXT', options: ['تمام'] })
        .expect(201);
      // The options were dropped: a TEXT question has none.
      expect(text.body).toMatchObject({ type: 'TEXT', options: [], scaleMin: null });

      const scale = await http
        .post(`${API}/checkin-forms/${formId}/questions`)
        .set(asTrainer())
        .send({ prompt: 'نومك من ١ إلى ٥؟', type: 'SCALE', scaleMin: 1, scaleMax: 5 })
        .expect(201);
      expect(scale.body).toMatchObject({ scaleMin: 1, scaleMax: 5, options: [] });

      const choice = await http
        .post(`${API}/checkin-forms/${formId}/questions`)
        .set(asTrainer())
        .send({
          prompt: 'التزامك بالخطة؟',
          type: 'SINGLE_CHOICE',
          options: ['تمام', 'متوسط', 'ضعيف'],
        })
        .expect(201);
      expect(choice.body.options).toEqual(['تمام', 'متوسط', 'ضعيف']);
    });

    it('refuses a question that could not be answered', async () => {
      await http
        .post(`${API}/checkin-forms/${formId}/questions`)
        .set(asTrainer())
        .send({ prompt: 'اختر', type: 'SINGLE_CHOICE' })
        .expect(400);

      await http
        .post(`${API}/checkin-forms/${formId}/questions`)
        .set(asTrainer())
        .send({ prompt: 'من ٥ إلى ٥؟', type: 'SCALE', scaleMin: 5, scaleMax: 5 })
        .expect(400);
    });

    it('stops the form growing past seven questions', async () => {
      const { body: before } = await http
        .get(`${API}/checkin-forms/${formId}`)
        .set(asTrainer())
        .expect(200);

      for (let i = before.questions.length; i < CHECKIN_MAX_QUESTIONS; i += 1) {
        await http
          .post(`${API}/checkin-forms/${formId}/questions`)
          .set(asTrainer())
          .send({ prompt: `سؤال رقم ${i}`, type: 'TEXT' })
          .expect(201);
      }

      await http
        .post(`${API}/checkin-forms/${formId}/questions`)
        .set(asTrainer())
        .send({ prompt: 'سؤال زائد', type: 'TEXT' })
        .expect(409);
    });

    it('deletes a question nobody has answered', async () => {
      const { body: form } = await http
        .get(`${API}/checkin-forms/${formId}`)
        .set(asTrainer())
        .expect(200);
      const spare = form.questions[form.questions.length - 1];

      const { body } = await http
        .delete(`${API}/checkin-forms/${formId}/questions/${spare.id}`)
        .set(asTrainer())
        .expect(200);

      expect(body).toEqual({ archived: false });
    });

    describe('once a question has been answered', () => {
      let answeredId: string;

      beforeAll(async () => {
        const { body } = await http
          .get(`${API}/checkin-forms/${formId}`)
          .set(asTrainer())
          .expect(200);
        answeredId = body.questions.find((q: { type: string }) => q.type === 'SCALE').id;

        // 4a has no submit route yet, so the answer is written directly — the
        // rule under test is about answers existing, not about how they got in.
        await prisma.checkInSubmission.create({
          data: {
            clientId,
            formId,
            periodStart: new Date('2026-12-14T00:00:00.000Z'),
            answers: { create: [{ questionId: answeredId, numberValue: 4 }] },
          },
        });
      });

      it('reports it as answered, so the editor can grey it out', async () => {
        const { body } = await http
          .get(`${API}/checkin-forms/${formId}`)
          .set(asTrainer())
          .expect(200);

        const question = body.questions.find((q: { id: string }) => q.id === answeredId);
        expect(question.hasAnswers).toBe(true);
      });

      it('refuses to change what it means', async () => {
        await http
          .patch(`${API}/checkin-forms/${formId}/questions/${answeredId}`)
          .set(asTrainer())
          .send({ prompt: 'سؤال مختلف تمامًا' })
          .expect(409);

        await http
          .patch(`${API}/checkin-forms/${formId}/questions/${answeredId}`)
          .set(asTrainer())
          .send({ scaleMin: 0, scaleMax: 10 })
          .expect(409);
      });

      it('still lets it be reordered, made optional, or archived', async () => {
        await http
          .patch(`${API}/checkin-forms/${formId}/questions/${answeredId}`)
          .set(asTrainer())
          .send({ isRequired: false, orderIndex: 0 })
          .expect(200);

        const { body } = await http
          .delete(`${API}/checkin-forms/${formId}/questions/${answeredId}`)
          .set(asTrainer())
          .expect(200);
        expect(body).toEqual({ archived: true });
      });

      it('archives the form instead of deleting it', async () => {
        const { body } = await http
          .delete(`${API}/checkin-forms/${formId}`)
          .set(asTrainer())
          .expect(200);
        expect(body).toEqual({ archived: true });

        // Gone from the working shelf, still there when asked for.
        const shelf = await http.get(`${API}/checkin-forms`).set(asTrainer()).expect(200);
        expect(shelf.body.map((f: { id: string }) => f.id)).not.toContain(formId);

        const all = await http
          .get(`${API}/checkin-forms?includeArchived=true`)
          .set(asTrainer())
          .expect(200);
        expect(all.body.map((f: { id: string }) => f.id)).toContain(formId);
      });
    });

    it('is closed to clients', async () => {
      await http.get(`${API}/checkin-forms`).set(asClient()).expect(403);
      await http.post(`${API}/checkin-forms`).set(asClient()).send({ title: 'نموذجي' }).expect(403);
    });
  });

  describe('F9 (v0.5) — the trainer’s week, and assigning a form', () => {
    let assignableId: string;

    beforeAll(async () => {
      const { body } = await http
        .post(`${API}/checkin-forms`)
        .set(asTrainer())
        .send({ title: 'مراجعة قابلة للإسناد' })
        .expect(201);
      assignableId = body.id;

      await http
        .post(`${API}/checkin-forms/${assignableId}/questions`)
        .set(asTrainer())
        .send({ prompt: 'كيف كان أسبوعك؟', type: 'TEXT' })
        .expect(201);
    });

    it('starts the trainer on ISO Monday until they say otherwise', async () => {
      const { body } = await http.get(`${API}/trainer/settings`).set(asTrainer()).expect(200);
      expect(body).toEqual({ weekStartDay: 1 });
    });

    it('lets the trainer move their week to Sunday', async () => {
      const { body } = await http
        .patch(`${API}/trainer/settings`)
        .set(asTrainer())
        .send({ weekStartDay: 7 })
        .expect(200);
      expect(body).toEqual({ weekStartDay: 7 });
    });

    it('slices the weekly summary by the day the trainer chose', async () => {
      const sunday = await http
        .get(`${API}/clients/${clientId}/weekly-summary`)
        .set(asTrainer())
        .expect(200);

      await http.patch(`${API}/trainer/settings`).set(asTrainer()).send({ weekStartDay: 1 });
      const monday = await http
        .get(`${API}/clients/${clientId}/weekly-summary`)
        .set(asTrainer())
        .expect(200);

      // Same moment in time, two different seven-day windows.
      expect(sunday.body.weekStart).not.toEqual(monday.body.weekStart);
    });

    /**
     * The contract between the two apps, not the behaviour of one of them.
     *
     * Two bugs in v0.5 had the same shape: a value both sides agreed on the
     * *form* of and disagreed on the *meaning* of, with green tests on each
     * side because each half was self-consistent. `PUT` was refused by CORS
     * while supertest, which never sends a preflight, passed. And a week
     * identifier computed on the ISO calendar was resolved on the trainer's,
     * so the web app asked for one week and was answered about another.
     *
     * This asserts the thing neither side can check alone: that the
     * identifier a client computes for today is the one the server calls
     * today, and that resolving it gives back the week the server reported.
     */
    it('agrees with a client about which week it is', async () => {
      await http
        .patch(`${API}/trainer/settings`)
        .set(asTrainer())
        .send({ weekStartDay: 7 })
        .expect(200);

      const { body } = await http
        .get(`${API}/clients/${clientId}/weekly-summary`)
        .set(asTrainer())
        .expect(200);

      // Exactly what a client does: build the math from the trainer's setting.
      const weeks = createWeekMath(7);
      const today = calendarDateIn(process.env.APP_TIMEZONE ?? 'Asia/Riyadh');

      expect(body.week).toBe(weeks.formatWeekId(today));

      const range = weeks.parseWeekId(body.week);
      expect(body.weekStart).toBe(toIsoDate(range.start));
      expect(body.weekEnd).toBe(toIsoDate(range.end));

      // The week contains today. An off-by-one week would not, which is
      // precisely what the trainer's screen was showing.
      expect(range.start.getTime()).toBeLessThanOrEqual(today.getTime());
      expect(range.end.getTime()).toBeGreaterThanOrEqual(today.getTime());

      // And it begins on the day the trainer actually chose.
      expect(((range.start.getUTCDay() + 6) % 7) + 1).toBe(7);
    });

    it('still agrees after the trainer moves their week', async () => {
      await http
        .patch(`${API}/trainer/settings`)
        .set(asTrainer())
        .send({ weekStartDay: 3 })
        .expect(200);

      const { body } = await http
        .get(`${API}/clients/${clientId}/weekly-summary`)
        .set(asTrainer())
        .expect(200);

      const weeks = createWeekMath(3);
      expect(body.week).toBe(
        weeks.formatWeekId(calendarDateIn(process.env.APP_TIMEZONE ?? 'Asia/Riyadh')),
      );
      expect(((weeks.parseWeekId(body.week).start.getUTCDay() + 6) % 7) + 1).toBe(3);

      // Leave the trainer where the other cases expect to find them.
      await http.patch(`${API}/trainer/settings`).set(asTrainer()).send({ weekStartDay: 1 });
    });

    it('refuses a day that is not a day of the week', async () => {
      await http
        .patch(`${API}/trainer/settings`)
        .set(asTrainer())
        .send({ weekStartDay: 0 })
        .expect(400);
      await http
        .patch(`${API}/trainer/settings`)
        .set(asTrainer())
        .send({ weekStartDay: 8 })
        .expect(400);
    });

    it('is the trainer’s own setting, not the client’s', async () => {
      await http.get(`${API}/trainer/settings`).set(asClient()).expect(403);
    });

    it('assigns the form to a client on a chosen day', async () => {
      const { body } = await http
        .put(`${API}/clients/${clientId}/checkin-assignments`)
        .set(asTrainer())
        .send({ formId: assignableId, dueDayOfWeek: 7 })
        .expect(200);

      expect(body).toMatchObject({ formId: assignableId, dueDayOfWeek: 7, isActive: true });
    });

    it('moves the day instead of filing a second check-in', async () => {
      await http
        .put(`${API}/clients/${clientId}/checkin-assignments`)
        .set(asTrainer())
        .send({ formId: assignableId, dueDayOfWeek: 5 })
        .expect(200);

      const { body } = await http
        .get(`${API}/clients/${clientId}/checkin-assignments`)
        .set(asTrainer())
        .expect(200);

      const mine = body.filter((a: { formId: string }) => a.formId === assignableId);
      expect(mine).toHaveLength(1);
      expect(mine[0].dueDayOfWeek).toBe(5);
    });

    it('refuses to assign a form with nothing on it to answer', async () => {
      const { body: empty } = await http
        .post(`${API}/checkin-forms`)
        .set(asTrainer())
        .send({ title: 'نموذج فارغ' })
        .expect(201);

      await http
        .put(`${API}/clients/${clientId}/checkin-assignments`)
        .set(asTrainer())
        .send({ formId: empty.id, dueDayOfWeek: 7 })
        .expect(409);
    });

    it('removes an assignment the client never answered', async () => {
      const { body } = await http
        .delete(`${API}/clients/${clientId}/checkin-assignments/${assignableId}`)
        .set(asTrainer())
        .expect(200);

      expect(body).toEqual({ deactivated: false });
    });

    it('is closed to clients', async () => {
      await http.get(`${API}/clients/${clientId}/checkin-assignments`).set(asClient()).expect(403);
    });

    /**
     * Assignment is the first route on a verb the API had never used, and
     * every test above reaches the server directly — so CORS is invisible to
     * them, and a real browser met the preflight refusal instead. These
     * assert the allowed verbs against the ones the app actually answers on.
     */
    it.each(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])(
      'lets a browser through the preflight for %s',
      async (method) => {
        const { headers } = await http
          .options(`${API}/clients/${clientId}/checkin-assignments`)
          .set('Origin', 'http://localhost:3002')
          .set('Access-Control-Request-Method', method)
          .expect(204);

        expect(headers['access-control-allow-methods']).toContain(method);
      },
    );
  });

  describe('F9 (v0.5) — the client answering a check-in', () => {
    let formId: string;
    let scaleId: string;
    let choiceId: string;
    let textId: string;

    beforeAll(async () => {
      const { body: form } = await http
        .post(`${API}/checkin-forms`)
        .set(asTrainer())
        .send({ title: 'مراجعة المتدرب' })
        .expect(201);
      formId = form.id;

      const scale = await http
        .post(`${API}/checkin-forms/${formId}/questions`)
        .set(asTrainer())
        .send({ prompt: 'نومك؟', type: 'SCALE', scaleMin: 1, scaleMax: 5 })
        .expect(201);
      scaleId = scale.body.id;

      const choice = await http
        .post(`${API}/checkin-forms/${formId}/questions`)
        .set(asTrainer())
        .send({ prompt: 'التزامك؟', type: 'SINGLE_CHOICE', options: ['تمام', 'متوسط', 'ضعيف'] })
        .expect(201);
      choiceId = choice.body.id;

      const text = await http
        .post(`${API}/checkin-forms/${formId}/questions`)
        .set(asTrainer())
        .send({ prompt: 'أي ملاحظة؟', type: 'TEXT', isRequired: false })
        .expect(201);
      textId = text.body.id;

      await http
        .put(`${API}/clients/${clientId}/checkin-assignments`)
        .set(asTrainer())
        .send({ formId, dueDayOfWeek: 7 })
        .expect(200);
    });

    it('tells the client what they owe this week', async () => {
      const { body } = await http.get(`${API}/checkins/pending`).set(asClient()).expect(200);

      const mine = body.find((entry: { formId: string }) => entry.formId === formId);
      expect(mine).toMatchObject({ title: 'مراجعة المتدرب', submittedAt: null, questionCount: 3 });
      expect(['UPCOMING', 'DUE', 'OVERDUE']).toContain(mine.status);
      expect(mine.periodStart).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('opens the form with its live questions and no editing metadata', async () => {
      const { body } = await http.get(`${API}/checkins/${formId}`).set(asClient()).expect(200);

      expect(body.questions).toHaveLength(3);
      expect(body.questions[0]).toEqual({
        id: scaleId,
        prompt: 'نومك؟',
        type: 'SCALE',
        isRequired: true,
        options: [],
        scaleMin: 1,
        scaleMax: 5,
      });
      expect(body.answers).toEqual([]);
    });

    it('refuses an answer that does not fit its question', async () => {
      // 7 on a 1–5 scale.
      await http
        .post(`${API}/checkins/${formId}/submit`)
        .set(asClient())
        .send({ answers: [{ questionId: scaleId, number: 7 }] })
        .expect(400);

      // A choice the trainer never offered.
      await http
        .post(`${API}/checkins/${formId}/submit`)
        .set(asClient())
        .send({
          answers: [
            { questionId: scaleId, number: 3 },
            { questionId: choiceId, choices: ['ممتاز'] },
          ],
        })
        .expect(400);
    });

    it('refuses a submission that leaves a required question blank', async () => {
      await http
        .post(`${API}/checkins/${formId}/submit`)
        .set(asClient())
        .send({ answers: [{ questionId: scaleId, number: 3 }] })
        .expect(400);
    });

    it('files the answers, and says when', async () => {
      const { body } = await http
        .post(`${API}/checkins/${formId}/submit`)
        .set(asClient())
        .send({
          answers: [
            { questionId: scaleId, number: 4 },
            { questionId: choiceId, choices: ['تمام'] },
          ],
        })
        .expect(201);

      expect(body.submittedAt).not.toBeNull();
      // The optional question was left out and simply has no answer.
      expect(body.answers).toHaveLength(2);
    });

    it('carries the answers back when the form is reopened', async () => {
      const { body } = await http.get(`${API}/checkins/${formId}`).set(asClient()).expect(200);

      expect(body.submittedAt).not.toBeNull();
      expect(body.answers).toEqual(
        expect.arrayContaining([
          { questionId: scaleId, number: 4 },
          { questionId: choiceId, choices: ['تمام'] },
        ]),
      );
    });

    it('replaces the week rather than filing a second one', async () => {
      await http
        .post(`${API}/checkins/${formId}/submit`)
        .set(asClient())
        .send({
          answers: [
            { questionId: scaleId, number: 2 },
            { questionId: choiceId, choices: ['ضعيف'] },
            { questionId: textId, text: 'أسبوع صعب' },
          ],
        })
        .expect(201);

      const { body } = await http.get(`${API}/checkins/${formId}`).set(asClient()).expect(200);
      expect(body.answers).toHaveLength(3);
      expect(body.answers).toEqual(expect.arrayContaining([{ questionId: scaleId, number: 2 }]));

      const rows = await prisma.checkInSubmission.count({ where: { clientId, formId } });
      expect(rows).toBe(1);
    });

    it('shows as answered on the pending list', async () => {
      const { body } = await http.get(`${API}/checkins/pending`).set(asClient()).expect(200);
      const mine = body.find((entry: { formId: string }) => entry.formId === formId);
      expect(mine.submittedAt).not.toBeNull();
    });

    it('puts the answers on the weekly summary, beside the numbers', async () => {
      // Re-assign: the previous test stopped it.
      await http
        .put(`${API}/clients/${clientId}/checkin-assignments`)
        .set(asTrainer())
        .send({ formId, dueDayOfWeek: 7 })
        .expect(200);

      await http
        .post(`${API}/checkins/${formId}/submit`)
        .set(asClient())
        .send({
          answers: [
            { questionId: scaleId, number: 5 },
            { questionId: choiceId, choices: ['تمام'] },
            { questionId: textId, text: 'أسبوع ممتاز' },
          ],
        })
        .expect(201);

      const { body } = await http
        .get(`${API}/clients/${clientId}/weekly-summary`)
        .set(asTrainer())
        .expect(200);

      // The numbers are still there — this is one screen, not two.
      expect(body).toHaveProperty('daysLogged');
      expect(body).toHaveProperty('adherence');

      const review = body.checkIns.find((entry: { formId: string }) => entry.formId === formId);
      expect(review.submittedAt).not.toBeNull();
      expect(review.answers).toHaveLength(3);
      expect(review.answers).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ prompt: 'نومك؟', number: 5, answered: true }),
          expect.objectContaining({ prompt: 'التزامك؟', choices: ['تمام'], answered: true }),
          expect.objectContaining({ prompt: 'أي ملاحظة؟', text: 'أسبوع ممتاز', answered: true }),
        ]),
      );
    });

    it('reports a form that was never answered rather than hiding it', async () => {
      const { body: form } = await http
        .post(`${API}/checkin-forms`)
        .set(asTrainer())
        .send({ title: 'مراجعة لم تُجب' })
        .expect(201);

      await http
        .post(`${API}/checkin-forms/${form.id}/questions`)
        .set(asTrainer())
        .send({ prompt: 'سؤال', type: 'TEXT' })
        .expect(201);

      await http
        .put(`${API}/clients/${clientId}/checkin-assignments`)
        .set(asTrainer())
        .send({ formId: form.id, dueDayOfWeek: 3 })
        .expect(200);

      const { body } = await http
        .get(`${API}/clients/${clientId}/weekly-summary`)
        .set(asTrainer())
        .expect(200);

      const missed = body.checkIns.find((entry: { formId: string }) => entry.formId === form.id);
      expect(missed).toMatchObject({ submittedAt: null, answers: [] });
    });

    it('leaves a week before the form existed alone', async () => {
      // A form assigned today did not exist in March; reporting it as missed
      // then would invent a failure the client never had.
      const { body } = await http
        .get(`${API}/clients/${clientId}/weekly-summary`)
        .query({ week: '2026-W10' })
        .set(asTrainer())
        .expect(200);

      expect(body.checkIns).toEqual([]);
    });

    it('is closed to the trainer, who has their own routes', async () => {
      await http.get(`${API}/checkins/pending`).set(asTrainer()).expect(403);
    });

    it('hides a form once the assignment is stopped', async () => {
      await http
        .delete(`${API}/clients/${clientId}/checkin-assignments/${formId}`)
        .set(asTrainer())
        .expect(200);

      const { body } = await http.get(`${API}/checkins/pending`).set(asClient()).expect(200);
      expect(body.map((entry: { formId: string }) => entry.formId)).not.toContain(formId);

      // And it can no longer be answered.
      await http.get(`${API}/checkins/${formId}`).set(asClient()).expect(404);
    });
  });

  describe('role and ownership enforcement', () => {
    let otherClientToken: string;

    beforeAll(async () => {
      const email = uniqueEmail('other');
      await http
        .post(`${API}/clients`)
        .set(asTrainer())
        .send({ name: 'متدرب آخر', email, password: CLIENT_PASSWORD })
        .expect(201);

      const { body } = await http
        .post(`${API}/auth/login`)
        .send({ email, password: CLIENT_PASSWORD })
        .expect(200);

      otherClientToken = body.accessToken;
    });

    const asOtherClient = () => ({ Authorization: `Bearer ${otherClientToken}` });

    it.each([
      ['GET', '/clients'],
      ['POST', '/clients'],
    ])('denies a client the trainer route %s %s', (method, path) =>
      http[method.toLowerCase() as 'get' | 'post'](`${API}${path}`).set(asClient()).expect(403),
    );

    it('denies a trainer the client-only active-program route', () =>
      http.get(`${API}/programs/active`).set(asTrainer()).expect(403));

    it("denies a client logging another client's exercise", () =>
      http
        .post(`${API}/exercises/${exerciseIds[1]}/logs`)
        .set(asOtherClient())
        .send({ actualReps: '10' })
        .expect(403));

    it("denies a client correcting another client's entry", () =>
      http
        .patch(`${API}/exercises/logs/${exerciseLogId}`)
        .set(asOtherClient())
        .send({ actualReps: '1' })
        .expect(403));

    it("denies a client reading another client's daily logs", () =>
      http.get(`${API}/clients/${clientId}/daily-logs`).set(asOtherClient()).expect(403));

    it('returns 404 for a client the trainer does not own', () =>
      http.get(`${API}/clients/00000000-0000-4000-8000-000000000000`).set(asTrainer()).expect(404));

    it('returns 400 for an id that is not a UUID', () =>
      http.get(`${API}/clients/not-a-uuid`).set(asTrainer()).expect(400));
  });

  describe('error shape', () => {
    it('returns the unified error body', async () => {
      const { body } = await http.get(`${API}/clients`).expect(401);

      expect(body).toMatchObject({
        statusCode: 401,
        path: `${API}/clients`,
      });
      expect(body.timestamp).toEqual(expect.any(String));
      expect(body.message).toBeDefined();
    });
  });

  describe('request access (public landing-page form)', () => {
    const form = (over: Record<string, unknown> = {}) => ({
      name: 'مدرب من الصفحة',
      whatsapp: '0501234567',
      traineeBand: 'FROM_6_TO_15',
      ...over,
    });

    /** Namespaced by name so the suite only ever removes its own rows. */
    afterAll(async () => {
      await prisma.accessRequest.deleteMany({ where: { name: { contains: 'من الصفحة' } } });
    });

    it('takes a request with no token at all and answers only "received"', async () => {
      const { body } = await http.post(`${API}/access-requests`).send(form()).expect(201);

      expect(body).toEqual({ received: true });
    });

    it('stores the three fields, the number normalised, and nothing more', async () => {
      await http
        .post(`${API}/access-requests`)
        .send(form({ name: 'فهد من الصفحة', whatsapp: '+966 50 765 4321', traineeBand: 'OVER_30' }))
        .expect(201);

      const row = await prisma.accessRequest.findFirst({
        where: { name: 'فهد من الصفحة' },
        orderBy: { createdAt: 'desc' },
      });

      expect(row).toMatchObject({
        name: 'فهد من الصفحة',
        whatsapp: '+966507654321',
        traineeBand: 'OVER_30',
      });
      expect(Object.keys(row ?? {}).sort()).toEqual([
        'createdAt',
        'id',
        'name',
        'traineeBand',
        'whatsapp',
      ]);
    });

    it('refuses junk in Arabic rather than storing it', async () => {
      const { body } = await http
        .post(`${API}/access-requests`)
        .send(form({ whatsapp: 'كلّمني' }))
        .expect(400);

      expect(String(body.message)).toContain('رقم واتساب غير صالح');
    });

    it('refuses a band it does not define', async () => {
      await http
        .post(`${API}/access-requests`)
        .send(form({ traineeBand: 'MANY' }))
        .expect(400);
    });
  });

  describe('health', () => {
    it('is public and reports the database', async () => {
      const { body } = await http.get(`${API}/health`).expect(200);

      expect(body.status).toBe('ok');
      expect(body.info.database.status).toBe('up');
    });
  });
});
