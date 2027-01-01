// Guests can have a space but see nothing else of the house's. The guests table says who they are; the Access rule
// group that lets them sign in is only ever a copy of it.

import { normalizeEmail } from '../src/shared/housemates';
import type { Env } from './env';
import { adminEmails, emailRule, NotConfiguredError, readGroup, usesDevGroup, writeInclude } from './housemates';

export interface Guest {
  firstSeenAt: string | null;
  /** Set if they may no longer sign in. */
  removedAt: string | null;
}

/** Null for anyone who has never been a guest, and for housemates. */
export const findGuest = (db: D1Database, email: string): Promise<Guest | null> =>
  db
    .prepare('SELECT first_seen_at AS firstSeenAt, removed_at AS removedAt FROM guests WHERE email = ?')
    .bind(normalizeEmail(email))
    .first<Guest>();

export async function markSeen(db: D1Database, email: string, now = new Date().toISOString()): Promise<void> {
  await db
    .prepare('UPDATE guests SET first_seen_at = ? WHERE email = ? AND first_seen_at IS NULL')
    .bind(now, normalizeEmail(email))
    .run();
}

/** For someone who's becoming a housemate: with a row here they'd be kept out of the house. */
export async function forgetGuest(env: Env, email: string): Promise<void> {
  const gone = await env.DB.prepare('DELETE FROM guests WHERE email = ?').bind(normalizeEmail(email)).run();
  if (gone.meta.changes) await syncGuestGroup(env);
}

async function activeGuests(db: D1Database): Promise<string[]> {
  const { results } = await db
    .prepare('SELECT email FROM guests WHERE removed_at IS NULL ORDER BY email')
    .all<{ email: string }>();
  return results.map((r) => r.email);
}

const MAX_SYNCS = 5;

/** Makes the Guests rule group match the guests table. Call this after every change to who is a guest. */
export async function syncGuestGroup(env: Env): Promise<void> {
  if (usesDevGroup(env)) return;
  const id = env.ACCESS_GUEST_GROUP_ID;
  if (!id) throw new NotConfiguredError('Guests aren’t set up yet. See the README.');
  // Two groups with one id would sign every housemate out of the house.
  if (id === env.ACCESS_GROUP_ID) throw new NotConfiguredError('Guests need a rule group of their own. See the README.');

  let emails = await activeGuests(env.DB);
  for (let i = 0; i < MAX_SYNCS; i++) {
    // With the admins in it the group is never empty. They still aren't guests, as they're not in the table.
    const include = [...new Set([...adminEmails(env), ...emails])].map(emailRule);
    await writeInclude(env, id, await readGroup(env, id), include);
    // Someone else's change may have been overwritten just now with our older list, so look again.
    const latest = await activeGuests(env.DB);
    if (latest.join() === emails.join()) return;
    emails = latest;
  }
  throw new Error('The guest list kept changing while it was being copied to Cloudflare');
}
