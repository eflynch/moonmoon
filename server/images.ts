import { error, type Env } from './env';

const KEY_RE = /^[0-9a-f-]{36}\.(?:jpg|png|gif|webp)$/;

export const isValidImageKey = (key: string) => KEY_RE.test(key);

/** Works out the image type from the file's first bytes, rather than trusting the client's label. */
export function sniffImageType(buffer: ArrayBuffer): string | null {
  const head = String.fromCharCode(...new Uint8Array(buffer.slice(0, 12)));
  if (head.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  if (head.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png';
  if (head.startsWith('GIF87a') || head.startsWith('GIF89a')) return 'image/gif';
  if (head.startsWith('RIFF') && head.slice(8) === 'WEBP') return 'image/webp';
  return null;
}

export const imageHeaders = (image: R2Object) => ({
  'content-type': image.httpMetadata?.contentType ?? 'application/octet-stream',
  'x-content-type-options': 'nosniff',
  // Browsers may keep a copy but must check back, so deleted images disappear.
  'cache-control': 'private, no-cache',
  etag: image.httpEtag,
});

/** Sends an image to someone who's signed in. Check first that they may see it. */
export async function sendImage(env: Env, request: Request, key: string): Promise<Response> {
  const image = isValidImageKey(key) ? await env.IMAGES.get(key, { onlyIf: request.headers }) : null;
  if (!image) return error(404, 'No such image');
  // Without a body, the browser's copy (If-None-Match) is still good.
  const body = 'body' in image ? (image as R2ObjectBody).body : null;
  return new Response(body, {
    status: body ? 200 : 304,
    headers: imageHeaders(image),
  });
}

export const imageUrl = (key: string) => `/api/images/${key}`;

/** The keys of all uploaded images that some page text refers to. */
export function imageKeysIn(body: string): Set<string> {
  return new Set(Array.from(body.matchAll(/\/api\/images\/([0-9a-f-]{36}\.[a-z]+)/g), (m) => m[1]));
}

/**
 * /api/images needs a sign-in, so public pages load their images from an
 * address under /open instead: `base` is the page's own.
 */
export const publicImageUrls = (text: string, base: string) =>
  text.replace(/\/api\/images\/(?=[0-9a-f-]{36}\.[a-z]+)/g, `${base}/images/`);
