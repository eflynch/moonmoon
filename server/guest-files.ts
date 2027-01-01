import { GUEST_STORAGE_FULL, MAX_GUEST_BYTES } from '../src/shared/guests';
import type { SaveSpaceRequest } from '../src/shared/spaces';
import { error, type Env } from './env';
import { fileKeysIn } from './files';
import { getSpaceOf } from './spaces';
import { storeUpload, type Upload } from './uploads';

type Files = Pick<SaveSpaceRequest, 'photo' | 'backdrop' | 'tiles'>;

/** Every file a space uses, found in the same text that decides what the public may load. */
const filesOn = (s: Files | null) => (s ? fileKeysIn(`${s.photo} ${s.backdrop} ${JSON.stringify(s.tiles)}`) : new Set<string>());

/** Stores a guest's file if they have room for it. Returns the error to send if they don't. */
export async function storeGuestUpload(
  env: Env,
  email: string,
  upload: Upload,
  now = new Date().toISOString(),
): Promise<Response | null> {
  const size = upload.bytes.byteLength;
  // Checking and claiming the room in one statement, so uploads at the same time can't both take the last of it.
  const claim = await env.DB.prepare(
    `INSERT INTO guest_uploads (key, email, size, created_at)
     SELECT ?1, ?2, ?3, ?4
     WHERE (SELECT COALESCE(SUM(size), 0) FROM guest_uploads WHERE email = ?2) + ?3 <= ?5`,
  )
    .bind(upload.key, email, size, now, MAX_GUEST_BYTES)
    .run();
  if (!claim.meta.changes) return error(413, GUEST_STORAGE_FULL);
  try {
    await storeUpload(env, email, upload);
  } catch (e) {
    await forgetGuestUpload(env.DB, upload.key);
    throw e;
  }
  return null;
}

export async function forgetGuestUpload(db: D1Database, key: string): Promise<void> {
  await db.prepare('DELETE FROM guest_uploads WHERE key = ?').bind(key).run();
}

async function uploadsOf(db: D1Database, email: string): Promise<Set<string>> {
  const { results } = await db
    .prepare('SELECT key FROM guest_uploads WHERE email = ?')
    .bind(email)
    .all<{ key: string }>();
  return new Set(results.map((r) => r.key));
}

/**
 * Whether a guest may see and use all these files. They're theirs if they uploaded them as a guest, or if they're on
 * their space already: someone who moved out keeps what was there.
 */
export async function ownsFiles(db: D1Database, email: string, keys: Iterable<string>): Promise<boolean> {
  const wanted = [...keys];
  if (!wanted.length) return true;
  const [uploads, space] = await Promise.all([uploadsOf(db, email), getSpaceOf(db, email)]);
  const saved = filesOn(space);
  return wanted.every((key) => uploads.has(key) || saved.has(key));
}

/** Otherwise a guest who learns a house picture's address could publish it by putting it on their space. */
export const ownsFilesOn = (db: D1Database, email: string, space: Files) => ownsFiles(db, email, filesOn(space));

const UNUSED_MS = 60 * 60 * 1000;

/**
 * Deletes a guest's uploads that nothing uses, which they'd have no other way to do. Recent ones stay, as they may be
 * waiting in another tab. Only call this after saving: until then, the editor may hold older ones.
 */
export async function deleteUnusedUploads(env: Env, email: string, now = Date.now()): Promise<void> {
  const { results } = await env.DB.prepare(
    `SELECT key FROM guest_uploads AS u
     WHERE email = ? AND created_at < ?
       AND NOT EXISTS (SELECT 1 FROM spaces WHERE instr(photo || ' ' || backdrop || ' ' || tiles, u.key) > 0)
       AND NOT EXISTS (SELECT 1 FROM pages WHERE instr(body, u.key) > 0)`,
  )
    .bind(email, new Date(now - UNUSED_MS).toISOString())
    .all<{ key: string }>();
  for (const { key } of results) {
    await env.IMAGES.delete(key);
    await forgetGuestUpload(env.DB, key);
  }
}
