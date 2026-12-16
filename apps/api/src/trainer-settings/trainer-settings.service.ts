import { Injectable, NotFoundException } from '@nestjs/common';
import type { TrainerSettingsView, WeekStartDay } from '@wizzapp/shared';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateTrainerSettingsDto } from './dto/update-settings.dto';

@Injectable()
export class TrainerSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(trainerId: string): Promise<TrainerSettingsView> {
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerId },
      select: { weekStartDay: true },
    });
    if (!trainer) throw new NotFoundException('المدرب غير موجود');
    return { weekStartDay: trainer.weekStartDay as WeekStartDay };
  }

  async update(trainerId: string, dto: UpdateTrainerSettingsDto): Promise<TrainerSettingsView> {
    const trainer = await this.prisma.trainer.update({
      where: { id: trainerId },
      data: { weekStartDay: dto.weekStartDay },
      select: { weekStartDay: true },
    });
    return { weekStartDay: trainer.weekStartDay as WeekStartDay };
  }

  /**
   * The week-start day to slice a given client's weeks by — their trainer's.
   *
   * A client never picks this: a summary the trainer reads and a summary the
   * client reads have to cover the same seven days, or the two of them are
   * discussing different weeks. Falls back to Monday rather than failing the
   * read, since a missing row here only means an odd week boundary.
   */
  async weekStartDayForClient(clientId: string): Promise<WeekStartDay> {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { trainer: { select: { weekStartDay: true } } },
    });
    return (client?.trainer.weekStartDay ?? 1) as WeekStartDay;
  }
}
