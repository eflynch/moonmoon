import { publicLinks } from './public-links';

const targets = {
  pages: new Map([['visiting', true], ['secret-plans', false], ['sam', false]]),
  spaces: new Set(['goblin-phish', 'sam']),
};

it('links public pages to each other', () => {
  expect(publicLinks('[[Visiting]] [[Visiting|come by]] [x](/house/wiki/visiting)', targets)).toBe(
    '[Visiting](/page/visiting) [come by](/page/visiting) [x](/page/visiting)',
  );
});

it('hides the names of private pages', () => {
  expect(publicLinks('Ask us [[Secret Plans|about this]].', targets)).toBe('Ask us about this.');
});

it('links usernames to public spaces, unless a page has that name', () => {
  expect(publicLinks('[[Goblin Phish]] [[Sam]] [[Jo]]', targets)).toBe('[Goblin Phish](/space/goblin-phish) Sam Jo');
});
