import type { InviteStatus } from '../src/shared/guests';
import { MAX_GUESTS } from '../src/shared/guests';
import { isValidEmail, normalizeEmail } from '../src/shared/housemates';
import { error, json, type Env, type Handler } from './env';
import { syncGuestGroup } from './guests';
import { isAdmin, listHousemates, NotConfiguredError } from './housemates';

const ACTIVE_GUESTS = '(SELECT COUNT(*) FROM guests WHERE removed_at IS NULL)';
// Whoever moves out becomes a guest who counts as seen, so this never matches them.
const PENDING = 'EXISTS (SELECT 1 FROM guests WHERE email = invitee AND first_seen_at IS NULL AND removed_at IS NULL)';

/** What became of someone's one invite. */
export async function inviteStatus(db: D1Database, inviter: string): Promise<InviteStatus> {
  const [invite, guests] = await db.batch<{ invitee: string; pending: number; n: number }>([
    db.prepare(`SELECT invitee, ${PENDING} AS pending FROM invites WHERE inviter = ?`).bind(normalizeEmail(inviter)),
    db.prepare(`SELECT ${ACTIVE_GUESTS} AS n`),
  ]);
  const row = invite.results[0];
  return {
    invite: row ? { email: row.invitee, pending: row.pending === 1 } : null,
    full: guests.results[0].n >= MAX_GUESTS,
  };
}

/** Uses up someone's invite on a new guest. Returns what's wrong if it can't. */
async function addInvite(db: D1Database, inviter: string, invitee: string, now: string): Promise<string | null> {
  // All the rules are in the statement itself, so invites at the same time can't both get past them.
  const [added] = await db.batch([
    db
      .prepare(
        `INSERT INTO invites (inviter, invitee, created_at)
         SELECT ?1, ?2, ?3
         WHERE ${ACTIVE_GUESTS} < ?4 AND NOT EXISTS (SELECT 1 FROM guests WHERE email = ?2)
         ON CONFLICT DO NOTHING`,
      )
      .bind(inviter, invitee, now, MAX_GUESTS),
    db
      .prepare(
        `INSERT INTO guests (email, created_at)
         SELECT invitee, created_at FROM invites WHERE inviter = ?1 AND invitee = ?2 AND created_at = ?3
         ON CONFLICT DO NOTHING`,
      )
      .bind(inviter, invitee, now),
  ]);
  if (added.meta.changes) return null;
  const { invite, full } = await inviteStatus(db, inviter);
  if (invite) return 'You’ve already used your invite';
  return full ? 'There’s no room for more guests right now' : ALREADY_HERE;
}

const ALREADY_HERE = 'That person is already here, or has been invited before';

/** Takes back an invite, if the person hasn't signed in yet. Returns false if there's none to take back. */
async function removeInvite(db: D1Database, inviter: string): Promise<boolean> {
  const row = await db
    .prepare('SELECT invitee FROM invites WHERE inviter = ?')
    .bind(inviter)
    .first<{ invitee: string }>();
  if (!row) return false;
  const [removed] = await db.batch([
    db.prepare(`DELETE FROM invites WHERE inviter = ? AND invitee = ? AND ${PENDING}`).bind(inviter, row.invitee),
    db
      .prepare(
        `DELETE FROM guests WHERE email = ?1 AND first_seen_at IS NULL AND removed_at IS NULL
         AND NOT EXISTS (SELECT 1 FROM invites WHERE invitee = ?1)`,
      )
      .bind(row.invitee),
  ]);
  return removed.meta.changes > 0;
}

/** Invites someone, and lets them sign in. Returns what's wrong if it can't. */
export async function invite(
  env: Env,
  inviterEmail: string,
  invitee: string,
  now = new Date().toISOString(),
): Promise<string | null> {
  const inviter = normalizeEmail(inviterEmail);
  if (invitee === inviter) return 'That’s you';
  // A housemate with a guest row would be locked out of the house, so this must not be skipped if it fails.
  const housemates = await listHousemates(env);
  if (isAdmin(env, invitee) || housemates.some((h) => h.email === invitee)) return ALREADY_HERE;

  const problem = await addInvite(env.DB, inviter, invitee, now);
  if (problem) return problem;
  try {
    await syncGuestGroup(env);
  } catch (e) {
    await removeInvite(env.DB, inviter); // they can't sign in, so don't use up the invite
    throw e;
  }
  return null;
}

export async function cancelInvite(env: Env, inviterEmail: string): Promise<boolean> {
  if (!(await removeInvite(env.DB, normalizeEmail(inviterEmail)))) return false;
  try {
    await syncGuestGroup(env);
  } catch (e) {
    console.error('Could not update the Guests group', e); // the guests table already keeps them out
  }
  return true;
}

// The same for housemates and guests. Whose invite it is comes from the sign-in, never the request.

export const getInvite: Handler = async ({ env, data }) => json(await inviteStatus(env.DB, data.email));

export const postInvite: Handler = async ({ env, request, data }) => {
  // Requiring JSON makes browsers preflight (and so block) requests from other sites.
  if (!request.headers.get('content-type')?.startsWith('application/json')) return error(415, 'Expected JSON');
  const input = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof input?.email === 'string' ? normalizeEmail(input.email) : '';
  if (!isValidEmail(email)) return error(400, 'That doesn’t look like an email address');
  try {
    const problem = await invite(env, data.email, email);
    if (problem) return error(400, problem);
  } catch (e) {
    if (e instanceof NotConfiguredError) return error(501, e.message);
    console.error(e);
    return error(502, 'Cloudflare didn’t accept the invite, so it wasn’t used up. Try again later');
  }
  console.log(`${data.email} invited ${email}`);
  return json(await inviteStatus(env.DB, data.email), 201);
};

export const deleteInvite: Handler = async ({ env, data }) => {
  if (!(await cancelInvite(env, data.email))) return error(400, 'It’s too late to cancel: they’ve signed in');
  console.log(`${data.email} cancelled their invite`);
  return json(await inviteStatus(env.DB, data.email));
};
