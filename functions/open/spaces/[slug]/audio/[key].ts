import { sendAudio } from '../../../../../server/audio';
import { error, type Handler } from '../../../../../server/env';
import { isPublicSong } from '../../../../../server/spaces';

/** Only serves songs that are on this space, and only while it's public. */
export const onRequestGet: Handler = async ({ env, params, request }) => {
  const key = String(params.key);
  if (!(await isPublicSong(env.DB, String(params.slug), key))) return error(404, 'No such song');
  return sendAudio(env, request, key);
};
