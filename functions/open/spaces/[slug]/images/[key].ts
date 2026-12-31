import { error, type Handler } from '../../../../../server/env';
import { isValidImageKey } from '../../../../../server/images';
import { publicImage } from '../../../../../server/public-image';
import { isPublicImage } from '../../../../../server/spaces';

/** Only serves images that are on this space, and only while it's public. */
export const onRequestGet: Handler = async ({ env, params, request }) => {
  const key = String(params.key);
  if (!isValidImageKey(key) || !(await isPublicImage(env.DB, String(params.slug), key))) {
    return error(404, 'No such image');
  }
  return publicImage(env, request, key);
};
