import type { Env } from './env';
import { syncGuestGroup } from './guests';

const rule = (email: string) => ({ email: { email } });
const realFetch = global.fetch;
let lists: string[][];
let writes: { include: unknown[] }[];
let env: Env;

beforeEach(() => {
  writes = [];
  // What the guests table holds each time it's read; the last one stays.
  const read = async () => ({ results: (lists.length > 1 ? lists.shift()! : lists[0]).map((email) => ({ email })) });
  env = {
    CF_API_TOKEN: 'token',
    CF_ACCOUNT_ID: 'acct',
    ACCESS_GROUP_ID: 'house',
    ACCESS_GUEST_GROUP_ID: 'guests',
    ADMIN_EMAILS: 'boss@example.com',
    DB: { prepare: () => ({ all: read }) },
  } as unknown as Env;
  global.fetch = (async (url: string, init: { method: string; body?: string }) => {
    expect(url).toMatch(/\/access\/groups\/guests$/);
    if (init.method === 'PUT') writes.push(JSON.parse(init.body as string));
    return { ok: true, status: 200, json: async () => ({ success: true, result: { name: 'Guests', include: [] } }) };
  }) as unknown as typeof fetch;
});
afterEach(() => {
  global.fetch = realFetch;
});

it('copies the guests, and the admins, to the guests’ own group', async () => {
  lists = [['kim@example.com']];
  await syncGuestGroup(env);
  expect(writes).toEqual([
    { name: 'Guests', include: [rule('boss@example.com'), rule('kim@example.com')], exclude: [], require: [] },
  ]);
});

it('copies again if the guests changed meanwhile', async () => {
  lists = [['kim@example.com'], ['kim@example.com', 'lee@example.com']];
  await syncGuestGroup(env);
  expect(writes).toHaveLength(2);
  expect(writes[1].include).toContainEqual(rule('lee@example.com'));
});

it('never touches the housemates’ group', async () => {
  lists = [[]];
  await expect(syncGuestGroup({ ...env, ACCESS_GUEST_GROUP_ID: 'house' })).rejects.toThrow('of their own');
  await expect(syncGuestGroup({ ...env, ACCESS_GUEST_GROUP_ID: undefined })).rejects.toThrow('set up');
  expect(writes).toEqual([]);
});
