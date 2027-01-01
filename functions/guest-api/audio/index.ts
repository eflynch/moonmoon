import { audioUrl } from '../../../src/shared/audio';
import { toGuestUrls } from '../../../src/shared/guests';
import { json, type Handler } from '../../../server/env';
import { storeGuestUpload } from '../../../server/guest-files';
import { readSong } from '../../../server/uploads';

export const onRequestPost: Handler = async ({ env, request, data }) => {
  const upload = await readSong(request);
  if (upload instanceof Response) return upload;
  const problem = await storeGuestUpload(env, data.email, upload);
  return problem ?? json({ url: toGuestUrls(audioUrl(upload.key)) }, 201);
};
