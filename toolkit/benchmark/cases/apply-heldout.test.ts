// Held-out tests of the apply case, curated from the sample's reference build.
//
// Source: app/src/streak.test.ts as it stands after commit 3 of toolkit/sample/story-to-code/stages/built/built.patch.
// Kept: the tests whose code uses only names the slice states (currentStreak, bestStreak, HABIT_NOT_FOUND, the local-day `today`) and
// helpers the baseline app already has (addHabit, emptyState, toggleCheck, today, State).
// Left out: the tests of names and behaviour the slice's tasks never ask for (countBestStreak, bestStreaksByHabit, saveBestStreaks,
// loadBestStreaks, the duplicate-day clean-up in loadState). A model could pass those only by guessing the reference build's choices.
//
// The runner copies this file into the run's app as src/streak.heldout.test.ts, so the imports below are relative to src/.
import { describe, expect, it } from 'vitest';
import { addHabit, emptyState, toggleCheck, today, type State } from './storage';
import { HABIT_NOT_FOUND, bestStreak, currentStreak } from './streak';

const stateWithChecks = (days: string[]): { state: State; id: string } => {
  let state = addHabit(emptyState(), 'Read');
  const id = state.habits[0].id;
  for (const day of days) state = toggleCheck(state, id, day);
  return { state, id };
};

// Days built from local date parts, so the test does not depend on the process time zone.
const consecutiveLocalDays = (year: number, month: number, date: number, count: number): string[] =>
  Array.from({ length: count }, (_, i) => today(new Date(year, month, date + i, 12)));

describe('currentStreak', () => {
  it('returns 3 when the last 3 days are checked', () => {
    const { state, id } = stateWithChecks(['2026-03-01', '2026-03-02', '2026-03-03']);
    expect(currentStreak(state, id, '2026-03-03')).toEqual({ ok: true, days: 3 });
  });

  it('still returns 3 when the run ends yesterday', () => {
    const { state, id } = stateWithChecks(['2026-03-01', '2026-03-02', '2026-03-03']);
    expect(currentStreak(state, id, '2026-03-04')).toEqual({ ok: true, days: 3 });
  });

  it('returns 0 when the last check is older than yesterday', () => {
    const { state, id } = stateWithChecks(['2026-03-01']);
    expect(currentStreak(state, id, '2026-03-04')).toEqual({ ok: true, days: 0 });
  });

  it('counts across a month and year boundary', () => {
    const { state, id } = stateWithChecks(['2025-12-31', '2026-01-01']);
    expect(currentStreak(state, id, '2026-01-01')).toEqual({ ok: true, days: 2 });
  });

  it('returns the error "habit not found" for an unknown habit id', () => {
    const { state } = stateWithChecks([]);
    expect(currentStreak(state, 'missing', '2026-03-03')).toEqual({ ok: false, error: HABIT_NOT_FOUND });
    expect(HABIT_NOT_FOUND).toBe('habit not found');
  });

  it('counts 1000 checked days within a generous limit', () => {
    const days = consecutiveLocalDays(2023, 0, 1, 1000);
    expect(new Set(days).size).toBe(1000);
    const { state, id } = stateWithChecks(days);
    const before = performance.now();
    const result = currentStreak(state, id, days[days.length - 1]);
    const elapsedMs = performance.now() - before;
    expect(result).toEqual({ ok: true, days: 1000 });
    // The target is 100 ms; the limit is ten times that so a slow machine does not fail the test.
    expect(elapsedMs).toBeLessThan(1000);
  });
});

describe('bestStreak', () => {
  it('shows 5 when the longest run was 5 days and the current streak is 2', () => {
    const { state, id } = stateWithChecks([...consecutiveLocalDays(2026, 1, 1, 5), '2026-02-10', '2026-02-11']);
    expect(bestStreak(state, id)).toEqual({ ok: true, days: 5 });
    expect(currentStreak(state, id, '2026-02-11')).toEqual({ ok: true, days: 2 });
  });

  it('returns the error "habit not found" for an unknown habit id', () => {
    const { state } = stateWithChecks(['2026-03-01']);
    expect(bestStreak(state, 'missing')).toEqual({ ok: false, error: HABIT_NOT_FOUND });
  });
});

describe('today (local day)', () => {
  it('stores a check-off at 23:30 local time under the local date and counts it for that evening', () => {
    const evening = new Date(2026, 2, 3, 23, 30); // built from local parts, so it is 23:30 in any time zone
    const day = today(evening);
    expect(day).toBe('2026-03-03');
    const { state, id } = stateWithChecks(['2026-03-01', '2026-03-02', day]);
    expect(currentStreak(state, id, day)).toEqual({ ok: true, days: 3 });
  });

  it('moves to the next date just after local midnight', () => {
    expect(today(new Date(2026, 2, 4, 0, 30))).toBe('2026-03-04');
  });

  it('pads month and day to two digits', () => {
    expect(today(new Date(2026, 0, 5, 12))).toBe('2026-01-05');
  });
});
