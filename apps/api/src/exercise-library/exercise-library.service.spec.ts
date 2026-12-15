import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { EXERCISE_LIBRARY_SEARCH_LIMIT } from '@wizzapp/shared';
import { ExerciseLibraryRepository } from './exercise-library.repository';
import { ExerciseLibraryService } from './exercise-library.service';
import type { LibraryItemRow } from './exercise-library.select';

const row = (over: Partial<LibraryItemRow> = {}): LibraryItemRow =>
  ({
    id: 'lib-1',
    name: 'بنش برس',
    muscleGroup: 'CHEST',
    equipment: null,
    videoUrl: null,
    notes: null,
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
    _count: { exercises: 3 },
    ...over,
  }) as LibraryItemRow;

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('duplicate', {
    code: 'P2002',
    clientVersion: '5',
    meta: { target: ['trainerId', 'nameKey'] },
  });

describe('ExerciseLibraryService', () => {
  let service: ExerciseLibraryService;
  let library: jest.Mocked<ExerciseLibraryRepository>;

  beforeEach(async () => {
    library = {
      search: jest.fn().mockResolvedValue([]),
      findByIdForTrainer: jest.fn().mockResolvedValue(null),
      findByKey: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(() => Promise.resolve(row())),
      update: jest.fn().mockImplementation(() => Promise.resolve(row())),
      delete: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<ExerciseLibraryRepository>;

    const moduleRef = await Test.createTestingModule({
      providers: [
        ExerciseLibraryService,
        { provide: ExerciseLibraryRepository, useValue: library },
      ],
    }).compile();

    service = moduleRef.get(ExerciseLibraryService);
  });

  describe('search', () => {
    it('normalises the query before matching, and caps the result set', async () => {
      await service.search('trainer-1', { q: '  سحب أرضي ' });

      expect(library.search).toHaveBeenCalledWith('trainer-1', {
        nameKey: 'سحب ارضي',
        muscleGroup: undefined,
        take: EXERCISE_LIBRARY_SEARCH_LIMIT,
      });
    });

    it('treats a query that normalises away to nothing as no query at all', async () => {
      // Otherwise `contains: ''` would read as a filter and the trainer would
      // get an unexplained empty list.
      await service.search('trainer-1', { q: 'ـــ' });

      expect(library.search.mock.calls[0][1].nameKey).toBeUndefined();
    });
  });

  describe('create', () => {
    it('refuses a name the trainer already has, by its normalised form', async () => {
      library.findByKey.mockResolvedValue(row({ name: 'سحب ارضي' }));

      await expect(service.create('trainer-1', { name: 'سحب أرضي' })).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(library.create).not.toHaveBeenCalled();
    });

    it('defaults the muscle group to OTHER rather than demanding one', async () => {
      await service.create('trainer-1', { name: 'سكوات' });

      expect(library.create).toHaveBeenCalledWith(
        'trainer-1',
        expect.objectContaining({ muscleGroup: 'OTHER', nameKey: 'سكوات' }),
      );
    });

    it('rejects a name made only of characters that normalise away', async () => {
      await expect(service.create('trainer-1', { name: 'ـــ' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('update', () => {
    it('moves nameKey with the name, or the entry stops matching what it shows', async () => {
      library.findByIdForTrainer.mockResolvedValue(row());

      await service.update('trainer-1', 'lib-1', { name: 'ضغط البِنش' });

      expect(library.update).toHaveBeenCalledWith('lib-1', {
        name: 'ضغط البِنش',
        nameKey: 'ضغط البنش',
      });
    });

    it('refuses a rename that collides with another entry', async () => {
      library.findByIdForTrainer.mockResolvedValue(row());
      library.findByKey.mockResolvedValue(row({ id: 'lib-2', name: 'سكوات' }));

      await expect(service.update('trainer-1', 'lib-1', { name: 'سكوات' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('allows a rename that only re-spells the same entry', async () => {
      library.findByIdForTrainer.mockResolvedValue(row());
      library.findByKey.mockResolvedValue(row({ id: 'lib-1' }));

      await expect(
        service.update('trainer-1', 'lib-1', { name: 'بنش برس' }),
      ).resolves.toBeDefined();
    });

    it('404s on an entry that belongs to another trainer', async () => {
      library.findByIdForTrainer.mockResolvedValue(null);

      await expect(
        service.update('trainer-1', 'lib-9', { equipment: 'بار' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('ensure', () => {
    it('returns the existing entry instead of overwriting curated details', async () => {
      const existing = row({ muscleGroup: 'CHEST', videoUrl: 'https://v.example/1' });
      library.findByKey.mockResolvedValue(existing);

      await expect(service.ensure('trainer-1', 'بنش برس')).resolves.toBe(existing);
      expect(library.create).not.toHaveBeenCalled();
      expect(library.update).not.toHaveBeenCalled();
    });

    it('files an unknown name away under OTHER', async () => {
      await service.ensure('trainer-1', 'ديدليفت');

      expect(library.create).toHaveBeenCalledWith(
        'trainer-1',
        expect.objectContaining({ name: 'ديدليفت', nameKey: 'ديدليفت', muscleGroup: 'OTHER' }),
      );
    });

    it('re-reads instead of failing when another request created it first', async () => {
      const winner = row({ id: 'lib-race' });
      library.create.mockRejectedValue(uniqueViolation());
      library.findByKey.mockResolvedValueOnce(null).mockResolvedValueOnce(winner);

      await expect(service.ensure('trainer-1', 'ديدليفت')).resolves.toBe(winner);
    });

    it('skips a name with nothing to match on, rather than creating a ghost entry', async () => {
      await expect(service.ensure('trainer-1', '   ')).resolves.toBeNull();
      expect(library.create).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes however many programmes used it — the relation is SetNull', async () => {
      library.findByIdForTrainer.mockResolvedValue(row({ _count: { exercises: 42 } }));

      await service.remove('trainer-1', 'lib-1');

      expect(library.delete).toHaveBeenCalledWith('lib-1');
    });
  });
});
