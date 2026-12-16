import { CheckInsWeeklyService } from './checkins-weekly.service';
import type { CheckInsRepository } from './checkins.repository';

const question = (id: string, prompt: string, over: Record<string, unknown> = {}) => ({
  id,
  prompt,
  type: 'TEXT' as const,
  isRequired: false,
  options: [] as string[],
  scaleMin: null,
  scaleMax: null,
  isArchived: false,
  ...over,
});

const submission = (over: Record<string, unknown> = {}) => ({
  formId: 'form-1',
  submittedAt: new Date('2026-12-16T09:00:00.000Z'),
  form: { title: 'مراجعة الأسبوع', questions: [question('q1', 'كيف أسبوعك؟')] },
  answers: [{ questionId: 'q1', textValue: 'تمام', numberValue: null, choiceValues: [] }],
  ...over,
});

function serviceWith(rows: {
  submissions?: unknown[];
  assignments?: unknown[];
}): CheckInsWeeklyService {
  const repo = {
    submissionsForWeek: jest.fn().mockResolvedValue(rows.submissions ?? []),
    assignmentsDuring: jest.fn().mockResolvedValue(rows.assignments ?? []),
  } as unknown as CheckInsRepository;
  return new CheckInsWeeklyService(repo);
}

const WEEK_START = new Date('2026-12-13T00:00:00.000Z');
const WEEK_END = new Date('2026-12-20T00:00:00.000Z');
const forWeek = (service: CheckInsWeeklyService) =>
  service.forWeek('client-1', WEEK_START, WEEK_END);

describe('CheckInsWeeklyService', () => {
  it('carries each answer with the question it answers', async () => {
    const [view] = await forWeek(serviceWith({ submissions: [submission()] }));

    expect(view.title).toBe('مراجعة الأسبوع');
    expect(view.submittedAt).toBe('2026-12-16T09:00:00.000Z');
    expect(view.answers).toEqual([
      {
        questionId: 'q1',
        prompt: 'كيف أسبوعك؟',
        type: 'TEXT',
        text: 'تمام',
        number: null,
        choices: [],
        scaleMin: null,
        scaleMax: null,
        answered: true,
      },
    ]);
  });

  it('shows a skipped question as a row, not as a gap', async () => {
    const [view] = await forWeek(
      serviceWith({
        submissions: [
          submission({
            form: {
              title: 'مراجعة',
              questions: [question('q1', 'سؤال أول'), question('q2', 'سؤال ثانٍ')],
            },
          }),
        ],
      }),
    );

    expect(view.answers).toHaveLength(2);
    expect(view.answers[1]).toMatchObject({ prompt: 'سؤال ثانٍ', answered: false, text: null });
  });

  describe('a form that was never answered', () => {
    it('is a row saying so, because that is what the trainer needs to see', async () => {
      const views = await forWeek(
        serviceWith({ assignments: [{ formId: 'form-9', form: { title: 'مراجعة مهملة' } }] }),
      );

      expect(views).toEqual([
        { formId: 'form-9', title: 'مراجعة مهملة', submittedAt: null, answers: [] },
      ]);
    });

    it('is not repeated when it was in fact answered', async () => {
      const views = await forWeek(
        serviceWith({
          submissions: [submission()],
          assignments: [{ formId: 'form-1', form: { title: 'مراجعة الأسبوع' } }],
        }),
      );

      expect(views).toHaveLength(1);
      expect(views[0].submittedAt).not.toBeNull();
    });
  });

  describe('a question retired after the fact', () => {
    it('still appears when it was answered — otherwise the answer loses its question', async () => {
      const [view] = await forWeek(
        serviceWith({
          submissions: [
            submission({
              form: {
                title: 'مراجعة',
                questions: [question('q1', 'سؤال متقاعد', { isArchived: true })],
              },
            }),
          ],
        }),
      );

      expect(view.answers).toHaveLength(1);
      expect(view.answers[0].prompt).toBe('سؤال متقاعد');
    });

    it('drops out when it was never answered', async () => {
      const [view] = await forWeek(
        serviceWith({
          submissions: [
            submission({
              form: {
                title: 'مراجعة',
                questions: [
                  question('q1', 'سؤال حي'),
                  question('q2', 'سؤال متقاعد', { isArchived: true }),
                ],
              },
            }),
          ],
        }),
      );

      expect(view.answers.map((answer) => answer.prompt)).toEqual(['سؤال حي']);
    });
  });

  it('bounds assignments by the week, so a new form invents no past misses', async () => {
    const repo = {
      submissionsForWeek: jest.fn().mockResolvedValue([]),
      assignmentsDuring: jest.fn().mockResolvedValue([]),
    } as unknown as CheckInsRepository;

    await new CheckInsWeeklyService(repo).forWeek('client-1', WEEK_START, WEEK_END);

    expect(repo.assignmentsDuring).toHaveBeenCalledWith('client-1', WEEK_END);
  });

  it('is empty when nothing was assigned and nothing was sent', async () => {
    expect(await forWeek(serviceWith({}))).toEqual([]);
  });
});
