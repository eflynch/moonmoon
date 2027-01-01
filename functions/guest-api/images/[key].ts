import { error, type Handler } from '../../../server/env';
import { ownsFiles } from '../../../server/guest-files';
import { sendImage } from '../../../server/images';

/** Only a guest's own images. Those on public spaces are under /open. */
export const onRequestGet: Handler = async ({ env, params, request, data }) => {
  const key = String(params.key);
  return (await ownsFiles(env.DB, data.email, [key])) ? sendImage(env, request, key) : error(404, 'No such image');
};
