import { error, type Env } from './env';
import { imageHeaders } from './images';
import { stripJpegMetadata } from './jpeg';

/** Sends an uploaded image to anyone. Check that it's on something public first. */
export async function publicImage(env: Env, request: Request, key: string): Promise<Response> {
  const image = await env.IMAGES.get(key, { onlyIf: request.headers });
  if (!image) return error(404, 'No such image');
  const headers = imageHeaders(image);
  if (!('body' in image)) return new Response(null, { status: 304, headers });
  const object = image as R2ObjectBody;
  if (object.httpMetadata?.contentType !== 'image/jpeg') return new Response(object.body, { headers });

  const stripped = stripJpegMetadata(await object.arrayBuffer());
  if (!stripped) {
    console.error(`Could not strip metadata from ${key}`);
    return error(404, 'No such image');
  }
  return new Response(stripped, { headers });
}
