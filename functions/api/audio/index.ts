import { AUDIO_TOO_BIG, audioUrl, MAX_AUDIO_BYTES, UNSUPPORTED_AUDIO } from '../../../src/shared/audio';
import { isMp3 } from '../../../server/audio';
import { error, json, type Handler } from '../../../server/env';

// The request body is the MP3 itself. Songs share the images' bucket.
export const onRequestPost: Handler = async ({ env, request, data }) => {
  // As for images, requiring this type blocks uploads attempted from other sites.
  if (!request.headers.get('content-type')?.startsWith('audio/')) return error(415, UNSUPPORTED_AUDIO);
  if (Number(request.headers.get('content-length')) > MAX_AUDIO_BYTES) return error(413, AUDIO_TOO_BIG);
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > MAX_AUDIO_BYTES) return error(413, AUDIO_TOO_BIG);
  if (!isMp3(bytes)) return error(415, UNSUPPORTED_AUDIO);

  const key = `${crypto.randomUUID()}.mp3`;
  await env.IMAGES.put(key, bytes, {
    httpMetadata: { contentType: 'audio/mpeg' },
    customMetadata: { uploadedBy: data.email },
  });
  return json({ url: audioUrl(key) }, 201);
};
