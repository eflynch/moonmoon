import { AUDIO_TYPES, audioKey, audioUrl, type AudioExtension } from '../src/shared/audio';
import type { Tile } from '../src/shared/spaces';
import { error, type Env } from './env';

// The kinds of MPEG-4 file that music apps, phones and converters save as .m4a.
const M4A_BRANDS = ['M4A ', 'M4B ', 'mp41', 'mp42', 'isom', 'iso2'];

/** Works out the kind of song from the file's first bytes, rather than trusting its name. */
export function sniffAudio(buffer: ArrayBuffer): AudioExtension | null {
  const bytes = new Uint8Array(buffer.slice(0, 12));
  const head = String.fromCharCode(...bytes);
  // An ID3 tag, or straight into an MPEG layer III frame.
  if (head.startsWith('ID3') || (bytes[0] === 0xff && (bytes[1] & 0xe6) === 0xe2)) return 'mp3';
  if (head.slice(4, 8) === 'ftyp' && M4A_BRANDS.includes(head.slice(8))) return 'm4a';
  return null;
}

/** Sends a song, or the part a player asks for: Safari only plays audio it can get in parts. */
export async function sendAudio(env: Env, request: Request, key: string): Promise<Response> {
  if (audioKey(audioUrl(key)) === null) return error(404, 'No such song');
  const wantsPart = request.headers.has('range');
  let song: R2ObjectBody | null;
  try {
    song = await env.IMAGES.get(key, wantsPart ? { range: request.headers } : undefined);
  } catch {
    return error(416, 'No such part of the song');
  }
  if (!song) return error(404, 'No such song');
  const headers = new Headers({
    'content-type': AUDIO_TYPES[key.slice(-3) as AudioExtension],
    'x-content-type-options': 'nosniff',
    'accept-ranges': 'bytes',
    'cache-control': 'private, no-cache',
    etag: song.httpEtag,
  });
  const range = song.range as { offset?: number; length?: number; suffix?: number } | undefined;
  if (!wantsPart || !range) return new Response(song.body, { headers });
  const offset = range.suffix !== undefined ? Math.max(0, song.size - range.suffix) : range.offset ?? 0;
  if (offset >= song.size) return error(416, 'No such part of the song');
  const length = Math.min(range.length ?? range.suffix ?? song.size, song.size - offset);
  headers.set('content-range', `bytes ${offset}-${offset + length - 1}/${song.size}`);
  headers.set('content-length', String(length));
  return new Response(song.body, { status: 206, headers });
}

const keysIn = (tiles: Tile[]) => tiles.flatMap((t) => (t.songs ?? []).flatMap((s) => audioKey(s.url) ?? []));

/** Deletes songs that a save took off a space. Nothing else lists songs, so they'd be stuck in storage. */
export async function deleteDroppedSongs(env: Env, before: Tile[], after: Tile[]): Promise<void> {
  const kept = new Set(keysIn(after));
  for (const key of keysIn(before).filter((k) => !kept.has(k))) {
    const used = await env.DB.prepare('SELECT 1 FROM spaces WHERE instr(tiles, ?) > 0').bind(key).first();
    if (!used) await env.IMAGES.delete(key);
  }
}
