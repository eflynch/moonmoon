import { sendAudio } from '../../../server/audio';
import { error, type Handler } from '../../../server/env';
import { ownsFiles } from '../../../server/guest-files';

/** Only a guest's own songs. Those on public spaces are under /open. */
export const onRequestGet: Handler = async ({ env, params, request, data }) => {
  const key = String(params.key);
  return (await ownsFiles(env.DB, data.email, [key])) ? sendAudio(env, request, key) : error(404, 'No such song');
};
