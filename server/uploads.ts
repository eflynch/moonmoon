import { AUDIO_TOO_BIG, AUDIO_TYPES, MAX_AUDIO_BYTES, UNSUPPORTED_AUDIO } from '../src/shared/audio';
import { IMAGE_TOO_BIG, IMAGE_TYPES, MAX_IMAGE_BYTES, UNSUPPORTED_IMAGE } from '../src/shared/images';
import { sniffAudio } from './audio';
import { error, type Env } from './env';
import { encodeName } from './files';
import { sniffImageType } from './images';

export interface Upload {
  key: string;
  bytes: ArrayBuffer;
  contentType: string;
  /** What the uploader called it; only for songs. */
  name?: string;
}

/** Reads the request's body, which is the image file itself. Returns the error to send if it won't do. */
export async function readImage(request: Request): Promise<Upload | Response> {
  // Requiring an image content type also makes browsers preflight (and so
  // block) uploads attempted from other sites.
  if (!request.headers.get('content-type')?.startsWith('image/')) return error(415, UNSUPPORTED_IMAGE);
  if (Number(request.headers.get('content-length')) > MAX_IMAGE_BYTES) return error(413, IMAGE_TOO_BIG);
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > MAX_IMAGE_BYTES) return error(413, IMAGE_TOO_BIG);
  const contentType = sniffImageType(bytes);
  if (!contentType) return error(415, UNSUPPORTED_IMAGE);
  return { key: `${crypto.randomUUID()}.${IMAGE_TYPES[contentType]}`, bytes, contentType };
}

/** The same for songs. They share the images' bucket. */
export async function readSong(request: Request): Promise<Upload | Response> {
  // As for images, requiring this type blocks uploads attempted from other sites.
  if (!request.headers.get('content-type')?.startsWith('audio/')) return error(415, UNSUPPORTED_AUDIO);
  if (Number(request.headers.get('content-length')) > MAX_AUDIO_BYTES) return error(413, AUDIO_TOO_BIG);
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > MAX_AUDIO_BYTES) return error(413, AUDIO_TOO_BIG);
  const extension = sniffAudio(bytes);
  if (!extension) return error(415, UNSUPPORTED_AUDIO);
  const name = new URL(request.url).searchParams.get('name') ?? '';
  return { key: `${crypto.randomUUID()}.${extension}`, bytes, contentType: AUDIO_TYPES[extension], name };
}

export async function storeUpload(env: Env, email: string, { key, bytes, contentType, name }: Upload): Promise<void> {
  await env.IMAGES.put(key, bytes, {
    httpMetadata: { contentType },
    // The name is only for telling songs apart in the Files list.
    customMetadata: { uploadedBy: email, ...(name !== undefined && { name: encodeName(name) }) },
  });
}
