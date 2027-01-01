import { storedSpace, toGuestUrls } from '../../src/shared/guests';
import { validateSpace, type Space } from '../../src/shared/spaces';
import { deleteDroppedSongs } from '../../server/audio';
import { error, json, type Handler } from '../../server/env';
import { deleteUnusedUploads, ownsFilesOn } from '../../server/guest-files';
import { getSpaceOf, saveSpace } from '../../server/spaces';

const forGuest = (space: Space | null) => json(space && JSON.parse(toGuestUrls(JSON.stringify(space))));

// Whose space it is comes from the sign-in, never the request.
export const onRequestGet: Handler = async ({ env, data }) => forGuest(await getSpaceOf(env.DB, data.email));

export const onRequestPut: Handler = async ({ env, request, data }) => {
  const req = validateSpace(storedSpace(await request.json().catch(() => null)));
  if (typeof req === 'string') return error(400, req);
  if (!(await ownsFilesOn(env.DB, data.email, req))) {
    return error(400, 'One of the pictures or songs isn’t yours, or is gone. Upload it again');
  }
  const before = await getSpaceOf(env.DB, data.email);
  const space = await saveSpace(env.DB, data.email, req);
  if (!space) return error(400, 'Pick a username first');
  try {
    if (before) await deleteDroppedSongs(env, before.tiles, space.tiles);
    await deleteUnusedUploads(env, data.email);
  } catch (e) {
    console.error('Could not clean up after a save', e); // it's saved; the next save tries again
  }
  return forGuest(space);
};
