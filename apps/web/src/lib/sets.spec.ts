import { describe, expect, it } from 'vitest';
import { firstSetsProblem, setsProblem } from './sets';

describe('setsProblem', () => {
  it.each(['1', '4', '50', ' 3 '])('accepts %j', (raw) => expect(setsProblem(raw)).toBeNull());
  it.each(['', '-3', '0', '2.5', '51', 'abc', '1e1'])('refuses %j', (raw) =>
    expect(setsProblem(raw)).toContain('من 1 إلى 50'),
  );
});

describe('firstSetsProblem', () => {
  it('names the exercise at fault', () => {
    const days = [{ exercises: [{ name: 'سكوات', sets: '4' }, { name: 'بنش', sets: '-3' }] }];
    expect(firstSetsProblem(days)).toContain('«بنش»');
  });

  it('ignores rows with no name, which are never saved', () => {
    expect(firstSetsProblem([{ exercises: [{ name: ' ', sets: '' }] }])).toBeNull();
  });
});
