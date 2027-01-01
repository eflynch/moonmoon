import { usernameSlug, type Usernames } from '../src/shared/usernames';

export async function listUsernames(db: D1Database): Promise<Usernames> {
  const { results } = await db
    .prepare('SELECT email, username FROM usernames')
    .all<{ email: string; username: string }>();
  return Object.fromEntries(results.map((r) => [r.email, r.username]));
}

/** Someone's username, or empty if they haven't picked one. */
export async function getUsername(db: D1Database, email: string): Promise<string> {
  const row = await db.prepare('SELECT username FROM usernames WHERE email = ?').bind(email).first<{ username: string }>();
  return row?.username ?? '';
}

/** The email of whoever's username makes this address. */
export async function emailFromSlug(db: D1Database, slug: string): Promise<string | null> {
  const match = Object.entries(await listUsernames(db)).find(([, name]) => usernameSlug(name) === slug);
  return match?.[0] ?? null;
}

/** Returns false if someone else already goes by that name, or one that makes the same address. */
export async function setUsername(
  db: D1Database,
  email: string,
  username: string,
  now = new Date().toISOString(),
): Promise<boolean> {
  const owner = await emailFromSlug(db, usernameSlug(username));
  if (owner && owner !== email) return false;
  // OR IGNORE skips the write when the UNIQUE username is taken by another row.
  const [, , check] = await db.batch<{ username: string }>([
    db
      .prepare('INSERT OR IGNORE INTO usernames (email, username, updated_at) VALUES (?, ?, ?)')
      .bind(email, username, now),
    db
      .prepare('UPDATE OR IGNORE usernames SET username = ?, updated_at = ? WHERE email = ?')
      .bind(username, now, email),
    db.prepare('SELECT username FROM usernames WHERE email = ?').bind(email),
  ]);
  return check.results[0]?.username === username;
}
