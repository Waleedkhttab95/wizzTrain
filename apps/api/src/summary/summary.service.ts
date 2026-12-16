import { BadRequestException, Injectable } from '@nestjs/common';
import type { AuthenticatedUser, WeeklySummaryView } from '@wizzapp/shared';
import { CheckInsWeeklyService } from '../checkins/checkins-weekly.service';
import { ClockService } from '../common/clock/clock.service';
import { ClientAccessService } from '../clients/client-access.service';
import { createWeekMath, type WeekRange } from '../common/utils/date.util';
import { DailyLogsRepository } from '../daily-logs/daily-logs.repository';
import { NutritionRepository } from '../nutrition/nutrition.repository';
import { SummaryRepository } from './summary.repository';
import { TrainerSettingsService } from '../trainer-settings/trainer-settings.service';
import {
  computeWeeklySummary,
  type AdherenceCounts,
  type DayActivity,
  type WeeklyInputs,
} from './weekly-summary.calculator';

const NO_ADHERENCE: AdherenceCounts = { planned: 0, logged: 0 };

/**
 * Computes the weekly summary live from DailyLog and ExerciseLog — there is no
 * stored aggregate at this stage (spec §F8).
 */
@Injectable()
export class SummaryService {
  constructor(
    private readonly dailyLogs: DailyLogsRepository,
    private readonly nutrition: NutritionRepository,
    private readonly summary: SummaryRepository,
    private readonly access: ClientAccessService,
    private readonly settings: TrainerSettingsService,
    private readonly checkIns: CheckInsWeeklyService,
    private readonly clock: ClockService,
  ) {}

  async getWeeklySummary(
    user: AuthenticatedUser,
    clientId: string,
    week?: string,
  ): Promise<WeeklySummaryView> {
    await this.access.assertCanAccess(user, clientId);

    // Weeks are sliced the trainer's way, for the client's summary as much as
    // the trainer's — otherwise the two of them read different seven days.
    const weeks = createWeekMath(await this.settings.weekStartDayForClient(clientId));

    const range = this.resolveWeek(weeks, this.clock.today(), week);
    const previous = weeks.previousWeek(range);

    // Everything the summary needs, fetched concurrently: two log windows, the
    // active targets, the program the adherence rate is measured against, and
    // the week's check-ins. The week starts on the trainer's day, which is
    // also the key a submission is filed under, so `range.start` is the
    // period without further conversion.
    const [logs, previousLogs, targets, program, checkIns] = await Promise.all([
      this.dailyLogs.findMetricsInRange(clientId, range.start, range.endExclusive),
      this.dailyLogs.findMetricsInRange(clientId, previous.start, previous.endExclusive),
      this.nutrition.findActiveTargets(clientId),
      this.summary.findActiveProgram(clientId),
      this.checkIns.forWeek(clientId, range.start, range.endExclusive),
    ]);

    const [adherence, previousAdherence, adherenceDays] = program
      ? await Promise.all([
          this.countAdherence(program, range),
          this.countAdherence(program, previous),
          this.dayActivity(program, range),
        ])
      : [NO_ADHERENCE, NO_ADHERENCE, [] as DayActivity[]];

    const inputs: WeeklyInputs = {
      range,
      logs,
      targets,
      adherence,
      adherenceDays,
      previous: { logs: previousLogs, adherence: previousAdherence },
    };

    return { ...computeWeeklySummary(inputs), checkIns };
  }

  /**
   * A week that ends before the program started has nothing planned, so it
   * reports no adherence rather than 0% against a program that did not exist.
   */
  private countAdherence(
    program: { id: string; startDate: Date },
    range: WeekRange,
  ): Promise<AdherenceCounts> {
    if (program.startDate.getTime() > range.end.getTime()) {
      return Promise.resolve(NO_ADHERENCE);
    }
    return this.summary.countAdherence(program.id, range.start, range.endExclusive);
  }

  /** Empty for a week that ends before the program began, matching countAdherence. */
  private dayActivity(
    program: { id: string; startDate: Date },
    range: WeekRange,
  ): Promise<DayActivity[]> {
    if (program.startDate.getTime() > range.end.getTime()) {
      return Promise.resolve([]);
    }
    return this.summary.findDayActivity(program.id, range.start, range.endExclusive);
  }

  private resolveWeek(
    weeks: ReturnType<typeof createWeekMath>,
    today: Date,
    week?: string,
  ): WeekRange {
    if (!week) {
      return weeks.weekRangeOf(today);
    }

    try {
      return weeks.parseWeekId(week);
    } catch (error) {
      throw new BadRequestException(
        error instanceof RangeError
          ? 'صيغة الأسبوع غير صحيحة، استخدم الصيغة YYYY-Www مثل 2026-W35'
          : 'تعذّر قراءة الأسبوع المطلوب',
      );
    }
  }
}
