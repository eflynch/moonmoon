import type { GuestMe } from '../../src/shared/guests';
import { json, type Handler } from '../../server/env';
import { changeUsername } from '../../server/username-request';
import { getUsername } from '../../server/usernames';

export const onRequestGet: Handler = async ({ env, data }) => {
  const me: GuestMe = { email: data.email, username: await getUsername(env.DB, data.email) };
  return json(me);
};

/** Sets your username, the only thing here you can change. */
export const onRequestPut: Handler = async ({ env, request, data }) => {
  const username = await changeUsername(env, request, data.email);
  if (typeof username !== 'string') return username;
  const me: GuestMe = { email: data.email, username };
  return json(me);
};
