// The list of people who can sign in is a Cloudflare Access rule group, which
// the site's Access policy includes. This reads and edits that group.

import { normalizeEmail, type Housemate } from '../src/shared/housemates';
import type { Env } from './env';

type Rule = Record<string, unknown>;

interface AccessGroup {
  name: string;
  include: Rule[];
  exclude?: Rule[];
  require?: Rule[];
  is_default?: boolean;
}

export function adminEmails(env: Env): Set<string> {
  return new Set((env.ADMIN_EMAILS ?? '').split(',').map(normalizeEmail).filter(Boolean));
}

export const isAdmin = (env: Env, email: string) => adminEmails(env).has(normalizeEmail(email));

export class NotConfiguredError extends Error {}
const NOT_SET_UP = 'Managing people isn’t set up yet. See the README.';

// Local development has no Cloudflare group, so it edits this list instead.
// It resets when the dev server reloads.
let devGroup: AccessGroup | null = null;

export function usesDevGroup(env: Env): boolean {
  return !!env.DEV_USER_EMAIL && !env.CF_API_TOKEN;
}

async function cloudflare<T>(env: Env, method: string, path: string, body?: unknown): Promise<T> {
  if (!env.CF_API_TOKEN || !env.CF_ACCOUNT_ID) {
    throw new NotConfiguredError(NOT_SET_UP);
  }
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/access/${path}`,
    {
      method,
      headers: { authorization: `Bearer ${env.CF_API_TOKEN}`, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  );
  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    result?: T;
    errors?: unknown;
  } | null;
  if (!res.ok || !data?.success) {
    throw new Error(`Cloudflare ${method} ${path} failed (${res.status}): ${JSON.stringify(data?.errors)}`);
  }
  return data.result as T;
}

/** The rule group that lists the housemates. */
function housematesGroup(env: Env): string {
  if (!env.ACCESS_GROUP_ID && !usesDevGroup(env)) throw new NotConfiguredError(NOT_SET_UP);
  return env.ACCESS_GROUP_ID ?? '';
}

export async function readGroup(env: Env, id: string): Promise<AccessGroup> {
  if (usesDevGroup(env)) {
    devGroup ??= {
      name: 'Housemates (dev)',
      include: [...adminEmails(env), 'alex@example.com', 'sam@example.com'].map(emailRule),
    };
    return devGroup;
  }
  return cloudflare<AccessGroup>(env, 'GET', `groups/${id}`);
}

export async function writeInclude(env: Env, id: string, group: AccessGroup, include: Rule[]): Promise<void> {
  // PUT replaces the whole group, so send back everything we aren't changing.
  const { name, exclude = [], require = [], is_default } = group;
  const next: AccessGroup = { name, include, exclude, require, is_default };
  if (usesDevGroup(env)) devGroup = next;
  else await cloudflare(env, 'PUT', `groups/${id}`, next);
}

export const emailRule = (email: string): Rule => ({ email: { email } });

/** The address in an "Emails" rule; null for any other kind of rule. */
function ruleEmail(rule: Rule): string | null {
  const email = (rule['email'] as { email?: unknown } | undefined)?.email;
  return typeof email === 'string' ? normalizeEmail(email) : null;
}

function toHousemates(env: Env, include: Rule[]): Housemate[] {
  const emails = new Set(include.map(ruleEmail).filter((e): e is string => e !== null));
  return [...emails].sort().map((email) => ({ email, admin: isAdmin(env, email) }));
}

export async function listHousemates(env: Env): Promise<Housemate[]> {
  return toHousemates(env, (await readGroup(env, housematesGroup(env))).include);
}

export async function addHousemate(env: Env, email: string): Promise<Housemate[]> {
  const id = housematesGroup(env);
  const group = await readGroup(env, id);
  if (group.include.some((r) => ruleEmail(r) === email)) return toHousemates(env, group.include);
  const include = [...group.include, emailRule(email)];
  await writeInclude(env, id, group, include);
  return toHousemates(env, include);
}

export async function removeHousemate(env: Env, email: string): Promise<Housemate[]> {
  const id = housematesGroup(env);
  const group = await readGroup(env, id);
  const include = group.include.filter((r) => ruleEmail(r) !== email);
  if (include.length !== group.include.length) await writeInclude(env, id, group, include);
  return toHousemates(env, include);
}

/** Ends someone's current sessions. Returns false if Cloudflare refused. */
export async function signOut(env: Env, email: string): Promise<boolean> {
  if (usesDevGroup(env)) return true;
  try {
    await cloudflare(env, 'POST', 'organizations/revoke_user', { email });
    return true;
  } catch (e) {
    console.error('Could not revoke sessions', e);
    return false;
  }
}
