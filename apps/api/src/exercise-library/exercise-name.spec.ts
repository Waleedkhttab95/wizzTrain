import { exerciseNameKey } from '@wizzapp/shared';

/**
 * These cases are the contract between `exerciseNameKey()` and the SQL
 * backfill in migration 20261215170805, which mirrors it character for
 * character. If one of them changes, that migration's
 * `pg_temp.exercise_name_key` has to change with it — otherwise a name seeded
 * from existing programmes stops matching the key the API computes and the
 * trainer sees the same exercise twice.
 */
describe('exerciseNameKey', () => {
  it('collapses whitespace and trims', () => {
    expect(exerciseNameKey('  بنش   برس  ')).toBe('بنش برس');
  });

  it('lowercases Latin names', () => {
    expect(exerciseNameKey('Chest Press Machine')).toBe('chest press machine');
  });

  it('folds alef variants, so the hamza the trainer skipped does not matter', () => {
    expect(exerciseNameKey('سحب أرضي')).toBe(exerciseNameKey('سحب ارضي'));
    expect(exerciseNameKey('إقرفاء')).toBe('اقرفاء');
    expect(exerciseNameKey('آلة الصدر')).toBe('اله الصدر');
  });

  it('folds alef maqsura onto ya', () => {
    expect(exerciseNameKey('جري على السير')).toBe('جري علي السير');
  });

  it('folds ta marbuta onto ha', () => {
    expect(exerciseNameKey('عقلة')).toBe(exerciseNameKey('عقله'));
  });

  it('strips diacritics and tatweel', () => {
    expect(exerciseNameKey('سُكوات')).toBe('سكوات');
    expect(exerciseNameKey('سكــوات')).toBe('سكوات');
    expect(exerciseNameKey('ضَغْط البِنش')).toBe('ضغط البنش');
  });

  it('returns an empty string for a name that normalises away to nothing', () => {
    expect(exerciseNameKey('   ')).toBe('');
    expect(exerciseNameKey('ـــ')).toBe('');
  });

  it('keeps genuinely different exercises apart', () => {
    expect(exerciseNameKey('بنش برس مائل')).not.toBe(exerciseNameKey('بنش برس'));
  });
});
