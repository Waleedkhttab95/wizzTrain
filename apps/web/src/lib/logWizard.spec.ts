import type { DailyLogView, NutritionPlanView } from '@wizzapp/shared';
import { describe, expect, it } from 'vitest';
import {
  FIELDS,
  fieldsFor,
  adjust,
  buildPayload,
  clampTo,
  formatValue,
  hintFor,
  isEmptyPayload,
  nudge,
  parseEntry,
  previousValue,
  progressOf,
  rangeProblem,
  resumeStep,
  seedValues,
  type FieldKey,
} from './logWizard';

const spec = (key: FieldKey) => FIELDS.find((f) => f.key === key)!;

function log(over: Partial<DailyLogView> = {}): DailyLogView {
  return {
    id: 'l1',
    logDate: '2026-09-10',
    weightKg: null,
    caloriesActual: null,
    carbsGActual: null,
    proteinGActual: null,
    fatGActual: null,
    fiberGActual: null,
    waterLActual: null,
    sleepHours: null,
    stepsActual: null,
    notes: null,
    ...over,
  };
}

const plan: NutritionPlanView = {
  id: 'n1',
  dailyCalories: 2200,
  proteinG: 170,
  carbsG: 210,
  fatG: 65,
  fiberMinG: 30,
  waterMinL: 3,
  stepsMin: 8000,
  isActive: true,
  createdAt: '2026-09-01T00:00:00.000Z',
  meals: [],
};

describe('FIELDS', () => {
  it('has the ten steps the handoff specifies, ending with the note', () => {
    expect(FIELDS).toHaveLength(10);
    expect(FIELDS[9].key).toBe('note');
  });

  it('maps every numeric step onto a real DailyLog field', () => {
    for (const field of FIELDS.slice(0, 9)) {
      expect(field.field).not.toBeNull();
    }
  });

  it.each([
    ['weight', 0.1, 1],
    ['kcal', 50, 0],
    ['protein', 5, 0],
    ['fiber', 2, 0],
    ['water', 0.25, 2],
    ['sleep', 0.5, 1],
    ['steps', 500, 0],
  ] as [FieldKey, number, number][])('%s steps by %p with %i decimals', (key, step, decimals) => {
    expect(spec(key).step).toBe(step);
    expect(spec(key).decimals).toBe(decimals);
  });

  it('gives every numeric field four quick chips', () => {
    for (const field of FIELDS.slice(0, 9)) {
      expect(field.quick).toHaveLength(4);
    }
  });
});

describe('clampTo / adjust', () => {
  it('steps a decimal field without float drift', () => {
    let water = 2.5;
    for (let i = 0; i < 4; i += 1) water = adjust(spec('water'), water, 0.25);
    expect(water).toBe(3.5);
  });

  it('keeps whole fields whole', () => {
    expect(Number.isInteger(adjust(spec('steps'), 8000, 500))).toBe(true);
  });

  it('clamps to the field minimum', () => {
    expect(adjust(spec('weight'), 30, -5)).toBe(30);
    expect(adjust(spec('steps'), 0, -500)).toBe(0);
  });

  it('clamps to the field maximum', () => {
    expect(adjust(spec('sleep'), 24, 1)).toBe(24);
  });

  it('rounds a stray value onto the field precision', () => {
    expect(clampTo(spec('weight'), 80.46)).toBe(80.5);
    expect(clampTo(spec('kcal'), 2000.7)).toBe(2001);
  });
});

describe('formatValue', () => {
  it('shows two decimals for water so 3 reads as 3.00', () => {
    expect(formatValue(spec('water'), 3)).toBe('3.00');
  });

  it('shows one decimal for weight', () => {
    expect(formatValue(spec('weight'), 80)).toBe('80');
    expect(formatValue(spec('weight'), 80.4)).toBe('80.4');
  });

  it('groups thousands in Western numerals', () => {
    expect(formatValue(spec('steps'), 11500)).toBe('11,500');
  });
});

describe('seedValues', () => {
  it('brings back what is stored for the day being edited', () => {
    expect(seedValues(log({ weightKg: 94, stepsActual: 0 }))).toEqual({ weight: 94, steps: 0 });
  });

  it('puts in nothing the client did not record', () => {
    expect(seedValues(null)).toEqual({});
  });

  it('sends nothing when the client taps through without entering a thing', () => {
    const body = buildPayload('2026-09-11', seedValues(null), '', new Set(), null);
    expect(isEmptyPayload(body)).toBe(true);
  });
});

describe('picking a day up again', () => {
  it('continues after the last answer, stepping over skipped fields', () => {
    expect(resumeStep({ weight: 80 })).toBe(1);
    expect(resumeStep({ weight: 80, protein: 120 })).toBe(3);
  });

  it('starts at the beginning for a fresh or finished day', () => {
    expect(resumeStep({})).toBe(0);
    expect(resumeStep({ steps: 9000 })).toBe(0);
  });

  it('counts the figures recorded, zero included', () => {
    expect(progressOf(log({ weightKg: 94, stepsActual: 0 }))).toEqual({ answered: 2, total: 9 });
  });
});

describe('nudge', () => {
  it('steps from the entered value', () => {
    expect(nudge(spec('weight'), 94, 0.5, log({ weightKg: 80 }))).toBe(94.5);
  });

  it('steps from the last reading when the field is empty', () => {
    expect(nudge(spec('weight'), undefined, -0.2, log({ weightKg: 95.4 }))).toBe(95.2);
  });

  it('lands on a starting figure when there is no history', () => {
    expect(nudge(spec('kcal'), undefined, 50, null)).toBe(2000);
    expect(nudge(spec('kcal'), undefined, 50, log({ weightKg: 90 }))).toBe(2000);
  });
});

describe('parseEntry', () => {
  it.each([
    ['weight', '70.5', 70.5],
    ['weight', '٧٠٫٥', 70.5],
    ['weight', '70,5', 70.5],
    ['weight', '70.', 70],
    ['weight', '70.46', 70.5],
    ['kcal', '2,100', 2100],
    ['steps', '٨٠٠٠', 8000],
  ] as [FieldKey, string, number][])('%s reads %s as %d', (key, raw, value) => {
    expect(parseEntry(spec(key), raw)).toBe(value);
  });

  it.each(['', 'abc', '-5', '1.2.3', '.'])('rejects %j', (raw) => {
    expect(parseEntry(spec('weight'), raw)).toBeNull();
  });
});

describe('rangeProblem', () => {
  it('names the range instead of quietly changing the number', () => {
    expect(rangeProblem(spec('weight'), 7)).toBe('اكتب رقمًا بين 30 و 300');
    expect(rangeProblem(spec('weight'), 70)).toBeNull();
  });
});

describe('hintFor', () => {
  it('fills the target from the plan', () => {
    expect(hintFor(spec('kcal'), plan)).toBe('الهدف 2,200');
    expect(hintFor(spec('protein'), plan)).toBe('الهدف 170 جم');
  });

  it('keeps a fixed hint that does not depend on the plan', () => {
    expect(hintFor(spec('weight'), plan)).toBe('الصباح على معدة فارغة أفضل قياس');
  });

  it('is empty when the client has no plan', () => {
    expect(hintFor(spec('kcal'), null)).toBe('');
  });

  it('is empty for an optional target the trainer never set', () => {
    expect(hintFor(spec('fiber'), { ...plan, fiberMinG: null })).toBe('');
  });
});

describe('previousValue', () => {
  it('is the last reading for that field, or null', () => {
    expect(previousValue(spec('weight'), log({ weightKg: 95.4 }))).toBe(95.4);
    expect(previousValue(spec('weight'), log())).toBeNull();
    expect(previousValue(spec('weight'), null)).toBeNull();
  });
});

describe('buildPayload', () => {
  const values = { weight: 94.8, kcal: 2100, protein: 160, sleep: 7.5 };

  it('sends the date and the values the client entered', () => {
    const body = buildPayload('2026-09-11', values, '', new Set(), null);

    expect(body).toMatchObject({
      logDate: '2026-09-11',
      weightKg: 94.8,
      caloriesActual: 2100,
      proteinGActual: 160,
      sleepHours: 7.5,
    });
  });

  it('includes the note only when one was written', () => {
    expect(buildPayload('2026-09-11', values, '  ', new Set(), null)).not.toHaveProperty('notes');
    expect(buildPayload('2026-09-11', values, ' نمت متأخر ', new Set(), null).notes).toBe(
      'نمت متأخر',
    );
  });

  it('omits a skipped field that was never stored', () => {
    const body = buildPayload('2026-09-11', values, '', new Set<FieldKey>(['weight']), null);

    expect(body).not.toHaveProperty('weightKg');
  });

  it('preserves a stored value when the client skips that field', () => {
    // The API replaces the whole day, so skipping must not wipe what is there.
    const stored = log({ logDate: '2026-09-11', weightKg: 95.1, stepsActual: 9000 });
    const body = buildPayload('2026-09-11', values, '', new Set<FieldKey>(['weight']), stored);

    expect(body.weightKg).toBe(95.1);
  });

  it('preserves a stored note when the note step is skipped', () => {
    const stored = log({ logDate: '2026-09-11', notes: 'ملاحظة قديمة' });
    const body = buildPayload('2026-09-11', values, '', new Set<FieldKey>(['note']), stored);

    expect(body.notes).toBe('ملاحظة قديمة');
  });

  it('lets a newly written note replace the stored one', () => {
    const stored = log({ logDate: '2026-09-11', notes: 'ملاحظة قديمة' });
    const body = buildPayload('2026-09-11', values, 'ملاحظة جديدة', new Set(), stored);

    expect(body.notes).toBe('ملاحظة جديدة');
  });

  it('never sends a value for a field with no entry', () => {
    const body = buildPayload('2026-09-11', {}, '', new Set(), null);

    expect(Object.keys(body)).toEqual(['logDate']);
  });
});

describe('fieldsFor — the trainee’s own daily questions', () => {
  it('asks only what the trainer chose, in the catalogue’s order', () => {
    // Deliberately out of order: the trainer ticked sleep before weight.
    const chosen = fieldsFor(['sleep', 'weight', 'water']);
    expect(chosen.map((f) => f.key)).toEqual(['weight', 'water', 'sleep']);
  });

  it('falls back to all ten rather than to none', () => {
    // The safe direction: a trainee whose list failed to load is asked too
    // much for one day, not handed a blank log that records nothing.
    expect(fieldsFor(null)).toHaveLength(10);
    expect(fieldsFor(undefined)).toHaveLength(10);
    expect(fieldsFor([])).toHaveLength(10);
  });

  it('ignores a key that is not one of the ten', () => {
    expect(fieldsFor(['weight', 'mood']).map((f) => f.key)).toEqual(['weight']);
  });

  it('counts progress out of this trainee’s questions, not out of ten', () => {
    const chosen = fieldsFor(['weight', 'sleep', 'water']);
    expect(progressOf(log({ weightKg: 94 }), chosen)).toEqual({ answered: 1, total: 3 });
  });

  it('ignores a figure the trainee is no longer asked for', () => {
    // Their steps are still on the record from before the trainer switched
    // the question off; they must not count towards today's progress.
    const chosen = fieldsFor(['weight', 'sleep']);
    expect(progressOf(log({ weightKg: 94, stepsActual: 9000 }), chosen)).toEqual({
      answered: 1,
      total: 2,
    });
  });

  it('resumes on the next question this trainee is actually asked', () => {
    // weight → water → sleep → note. Having answered the weight, the next
    // step is the water at index 1, not the calories the catalogue puts there.
    const chosen = fieldsFor(['weight', 'water', 'sleep', 'note']);
    expect(resumeStep({ weight: 80 }, chosen)).toBe(1);
    expect(resumeStep({ weight: 80, water: 2 }, chosen)).toBe(2);
  });

  it('opens at the first question once every figure is in', () => {
    const chosen = fieldsFor(['weight', 'water', 'note']);
    expect(resumeStep({ weight: 80, water: 2 }, chosen)).toBe(0);
  });

  it('seeds only the fields this trainee is asked', () => {
    const chosen = fieldsFor(['weight']);
    expect(seedValues(log({ weightKg: 94, stepsActual: 9000 }), chosen)).toEqual({ weight: 94 });
  });
});
