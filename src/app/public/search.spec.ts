import { matches } from './search';

it('finds every word, in any order, ignoring case and accents', () => {
  expect(matches('FARM moon', 'Moon Moon Farm')).toBe(true);
  expect(matches('jose happy', 'José', 'jose', 'Happy')).toBe(true);
  expect(matches('moon sun', 'Moon Moon Farm')).toBe(false);
});

it('matches everything when empty', () => {
  expect(matches('  ', 'Anything')).toBe(true);
});
