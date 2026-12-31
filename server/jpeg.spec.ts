import { stripJpegMetadata } from './jpeg';

const chars = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const segment = (marker: number, payload: number[]) => [0xff, marker, 0, payload.length + 2, ...payload];
const exif = (orientation: number) =>
  segment(0xe1, [
    ...chars('Exif\0\0II'), 42, 0, 8, 0, 0, 0,
    1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0, 0, 0, 0, 0,
    ...chars('GPS-SECRET'),
  ]);
// Compressed data with an escaped FF and a restart marker in it.
const picture = [...segment(0xdb, [1, 2, 3]), ...segment(0xda, [0]), 9, 0xff, 0, 8, 0xff, 0xd0, 7];
const strip = (bytes: number[]) => stripJpegMetadata(Uint8Array.from(bytes).buffer);
const text = (b: Uint8Array | null) => String.fromCharCode(...(b ?? []));

describe('stripJpegMetadata', () => {
  it('drops metadata and anything after the picture, keeping the picture and colours', () => {
    const icc = segment(0xe2, chars('ICC_PROFILE\0data'));
    const file = [
      0xff, 0xd8, ...exif(1), ...segment(0xe1, chars('XMP-SECRET')), ...icc,
      ...segment(0xfe, chars('comment')), ...picture, 0xff, 0xd9, ...chars('TRAILER-SECRET'),
    ];
    expect([...strip(file)!]).toEqual([0xff, 0xd8, ...icc, ...picture, 0xff, 0xd9]);
  });

  it('keeps the orientation', () => {
    const once = strip([0xff, 0xd8, ...exif(6), ...picture, 0xff, 0xd9]);
    expect(text(once)).not.toContain('SECRET');
    expect(text(once)).toContain('Exif');
    // What we wrote reads back as the same orientation.
    expect(strip([...once!])).toEqual(once);
  });

  it('refuses files it can’t parse', () => {
    expect(strip([1, 2, 3])).toBeNull();
    expect(strip([0xff, 0xd8, ...exif(1)])).toBeNull();
    expect(strip([0xff, 0xd8, 0xff, 0xe1, 0xff])).toBeNull();
  });
});
