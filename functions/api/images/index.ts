import type { UploadedImage } from '../../../src/shared/images';
import { json, type Handler } from '../../../server/env';
import { imageUrl } from '../../../server/images';
import { readImage, storeUpload } from '../../../server/uploads';

// The request body is the image file itself.
export const onRequestPost: Handler = async ({ env, request, data }) => {
  const upload = await readImage(request);
  if (upload instanceof Response) return upload;
  await storeUpload(env, data.email, upload);
  const uploaded: UploadedImage = { url: imageUrl(upload.key) };
  return json(uploaded, 201);
};
