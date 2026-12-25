import { buildHistory } from './checkin-history';
import type { HistoryAssignmentRow, HistorySubmissionRow } from './checkins.select';

const question = (over: Partial<HistoryAssignmentRow['form']['questions'][number]> = {}) =>
  ({
    id: 'q-waist',
    prompt: 'مقاس الخصر',
    type: 'NUMBER',
    unit: 'سم',
    scaleMin: null,
    scaleMax: null,
    options: [],
    orderIndex: 0,
    ...over,
  }) as HistoryAssignmentRow['form']['questions'][number];

const assignment = (
  questions: HistoryAssignmentRow['form']['questions'] = [question()],
): HistoryAssignmentRow =>
  ({
    formId: 'form-1',
    cadence: 'EVERY_N_DAYS',
    dueDayOfWeek: null,
    intervalDays: 10,
    anchorDate: new Date('2026-12-01T00:00:00.000Z'),
    dueDayOfMonth: null,
    isActive: true,
    form: { title: 'القياسات', description: null, questions },
  }) as HistoryAssignmentRow;

/** Submissions arrive newest first, as the repository orders them. */
const submission = (
  periodStart: string,
  answers: {
    questionId: string;
    numberValue?: number | null;
    textValue?: string | null;
    choiceValues?: string[];
  }[],
): HistorySubmissionRow =>
  ({
    periodStart: new Date(`${periodStart}T00:00:00.000Z`),
    submittedAt: new Date(`${periodStart}T18:00:00.000Z`),
    answers: answers.map((a) => ({
      questionId: a.questionId,
      numberValue: a.numberValue ?? null,
      textValue: a.textValue ?? null,
      choiceValues: a.choiceValues ?? [],
    })),
  }) as HistorySubmissionRow;

describe('buildHistory', () => {
  it('reads newest first and plots oldest first', () => {
    // The two orders are opposite on purpose: a trainer reads the latest
    // submission at the top, and reads a line left to right.
    const history = buildHistory(assignment(), [
      submission('2026-12-21', [{ questionId: 'q-waist', numberValue: 92 }]),
      submission('2026-12-11', [{ questionId: 'q-waist', numberValue: 93.5 }]),
      submission('2026-12-01', [{ questionId: 'q-waist', numberValue: 95 }]),
    ]);

    expect(history.entries.map((e) => e.periodStart)).toEqual([
      '2026-12-21',
      '2026-12-11',
      '2026-12-01',
    ]);
    expect(history.series[0].points.map((p) => p.value)).toEqual([95, 93.5, 92]);
  });

  it('leaves a skipped period out of the line instead of drawing a zero', () => {
    // A zero here would draw a collapse from 95 to 0 and back — a cliff the
    // trainee never had.
    const history = buildHistory(assignment(), [
      submission('2026-12-21', [{ questionId: 'q-waist', numberValue: 92 }]),
      submission('2026-12-11', [{ questionId: 'q-waist', numberValue: null }]),
      submission('2026-12-01', [{ questionId: 'q-waist', numberValue: 95 }]),
    ]);

    expect(history.series[0].points.map((p) => p.value)).toEqual([95, 92]);
    // The submission itself is still listed; only the point is missing.
    expect(history.entries).toHaveLength(3);
  });

  it('carries the unit the trainer set, so a line reads 92 سم and not 92', () => {
    const history = buildHistory(assignment(), [
      submission('2026-12-21', [{ questionId: 'q-waist', numberValue: 92 }]),
    ]);
    expect(history.series[0].unit).toBe('سم');
  });

  it('plots a scale question too — mood is a trend like any other', () => {
    const history = buildHistory(
      assignment([question({ id: 'q-mood', type: 'SCALE', unit: null, scaleMin: 1, scaleMax: 5 })]),
      [
        submission('2026-12-21', [{ questionId: 'q-mood', numberValue: 4 }]),
        submission('2026-12-01', [{ questionId: 'q-mood', numberValue: 3 }]),
      ],
    );
    expect(history.series[0].points.map((p) => p.value)).toEqual([3, 4]);
  });

  it('plots nothing for text and choice questions', () => {
    const history = buildHistory(
      assignment([
        question({ id: 'q-note', type: 'TEXT', unit: null }),
        question({ id: 'q-pick', type: 'SINGLE_CHOICE', unit: null, options: ['نعم', 'لا'] }),
      ]),
      [
        submission('2026-12-21', [
          { questionId: 'q-note', textValue: 'الأسبوع كان جيدًا' },
          { questionId: 'q-pick', choiceValues: ['نعم'] },
        ]),
      ],
    );
    expect(history.series).toHaveLength(0);
    // They are still readable as answers, just not as a line.
    expect(history.entries[0].answers.map((a) => a.text ?? a.choices.join())).toEqual([
      'الأسبوع كان جيدًا',
      'نعم',
    ]);
  });

  it('drops a numeric question nobody has answered yet', () => {
    // An empty line is worse than no line: it claims a measurement exists.
    const history = buildHistory(
      assignment([question(), question({ id: 'q-neck', prompt: 'الرقبة' })]),
      [submission('2026-12-21', [{ questionId: 'q-waist', numberValue: 92 }])],
    );
    expect(history.series.map((s) => s.questionId)).toEqual(['q-waist']);
  });

  it('skips an answer whose question is gone rather than rendering it unlabelled', () => {
    const history = buildHistory(assignment(), [
      submission('2026-12-21', [
        { questionId: 'q-waist', numberValue: 92 },
        { questionId: 'q-deleted', numberValue: 7 },
      ]),
    ]);
    expect(history.entries[0].answers.map((a) => a.questionId)).toEqual(['q-waist']);
  });

  it('reports the cadence the assignment actually carries', () => {
    expect(buildHistory(assignment(), []).schedule).toEqual({
      cadence: 'EVERY_N_DAYS',
      intervalDays: 10,
      anchorDate: '2026-12-01',
    });
  });

  it('gives a check-in with no submissions empty history rather than failing', () => {
    const history = buildHistory(assignment(), []);
    expect(history.entries).toEqual([]);
    expect(history.series).toEqual([]);
    expect(history.title).toBe('القياسات');
  });
});
