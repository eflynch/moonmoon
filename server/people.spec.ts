import type { SaveSpaceRequest } from '../src/shared/spaces';
import { database, hasDatabase } from '../test/database';
import { onRequestPut } from '../functions/api/guests/[email]';
import { onRequestDelete } from '../functions/api/housemates/[email]';
import type { Env, Handler } from './env';
import { findGuest, listGuests } from './guests';
import { inviteStatus } from './invites';
import { getPublicSpace, getSpace, listPublicSpaces, saveSpace } from './spaces';
import { setUsername } from './usernames';

const realFetch = global.fetch;
let env: Env;
let groups: Record<string, string[]>;
let down: string | null;

const call = async (handler: Handler, email: string, body?: unknown) => {
  const request = new Request('https://x.co/', { method: 'PUT', body: JSON.stringify(body ?? {}) });
  const ctx = { env, params: { email: encodeURIComponent(email) }, request, data: { email: 'boss@x.co' } };
  return (await handler(ctx as unknown as Parameters<Handler>[0])) as Response;
};
const act = (email: string, action: string) => call(onRequestPut, email, { action });
const publish = async (email: string, username: string) => {
  await setUsername(env.DB, email, username);
  const space = { name: username, mood: '', photo: '', backdrop: '', colors: {}, tiles: [], isPublic: true };
  await saveSpace(env.DB, email, space as unknown as SaveSpaceRequest);
};

describe.skipIf(!hasDatabase)('moving out and managing guests', () => {
  beforeEach(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    down = null;
    groups = { house: ['boss@x.co', 'hal@x.co'], guests: [] };
    env = {
      DB: database(),
      CF_API_TOKEN: 'token',
      CF_ACCOUNT_ID: 'acct',
      ACCESS_GROUP_ID: 'house',
      ACCESS_GUEST_GROUP_ID: 'guests',
      ADMIN_EMAILS: 'boss@x.co',
    } as Env;
    global.fetch = (async (url: string, init: { method: string; body?: string }) => {
      const id = url.split('/').pop()!;
      if (id === down) return { ok: false, status: 500, json: async () => ({ success: false }) };
      if (init.method === 'PUT') {
        groups[id] = JSON.parse(init.body!).include.map((r: { email: { email: string } }) => r.email.email);
      }
      const include = (groups[id] ?? []).map((email) => ({ email: { email } }));
      return { ok: true, status: 200, json: async () => ({ success: true, result: { name: id, include } }) };
    }) as unknown as typeof fetch;
    await publish('hal@x.co', 'Hal');
  });
  afterEach(() => {
    global.fetch = realFetch;
    vi.restoreAllMocks();
  });

  it('turns a housemate into a guest, leaving their space and invite alone', async () => {
    expect((await listPublicSpaces(env.DB))[0].isHousemate).toBe(true);
    expect(await (await call(onRequestDelete, 'hal@x.co')).json()).toMatchObject({ guestReady: true });
    expect(groups).toEqual({ house: ['boss@x.co'], guests: ['boss@x.co', 'hal@x.co'] });
    expect(await listPublicSpaces(env.DB)).toMatchObject([{ slug: 'hal', isHousemate: false }]);
    expect((await inviteStatus(env.DB, 'hal@x.co')).invite).toBeNull();
  });

  it('still takes them out of the house if the Guests group can’t be updated', async () => {
    down = 'guests';
    expect(await (await call(onRequestDelete, 'hal@x.co')).json()).toMatchObject({ guestReady: false });
    expect(groups.house).toEqual(['boss@x.co']);
    expect(await findGuest(env.DB, 'hal@x.co')).not.toBeNull();
  });

  it('only moves out housemates who aren’t admins', async () => {
    expect((await call(onRequestDelete, 'boss@x.co')).status).toBe(400);
    expect((await call(onRequestDelete, 'stranger@x.co')).status).toBe(404);
    expect(await listGuests(env.DB)).toEqual([]);
  });

  it('removes and restores a guest', async () => {
    await call(onRequestDelete, 'hal@x.co');
    expect(await (await act('hal@x.co', 'remove')).json()).toEqual([
      { email: 'hal@x.co', invitedBy: null, seen: true, removed: true, publicSpace: null },
    ]);
    expect(groups.guests).toEqual(['boss@x.co']);
    expect(await getSpace(env.DB, 'hal')).toBeNull();
    await act('hal@x.co', 'restore');
    expect(groups.guests).toContain('hal@x.co');
    expect(await listPublicSpaces(env.DB)).toEqual([]);
  });

  it('unpublishes guests’ spaces, never housemates’', async () => {
    expect((await act('hal@x.co', 'unpublish')).status).toBe(404);
    expect(await listPublicSpaces(env.DB)).toHaveLength(1);
    await call(onRequestDelete, 'hal@x.co');
    expect((await act('hal@x.co', 'explode')).status).toBe(400);
    expect((await act('hal@x.co', 'unpublish')).status).toBe(200);
    expect(await listPublicSpaces(env.DB)).toEqual([]);
    expect((await findGuest(env.DB, 'hal@x.co'))?.removedAt).toBeNull();
  });

  it('doesn’t tell visitors about private top friends', async () => {
    await publish('kim@x.co', 'Kim');
    const tiles = [{ id: 'f', kind: 'friends', width: 3, title: '', body: '', friends: ['secret', 'kim'] }];
    const space = { name: 'Hal', mood: '', photo: '', backdrop: '', colors: {}, tiles, isPublic: true };
    await saveSpace(env.DB, 'hal@x.co', space as unknown as SaveSpaceRequest);
    expect((await getPublicSpace(env.DB, 'hal'))?.tiles[0].friends).toEqual(['kim']);
    expect((await getSpace(env.DB, 'hal'))?.tiles[0].friends).toEqual(['secret', 'kim']);
  });
});
