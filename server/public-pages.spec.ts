import { firstImage } from './public-pages';

it('finds the first uploaded image', () => {
  const url = (c: string) => `/api/images/${c.repeat(36)}.jpg`;
  expect(firstImage(`![x](https://a.b/c.png) [link](${url('a')}) ![](${url('b')}) ![y](${url('c')})`)).toBe(url('b'));
  expect(firstImage('No pictures')).toBe('');
});
