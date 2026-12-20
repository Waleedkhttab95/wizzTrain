import { Injectable } from '@nestjs/common';
import type { AccessRequestReceived } from '@wizzapp/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAccessRequestDto } from './dto/create-access-request.dto';

@Injectable()
export class AccessRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Files one coach's request and says nothing back but "received".
   *
   * No logging here, and none wanted: a line carrying a name and a phone
   * number would put personal data into the log files of a service that has
   * no retention policy yet. The global HTTP interceptor already records the
   * method, path, status and duration, which is all anyone needs to see that
   * requests are arriving.
   *
   * `createdAt` comes from the column default rather than ClockService — it is
   * a timestamp, not a calendar day, so there is no timezone question to get
   * wrong.
   */
  async create(dto: CreateAccessRequestDto): Promise<AccessRequestReceived> {
    await this.prisma.accessRequest.create({
      data: { name: dto.name, whatsapp: dto.whatsapp, traineeBand: dto.traineeBand },
      select: { id: true },
    });

    return { received: true };
  }
}
