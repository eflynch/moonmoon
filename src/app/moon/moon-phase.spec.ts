import { moonPhase, nextFullMoon } from './moon-phase';

const at = (iso: string) => moonPhase(Date.parse(iso));

describe('moonPhase', () => {
  // Eclipses pin down the exact moments: solar at new moon, lunar at full.
  it('is new at a solar eclipse', () => {
    expect(at('2026-08-12T17:37:00Z').name).toBe('New moon');
    expect(at('2024-04-08T18:21:00Z').name).toBe('New moon');
  });

  it('is full at a lunar eclipse', () => {
    expect(at('2026-08-28T04:18:00Z').isFull).toBe(true);
    expect(at('2025-03-14T06:55:00Z').isFull).toBe(true);
  });

  it('waxes after new', () => {
    expect(at('2026-08-15T00:00:00Z').name).toBe('Waxing crescent');
    expect(at('2026-08-24T00:00:00Z').name).toBe('Waxing gibbous');
  });

  it('wanes after full', () => {
    expect(at('2026-09-01T00:00:00Z').name).toBe('Waning gibbous');
    expect(at('2026-09-09T00:00:00Z').name).toBe('Waning crescent');
  });
});

it('finds the next full moon', () => {
  const hoursOff = (from: string, full: string) => Math.abs(nextFullMoon(Date.parse(from)) - Date.parse(full)) / 3_600_000;
  // From just after the one before, from midway, and from the day before.
  for (const from of ['2026-07-30T00:00:00Z', '2026-08-12T17:37:00Z', '2026-08-27T04:18:00Z']) {
    expect(hoursOff(from, '2026-08-28T04:18:00Z')).toBeLessThan(2);
  }
  expect(hoursOff('2025-03-01T00:00:00Z', '2025-03-14T06:55:00Z')).toBeLessThan(2);
});
