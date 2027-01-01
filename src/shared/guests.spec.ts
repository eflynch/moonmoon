import { storedSpace, toGuestUrls } from './guests';

const id = 'a'.repeat(36);
const stored = {
  photo: `/api/images/${id}.jpg`,
  tiles: [{ body: `![x](/api/images/${id}.png)` }, { songs: [{ url: `/api/audio/${id}.mp3` }] }],
};

it('gives guests addresses they can load, and turns them back', () => {
  const text = toGuestUrls(JSON.stringify(stored));
  expect(text).not.toContain('"/api/');
  expect(text).toContain(`/guest-api/audio/${id}.mp3`);
  expect(storedSpace(JSON.parse(text))).toEqual(stored);
});

it('leaves stored addresses and other text alone', () => {
  expect(storedSpace(stored)).toEqual(stored);
  expect(toGuestUrls('See /api/images/ or /api/pages')).toBe('See /api/images/ or /api/pages');
  expect(storedSpace(null)).toBeNull();
});
