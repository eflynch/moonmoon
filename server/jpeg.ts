/** A minimal EXIF segment that holds only the orientation, so photos stay the right way up. */
function orientationSegment(orientation: number): Uint8Array {
  return Uint8Array.of(
    0xff, 0xe1, 0, 34, // APP1, length
    0x45, 0x78, 0x69, 0x66, 0, 0, // "Exif\0\0"
    0x4d, 0x4d, 0, 42, 0, 0, 0, 8, // big-endian TIFF header
    0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, // one entry: orientation
    0, 0, 0, 0, // no more directories
  );
}

/** The orientation (2-8) in an APP1 EXIF segment's payload; null if absent or upright. */
function readOrientation(payload: Uint8Array): number | null {
  if (String.fromCharCode(...payload.subarray(0, 6)) !== 'Exif\0\0') return null;
  const tiff = new DataView(payload.buffer, payload.byteOffset + 6, payload.byteLength - 6);
  try {
    const little = tiff.getUint16(0) === 0x4949;
    const ifd = tiff.getUint32(4, little);
    const count = tiff.getUint16(ifd, little);
    for (let i = 0; i < count; i++) {
      const entry = ifd + 2 + i * 12;
      if (tiff.getUint16(entry, little) !== 0x0112) continue;
      const value = tiff.getUint16(entry + 8, little);
      return value >= 2 && value <= 8 ? value : null;
    }
  } catch {
    // Truncated EXIF: treat it as having no orientation.
  }
  return null;
}

/**
 * Removes a JPEG's metadata, which on phone photos usually includes where they
 * were taken. Keeps the picture, its colour profile and its orientation, and
 * drops anything after the picture (phones append extra images there).
 * Returns null if the file can't be parsed.
 */
export function stripJpegMetadata(buffer: ArrayBuffer): Uint8Array | null {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let pos = 2;
  while (pos + 1 < bytes.length) {
    if (bytes[pos] !== 0xff) return null;
    const marker = bytes[pos + 1];
    if (marker === 0xff) {
      pos++; // padding
      continue;
    }
    if (marker === 0xd9) {
      kept.push(bytes.subarray(pos, pos + 2));
      return concat(kept);
    }
    const length = (bytes[pos + 2] << 8) | bytes[pos + 3];
    let end = pos + 2 + length;
    if (!(length >= 2) || end > bytes.length) return null;

    if (marker === 0xda) {
      // Compressed data follows, up to the next real marker (not an escaped FF or a restart).
      for (;;) {
        end = bytes.indexOf(0xff, end);
        if (end === -1 || end + 1 >= bytes.length) return null;
        const next = bytes[end + 1];
        if (next !== 0 && !(next >= 0xd0 && next <= 0xd7)) break;
        end += 2;
      }
    }
    const segment = bytes.subarray(pos, end);
    const isApp = marker >= 0xe0 && marker <= 0xef;
    const isColorProfile = marker === 0xe2 && String.fromCharCode(...segment.subarray(4, 15)) === 'ICC_PROFILE';
    if (marker === 0xe1) {
      const orientation = readOrientation(segment.subarray(4));
      if (orientation) kept.push(orientationSegment(orientation));
    } else if (marker === 0xe0 || marker === 0xee || isColorProfile || (!isApp && marker !== 0xfe)) {
      kept.push(segment);
    }
    pos = end;
  }
  return null;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
