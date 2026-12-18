import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { Test } from '@nestjs/testing';
import { AccessRequestsService } from './access-requests.service';
import { CreateAccessRequestDto } from './dto/create-access-request.dto';
import { PrismaService } from '../prisma/prisma.service';

const parse = (body: Record<string, unknown>) => {
  const dto = plainToInstance(CreateAccessRequestDto, body);
  return { dto, errors: validateSync(dto) };
};

const body = (over: Record<string, unknown> = {}) => ({
  name: 'فهد الحربي',
  whatsapp: '0501234567',
  traineeBand: 'FROM_6_TO_15',
  ...over,
});

describe('CreateAccessRequestDto', () => {
  it('accepts the number as a Saudi coach is most likely to type it', () => {
    const { dto, errors } = parse(body());

    expect(errors).toHaveLength(0);
    expect(dto.whatsapp).toBe('0501234567');
  });

  // Every one of these is the same number. A form that rejects any of them
  // loses a coach, which costs far more than a wrong digit a human notices on
  // the first message.
  it.each([
    ['+966 50 123 4567', '+966501234567'],
    ['(050) 123-4567', '0501234567'],
    ['00966501234567', '00966501234567'],
    ['٠٥٠1234567'.replace('٠٥٠', '050'), '0501234567'],
    ['+971 50 123 4567', '+971501234567'],
    ['+965 1234 5678', '+96512345678'],
  ])('normalises %s to %s', (typed, stored) => {
    const { dto, errors } = parse(body({ whatsapp: typed }));

    expect(errors).toHaveLength(0);
    expect(dto.whatsapp).toBe(stored);
  });

  it.each([
    ['free text', 'اتصل بي'],
    ['too short', '12345'],
    ['too long', '1234567890123456789'],
    ['empty', ''],
  ])('refuses a number that is %s', (_label, whatsapp) => {
    expect(parse(body({ whatsapp })).errors).not.toHaveLength(0);
  });

  it('trims the name and refuses one that is only spaces', () => {
    expect(parse(body({ name: '  فهد  ' })).dto.name).toBe('فهد');
    expect(parse(body({ name: '   ' })).errors).not.toHaveLength(0);
  });

  it('refuses a band it does not define', () => {
    expect(parse(body({ traineeBand: 'LOTS' })).errors).not.toHaveLength(0);
    expect(parse(body({ traineeBand: undefined })).errors).not.toHaveLength(0);
  });
});

describe('AccessRequestsService', () => {
  let service: AccessRequestsService;
  let create: jest.Mock;

  beforeEach(async () => {
    create = jest.fn().mockResolvedValue({ id: 'req-1' });

    const moduleRef = await Test.createTestingModule({
      providers: [
        AccessRequestsService,
        { provide: PrismaService, useValue: { accessRequest: { create } } },
      ],
    }).compile();

    service = moduleRef.get(AccessRequestsService);
  });

  it('stores the three fields and nothing else', async () => {
    await service.create(
      parse(body({ whatsapp: '+966 50 123 4567' })).dto as CreateAccessRequestDto,
    );

    expect(create).toHaveBeenCalledWith({
      data: { name: 'فهد الحربي', whatsapp: '+966501234567', traineeBand: 'FROM_6_TO_15' },
      select: { id: true },
    });
  });

  it('answers with nothing an unauthenticated caller could probe with', async () => {
    const answer = await service.create(parse(body()).dto as CreateAccessRequestDto);

    expect(answer).toEqual({ received: true });
  });
});
