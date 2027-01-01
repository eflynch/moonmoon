import { authenticate } from './access';
import type { Env } from './env';

const env = { ACCESS_TEAM_DOMAIN: 'team.example.com' } as Env;
const realFetch = global.fetch;
const encode = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
let keys: CryptoKeyPair;

beforeAll(async () => {
  keys = (await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  )) as CryptoKeyPair;
  const jwk = { ...(await crypto.subtle.exportKey('jwk', keys.publicKey)), kid: 'k1' };
  global.fetch = (async () => ({ ok: true, json: async () => ({ keys: [jwk] }) })) as unknown as typeof fetch;
});
afterAll(() => {
  global.fetch = realFetch;
});

async function requestFor(aud: string, exp = Date.now() / 1000 + 60) {
  const claims = { aud: [aud], email: 'Kim@example.com', exp, iss: 'https://team.example.com' };
  const text = `${encode({ alg: 'RS256', kid: 'k1' })}.${encode(claims)}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, new TextEncoder().encode(text));
  const token = `${text}.${Buffer.from(signature).toString('base64url')}`;
  return new Request('https://moonmoon.fyi/', { headers: { 'cf-access-jwt-assertion': token } });
}

it('accepts a sign-in to the right application', async () => {
  expect(await authenticate(await requestFor('guests'), env, 'guests')).toBe('kim@example.com');
});

it('refuses a guest’s sign-in to the house, and the other way round', async () => {
  expect(await authenticate(await requestFor('guests'), env, 'house')).toBe(null);
  expect(await authenticate(await requestFor('house'), env, 'guests')).toBe(null);
});

it('refuses an expired sign-in', async () => {
  expect(await authenticate(await requestFor('house', Date.now() / 1000 - 60), env, 'house')).toBe(null);
});

it('fails closed when the application isn’t configured', async () => {
  await expect(authenticate(await requestFor('house'), env, undefined)).rejects.toThrow('configured');
});
