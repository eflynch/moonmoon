import { toGuestUrls } from '../../../src/shared/guests';
import type { UploadedImage } from '../../../src/shared/images';
import { json, type Handler } from '../../../server/env';
import { storeGuestUpload } from '../../../server/guest-files';
import { imageUrl } from '../../../server/images';
import { readImage } from '../../../server/uploads';

export const onRequestPost: Handler = async ({ env, request, data }) => {
  const upload = await readImage(request);
  if (upload instanceof Response) return upload;
  const problem = await storeGuestUpload(env, data.email, upload);
  if (problem) return problem;
  const uploaded: UploadedImage = { url: toGuestUrls(imageUrl(upload.key)) };
  return json(uploaded, 201);
};
