import { normalizeUsername, usernameProblem, usernameSlug } from './usernames';

it('accepts ordinary names', () => {
  for (const name of ['Sam', 'josé', "O'Brien 2", 'moon_moon', 'Luna 🌙', '小明 Ming']) {
    expect(usernameProblem(name)).toBeNull();
  }
});

it('rejects empty, long and odd ones', () => {
  for (const name of ['', 'x'.repeat(31), '...', '🌙', '小明', 'a@b.com', '<b>', 'a\u202eb']) {
    expect(usernameProblem(name)).not.toBeNull();
  }
});

it('tidies spaces', () => {
  expect(normalizeUsername('  Moon   Moon ')).toBe('Moon Moon');
});

it('makes addresses', () => {
  expect(usernameSlug('José 🌙 Phish')).toBe('jose-phish');
});
