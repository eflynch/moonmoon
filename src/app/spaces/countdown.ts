import { FULL_MOON } from '../../shared/spaces';
import { nextFullMoon } from '../moon/moon-phase';

// Days are the viewer's own, compared as UTC so that clock changes don't make some longer.
const dayNumber = (year: number, month: number, day: number) => Date.UTC(year, month, day) / 86_400_000;
const today = (now: Date) => dayNumber(now.getFullYear(), now.getMonth(), now.getDate());

/** Days from now until the next full moon: 0 if it's today, even if it's been. */
export function daysToFullMoon(now = new Date()): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const full = new Date(nextFullMoon(midnight.getTime()));
  return today(full) - today(now);
}

/** Days until a countdown tile's date; negative once it's past, null if it has none. */
export function daysUntil(date: string, yearly: boolean, now = new Date()): number | null {
  if (!date) return null;
  if (date === FULL_MOON) return daysToFullMoon(now);
  const [year, month, day] = date.split('-').map(Number);
  if (!yearly) return dayNumber(year, month - 1, day) - today(now);
  const thisYear = dayNumber(now.getFullYear(), month - 1, day);
  return (thisYear >= today(now) ? thisYear : dayNumber(now.getFullYear() + 1, month - 1, day)) - today(now);
}

/** What a clock shows for the time left until a day starts, that many days from now. */
export function timeLeft(days: number, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).getTime();
  const seconds = Math.max(0, Math.ceil((start - now.getTime()) / 1000));
  return {
    days: Math.floor(seconds / 86_400),
    hours: Math.floor(seconds / 3600) % 24,
    minutes: Math.floor(seconds / 60) % 60,
    seconds: seconds % 60,
  };
}
