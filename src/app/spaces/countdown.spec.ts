import { daysToFullMoon, daysUntil, timeLeft } from './countdown';

const now = new Date(2027, 2, 10, 23, 30); // 10 March, just before clocks change in the US

it('counts calendar days, not hours', () => {
  expect(daysUntil('2027-03-11', false, now)).toBe(1);
  expect(daysUntil('2027-03-10', false, now)).toBe(0);
  expect(daysUntil('2027-03-20', false, now)).toBe(10);
  expect(daysUntil('2027-03-08', false, now)).toBe(-2);
  expect(daysUntil('', false, now)).toBeNull();
});

it('comes round again every year', () => {
  expect(daysUntil('1990-03-10', true, now)).toBe(0);
  expect(daysUntil('1990-03-12', true, now)).toBe(2);
  expect(daysUntil('1990-03-09', true, now)).toBe(365); // by way of 29 February 2028
});

it('counts to the full moon', () => {
  expect(daysToFullMoon(new Date(2026, 7, 20, 12))).toBeGreaterThanOrEqual(7); // full on 28 August 2026, 04:18 UTC
  expect(daysToFullMoon(new Date(2026, 7, 20, 12))).toBeLessThanOrEqual(8);
  expect(daysUntil('full-moon', false, new Date(2026, 7, 20, 12))).toBe(daysToFullMoon(new Date(2026, 7, 20, 12)));
});

it('breaks the time left into a clock', () => {
  expect(timeLeft(3, new Date(2027, 5, 10, 22, 58, 57))).toEqual({ days: 2, hours: 1, minutes: 1, seconds: 3 });
  expect(timeLeft(1, new Date(2027, 5, 10, 23, 59, 59, 500))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 1 });
});
