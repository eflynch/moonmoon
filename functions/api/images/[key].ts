import { error, json, type Handler } from '../../../server/env';
import { imageHeaders, isValidImageKey } from '../../../server/images';

export const onRequestGet: Handler = async ({ env, params, request }) => {
  const key = String(params.key);
  const image = isValidImageKey(key) ? await env.IMAGES.get(key, { onlyIf: request.headers }) : null;
  if (!image) return error(404, 'No such image');
  // Without a body, the browser's copy (If-None-Match) is still good.
  const body = 'body' in image ? (image as R2ObjectBody).body : null;
  return new Response(body, {
    status: body ? 200 : 304,
    headers: imageHeaders(image),
  });
};

// Permanent: unlike page text, images have no history.
export const onRequestDelete: Handler = async ({ env, params }) => {
  const key = String(params.key);
  if (!isValidImageKey(key)) return error(404, 'No such image');
  await env.IMAGES.delete(key);
  return json({ ok: true });
};
