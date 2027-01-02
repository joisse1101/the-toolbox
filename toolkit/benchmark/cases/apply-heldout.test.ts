// Held-out tests of the apply case, curated from the sample's reference build.
//
// Source: app/src/streak.test.ts as toolkit/sample/story-to-code/stages/built/built.patch adds it.
// Every test calls only `streaks(checks, day)` and reads `{ current, best }`, the name, arguments and result that the slice's Interface
// contracts table and the Verify lines of its tasks state, so a model never has to guess a choice of the reference build.
//
// The runner copies this file into the run's app as src/streak.heldout.test.ts, so the import below is relative to src/.
import { describe, expect, it } from 'vitest';
import { streaks } from './streak';

const DAY = '2026-03-10';
const march = (...days: string[]): string[] => days.map((day) => `2026-03-${day}`);

describe('current streak', () => {
  it('counts back from today when today is checked', () => {
    expect(streaks(march('08', '09', '10'), DAY).current).toBe(3);
  });

  it('counts back from yesterday when today is open', () => {
    expect(streaks(march('07', '08', '09'), DAY).current).toBe(3);
  });

  it('is 0 when the last check is before yesterday', () => {
    expect(streaks(march('08'), DAY).current).toBe(0);
  });

  it('is 0, with a best streak of 0, when there are no checks', () => {
    expect(streaks([], DAY)).toEqual({ current: 0, best: 0 });
  });

  it('is the same when the checks are out of order', () => {
    expect(streaks(march('10', '08', '09'), DAY).current).toBe(3);
  });

  it('counts a run over a month end', () => {
    expect(streaks(['2026-02-28', '2026-03-01'], '2026-03-01').current).toBe(2);
  });
});

describe('best streak', () => {
  const longRunThenShort = march('01', '02', '03', '04', '05', '09', '10');

  it('is 5 when the longest run was 5 days and the current streak is 2', () => {
    expect(streaks(longRunThenShort, DAY)).toEqual({ current: 2, best: 5 });
  });

  it('is the same when the checks are out of order', () => {
    expect(streaks([...longRunThenShort].reverse(), DAY)).toEqual({ current: 2, best: 5 });
  });

  it('is 1 for a single old day, with a current streak of 0', () => {
    expect(streaks(['2026-01-15'], DAY)).toEqual({ current: 0, best: 1 });
  });
});
