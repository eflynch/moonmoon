import { error, type Handler } from '../../../../../server/env';
import { isValidImageKey } from '../../../../../server/images';
import { publicImage } from '../../../../../server/public-image';
import { isPublicPageImage } from '../../../../../server/public-pages';

/** Only serves images that are on this wiki page, and only while it's public. */
export const onRequestGet: Handler = async ({ env, params, request }) => {
  const key = String(params.key);
  if (!isValidImageKey(key) || !(await isPublicPageImage(env.DB, String(params.slug), key))) {
    return error(404, 'No such image');
  }
  return publicImage(env, request, key);
};
