import { fileKeysIn, fileKind } from './files';

const id = 'a'.repeat(36);

it('tells images and songs apart, and ignores the rest', () => {
  expect(fileKind(`${id}.jpg`)).toBe('image');
  expect(fileKind(`${id}.mp3`)).toBe('song');
  expect(fileKind(`${id}.m4a`)).toBe('song');
  expect(fileKind(`${id}.exe`)).toBeNull();
  expect(fileKind('backup.mp3')).toBeNull();
});

it('finds the images and songs something uses', () => {
  const text = JSON.stringify([{ body: `![x](/api/images/${id}.png)` }, { songs: [{ url: `/api/audio/${id}.m4a` }] }]);
  expect([...fileKeysIn(text)]).toEqual([`${id}.png`, `${id}.m4a`]);
});
