import { audioUrl } from '../../../src/shared/audio';
import { json, type Handler } from '../../../server/env';
import { readSong, storeUpload } from '../../../server/uploads';

// The request body is the song file itself.
export const onRequestPost: Handler = async ({ env, request, data }) => {
  const upload = await readSong(request);
  if (upload instanceof Response) return upload;
  await storeUpload(env, data.email, upload);
  return json({ url: audioUrl(upload.key) }, 201);
};
