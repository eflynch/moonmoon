import { json, type Handler } from '../../server/env';
import { changeUsername } from '../../server/username-request';
import { listUsernames } from '../../server/usernames';

export const onRequestGet: Handler = async ({ env }) => json(await listUsernames(env.DB));

// Sets your own username; whose it is comes from the sign-in, never the request.
export const onRequestPut: Handler = async ({ env, request, data }) => {
  const result = await changeUsername(env, request, data.email);
  return typeof result === 'string' ? json(await listUsernames(env.DB)) : result;
};
