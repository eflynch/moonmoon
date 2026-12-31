import { AUDIO_TOO_BIG, AUDIO_TYPES, audioUrl, MAX_AUDIO_BYTES, UNSUPPORTED_AUDIO } from '../../../src/shared/audio';
import { sniffAudio } from '../../../server/audio';
import { error, json, type Handler } from '../../../server/env';
import { encodeName } from '../../../server/files';

// The request body is the song file itself. Songs share the images' bucket.
export const onRequestPost: Handler = async ({ env, request, data }) => {
  // As for images, requiring this type blocks uploads attempted from other sites.
  if (!request.headers.get('content-type')?.startsWith('audio/')) return error(415, UNSUPPORTED_AUDIO);
  if (Number(request.headers.get('content-length')) > MAX_AUDIO_BYTES) return error(413, AUDIO_TOO_BIG);
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > MAX_AUDIO_BYTES) return error(413, AUDIO_TOO_BIG);
  const extension = sniffAudio(bytes);
  if (!extension) return error(415, UNSUPPORTED_AUDIO);

  const key = `${crypto.randomUUID()}.${extension}`;
  await env.IMAGES.put(key, bytes, {
    httpMetadata: { contentType: AUDIO_TYPES[extension] },
    // The name is only for telling songs apart in the Files list.
    customMetadata: { uploadedBy: data.email, name: encodeName(new URL(request.url).searchParams.get('name') ?? '') },
  });
  return json({ url: audioUrl(key) }, 201);
};
