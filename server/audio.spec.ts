import { audioKey } from '../src/shared/audio';
import { isMp3 } from './audio';

const bytes = (...b: number[]) => Uint8Array.from(b).buffer;

it('recognises MP3s, tagged or not', () => {
  expect(isMp3(bytes(0x49, 0x44, 0x33, 4))).toBe(true);
  expect(isMp3(bytes(0xff, 0xfb, 0x90, 0))).toBe(true);
  expect(isMp3(bytes(0xff, 0xf3, 0x90, 0))).toBe(true);
});

it('rejects JPEG, AAC, HTML and nothing', () => {
  expect(isMp3(bytes(0xff, 0xd8, 0xff))).toBe(false);
  expect(isMp3(bytes(0xff, 0xf1, 0x50))).toBe(false);
  expect(isMp3(bytes(0x3c, 0x68, 0x74))).toBe(false);
  expect(isMp3(bytes())).toBe(false);
});

it('only accepts addresses of uploaded songs', () => {
  const key = `${'a'.repeat(36)}.mp3`;
  expect(audioKey(`/api/audio/${key}`)).toBe(key);
  expect(audioKey(`https://example.com/api/audio/${key}`)).toBeNull();
  expect(audioKey(`/api/audio/${'a'.repeat(36)}.png`)).toBeNull();
});
