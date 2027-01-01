import { MAX_GUESTS } from '../src/shared/guests';
import { database, hasDatabase } from '../test/database';
import type { Env } from './env';
import { findGuest, forgetGuest, markSeen } from './guests';
import { cancelInvite, invite, inviteStatus } from './invites';

const realFetch = global.fetch;
let env: Env;
let guestGroup: string[];
let refuse: boolean;

describe.skipIf(!hasDatabase)('invites', () => {
  beforeEach(() => {
    guestGroup = [];
    refuse = false;
    env = {
      DB: database(),
      CF_API_TOKEN: 'token',
      CF_ACCOUNT_ID: 'acct',
      ACCESS_GROUP_ID: 'house',
      ACCESS_GUEST_GROUP_ID: 'guests',
      ADMIN_EMAILS: 'boss@x.co',
    } as Env;
    global.fetch = (async (url: string, init: { method: string; body?: string }) => {
      const house = url.endsWith('/house');
      if (!house && refuse) return { ok: false, status: 500, json: async () => ({ success: false }) };
      if (init.method === 'PUT') {
        expect(house).toBe(false);
        guestGroup = JSON.parse(init.body!).include.map((r: { email: { email: string } }) => r.email.email);
      }
      const include = house ? ['boss@x.co', 'hal@x.co'].map((email) => ({ email: { email } })) : [];
      return { ok: true, status: 200, json: async () => ({ success: true, result: { name: 'g', include } }) };
    }) as unknown as typeof fetch;
  });
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('lets someone in, once', async () => {
    expect(await invite(env, 'Hal@x.co', 'kim@x.co')).toBeNull();
    expect(guestGroup).toEqual(['boss@x.co', 'kim@x.co']);
    expect(await inviteStatus(env.DB, 'hal@x.co')).toEqual({ invite: { email: 'kim@x.co', pending: true }, full: false });
    expect(await invite(env, 'hal@x.co', 'lee@x.co')).toMatch('already used');
    expect(await findGuest(env.DB, 'lee@x.co')).toBeNull();
  });

  it('refuses housemates, admins, guests and yourself', async () => {
    await invite(env, 'hal@x.co', 'kim@x.co');
    for (const email of ['hal@x.co', 'boss@x.co']) expect(await invite(env, 'kim@x.co', email)).toMatch('already here');
    expect(await invite(env, 'boss@x.co', 'kim@x.co')).toMatch('already here');
    expect(await invite(env, 'kim@x.co', 'kim@x.co')).toMatch('you');
    expect((await inviteStatus(env.DB, 'kim@x.co')).invite).toBeNull();
  });

  it('can be cancelled until they sign in', async () => {
    await invite(env, 'hal@x.co', 'typo@x.co');
    expect(await cancelInvite(env, 'hal@x.co')).toBe(true);
    expect(guestGroup).toEqual(['boss@x.co']);
    expect(await findGuest(env.DB, 'typo@x.co')).toBeNull();
    expect(await cancelInvite(env, 'hal@x.co')).toBe(false);

    expect(await invite(env, 'hal@x.co', 'kim@x.co')).toBeNull();
    await markSeen(env.DB, 'kim@x.co');
    expect(await cancelInvite(env, 'hal@x.co')).toBe(false);
    expect(await findGuest(env.DB, 'kim@x.co')).not.toBeNull();
  });

  it('isn’t used up if Cloudflare refuses', async () => {
    refuse = true;
    await expect(invite(env, 'hal@x.co', 'kim@x.co')).rejects.toThrow();
    expect((await inviteStatus(env.DB, 'hal@x.co')).invite).toBeNull();
    expect(await findGuest(env.DB, 'kim@x.co')).toBeNull();
  });

  it('isn’t given back when the guest becomes a housemate', async () => {
    await invite(env, 'hal@x.co', 'kim@x.co');
    await forgetGuest(env, 'kim@x.co');
    expect(guestGroup).toEqual(['boss@x.co']);
    expect(await cancelInvite(env, 'hal@x.co')).toBe(false);
    expect((await inviteStatus(env.DB, 'hal@x.co')).invite).toEqual({ email: 'kim@x.co', pending: false });
  });

  it('stops when full, and starts again when someone leaves', async () => {
    for (let i = 0; i < MAX_GUESTS; i++) expect(await invite(env, `a${i}@x.co`, `b${i}@x.co`)).toBeNull();
    expect((await inviteStatus(env.DB, 'hal@x.co')).full).toBe(true);
    expect(await invite(env, 'hal@x.co', 'kim@x.co')).toMatch('no room');
    await cancelInvite(env, 'a3@x.co');
    expect(await invite(env, 'hal@x.co', 'kim@x.co')).toBeNull();
  });
});
