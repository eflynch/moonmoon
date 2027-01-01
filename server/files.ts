import { audioKey, audioUrl } from '../src/shared/audio';
import type { FileInfo } from '../src/shared/files';
import { houseSpacePath, type Tile } from '../src/shared/spaces';
import { usernameSlug } from '../src/shared/usernames';
import { wikiPath } from '../src/shared/wiki-links';
import { imageUrl, isValidImageKey } from './images';

/** What an uploaded file is, from its key; null if it's nothing we uploaded. */
export function fileKind(key: string): FileInfo['kind'] | null {
  if (isValidImageKey(key)) return 'image';
  return audioKey(audioUrl(key)) ? 'song' : null;
}

/** The keys of all uploaded images and songs that some text refers to. */
export const fileKeysIn = (text: string) =>
  new Set(Array.from(text.matchAll(/\/api\/(?:images|audio)\/([0-9a-f-]{36}\.[a-z0-9]+)/g), (m) => m[1]));

/**
 * Every uploaded file, newest first, with the wiki pages and spaces that use it. Leaves out guests' files unless
 * they're on something housemates can see: a guest's unpublished space is private.
 */
export async function listFiles(bucket: R2Bucket, db: D1Database): Promise<FileInfo[]> {
  const [pages, spaces, guestUploads] = await Promise.all([
    db
      .prepare("SELECT slug, title, body FROM pages WHERE body LIKE '%/api/%' ORDER BY title")
      .all<{ slug: string; title: string; body: string }>(),
    db
      .prepare(
        `SELECT username, name, photo, backdrop, tiles,
           is_public = 0 AND email IN (SELECT email FROM guests) AS hidden
         FROM spaces JOIN usernames USING (email) ORDER BY name`,
      )
      .all<{ username: string; name: string; photo: string; backdrop: string; tiles: string; hidden: number }>(),
    db.prepare('SELECT key FROM guest_uploads').all<{ key: string }>(),
  ]);

  const usedOn = new Map<string, FileInfo['usedOn']>();
  const addUses = (text: string, path: string, title: string) => {
    for (const key of fileKeysIn(text)) usedOn.set(key, [...(usedOn.get(key) ?? []), { path, title }]);
  };
  const songTitles = new Map<string, string>();
  for (const p of pages.results) addUses(p.body, wikiPath(p.slug), p.title);
  const guestFiles = new Set(guestUploads.results.map((r) => r.key));
  for (const s of spaces.results) {
    const text = `${s.photo} ${s.backdrop} ${s.tiles}`;
    if (s.hidden) {
      for (const key of fileKeysIn(text)) guestFiles.add(key);
      continue;
    }
    addUses(text, houseSpacePath(usernameSlug(s.username)), s.name);
    for (const song of (JSON.parse(s.tiles) as Tile[]).flatMap((t) => t.songs ?? [])) songTitles.set(song.url, song.title);
  }

  const files: FileInfo[] = [];
  let cursor: string | undefined;
  do {
    const list = await bucket.list({ cursor, include: ['customMetadata'] });
    for (const { key, size, uploaded, customMetadata } of list.objects) {
      const kind = fileKind(key);
      if (!kind || (guestFiles.has(key) && !usedOn.has(key))) continue;
      const url = kind === 'image' ? imageUrl(key) : audioUrl(key);
      files.push({
        key,
        kind,
        url,
        name: kind === 'image' ? '' : songTitles.get(url) ?? decodeName(customMetadata?.name) ?? 'Untitled song',
        size,
        uploadedAt: uploaded.toISOString(),
        uploadedBy: customMetadata?.uploadedBy ?? null,
        usedOn: usedOn.get(key) ?? [],
      });
    }
    cursor = list.truncated ? list.cursor : undefined;
  } while (cursor);
  return files.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

const MAX_NAME_LENGTH = 100;

/** File names are stored encoded, as metadata may not hold every character. */
export const encodeName = (name: string) =>
  encodeURIComponent(Array.from(name).slice(0, MAX_NAME_LENGTH).join(''));

const decodeName = (name: string | undefined) => (name ? decodeURIComponent(name) : undefined);
