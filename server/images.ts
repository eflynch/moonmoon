import type { ImageInfo } from '../src/shared/images';
import { houseSpacePath } from '../src/shared/spaces';
import { usernameSlug } from '../src/shared/usernames';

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

/** Every uploaded image, newest first, with the wiki pages and housemates' spaces that use it. */
export async function listImages(bucket: R2Bucket, db: D1Database): Promise<ImageInfo[]> {
  type Row = { name: string; title: string; body: string };
  const [pages, spaces] = await db.batch<Row>([
    db.prepare("SELECT slug AS name, title, body FROM pages WHERE body LIKE '%/api/images/%' ORDER BY title"),
    db.prepare(
      `SELECT username AS name, name AS title, photo || ' ' || backdrop || ' ' || tiles AS body
       FROM spaces JOIN usernames USING (email) ORDER BY title`,
    ),
  ]);
  const users = [
    ...pages.results.map((p) => ({ ...p, path: `/house/wiki/${p.name}` })),
    ...spaces.results.map((s) => ({ ...s, path: houseSpacePath(usernameSlug(s.name)) })),
  ];
  const usedOn = new Map<string, ImageInfo['usedOn']>();
  for (const { path, title, body } of users) {
    for (const key of imageKeysIn(body)) {
      usedOn.set(key, [...(usedOn.get(key) ?? []), { path, title }]);
    }
  }

  const images: ImageInfo[] = [];
  let cursor: string | undefined;
  do {
    const list = await bucket.list({ cursor, include: ['customMetadata'] });
    for (const o of list.objects) {
      if (!isValidImageKey(o.key)) continue; // songs are in here too
      images.push({
        key: o.key,
        url: imageUrl(o.key),
        size: o.size,
        uploadedAt: o.uploaded.toISOString(),
        uploadedBy: o.customMetadata?.uploadedBy ?? null,
        usedOn: usedOn.get(o.key) ?? [],
      });
    }
    cursor = list.truncated ? list.cursor : undefined;
  } while (cursor);
  return images.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}
