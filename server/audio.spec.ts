import { audioKey } from '../src/shared/audio';
import { sniffAudio } from './audio';

const bytes = (...b: number[]) => Uint8Array.from(b).buffer;

it('recognises MP3s, tagged or not', () => {
  expect(sniffAudio(bytes(0x49, 0x44, 0x33, 4))).toBe('mp3');
  expect(sniffAudio(bytes(0xff, 0xfb, 0x90, 0))).toBe('mp3');
  expect(sniffAudio(bytes(0xff, 0xf3, 0x90, 0))).toBe('mp3');
});

const box = (brand: string) => bytes(0, 0, 0, 28, ...Array.from(`ftyp${brand}`, (c) => c.charCodeAt(0)), 0, 0);

it('recognises M4As', () => {
  expect(sniffAudio(box('M4A '))).toBe('m4a');
  expect(sniffAudio(box('mp42'))).toBe('m4a');
});

it('rejects JPEG, AAC, HTML, HEIC, QuickTime and nothing', () => {
  for (const file of [bytes(0xff, 0xd8, 0xff), bytes(0xff, 0xf1, 0x50), bytes(0x3c, 0x68, 0x74), box('heic'), box('qt  '), bytes()]) {
    expect(sniffAudio(file)).toBeNull();
  }
});

it('only accepts addresses of uploaded songs', () => {
  const key = `${'a'.repeat(36)}.mp3`;
  expect(audioKey(`/api/audio/${key}`)).toBe(key);
  expect(audioKey(`/api/audio/${'a'.repeat(36)}.m4a`)).not.toBeNull();
  expect(audioKey(`https://example.com/api/audio/${key}`)).toBeNull();
  expect(audioKey(`/api/audio/${'a'.repeat(36)}.png`)).toBeNull();
});
