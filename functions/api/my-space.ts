import { validateSpace } from '../../src/shared/spaces';
import { deleteDroppedSongs } from '../../server/audio';
import { error, json, type Handler } from '../../server/env';
import { getSpaceOf, saveSpace } from '../../server/spaces';

// Whose space it is comes from the sign-in, never the request.
export const onRequestGet: Handler = async ({ env, data }) => json(await getSpaceOf(env.DB, data.email));

export const onRequestPut: Handler = async ({ env, request, data }) => {
  const req = validateSpace(await request.json().catch(() => null));
  if (typeof req === 'string') return error(400, req);
  const before = await getSpaceOf(env.DB, data.email);
  const space = await saveSpace(env.DB, data.email, req);
  if (!space) return error(400, 'Pick a username first');
  if (before) await deleteDroppedSongs(env, before.tiles, space.tiles);
  return json(space);
};
