import { error, json, type Handler } from '../../../server/env';
import { forgetGuestUpload } from '../../../server/guest-files';
import { fileKind } from '../../../server/files';

// Permanent: unlike page text, files have no history.
export const onRequestDelete: Handler = async ({ env, params, data }) => {
  const key = String(params.key);
  if (!fileKind(key)) return error(404, 'No such file');
  await env.IMAGES.delete(key);
  await forgetGuestUpload(env.DB, key); // in case it was a guest's: gives them the room back
  console.log(`${data.email} deleted file ${key}`);
  return json({ ok: true });
};
