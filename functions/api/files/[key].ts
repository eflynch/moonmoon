import { error, json, type Handler } from '../../../server/env';
import { fileKind } from '../../../server/files';

// Permanent: unlike page text, files have no history.
export const onRequestDelete: Handler = async ({ env, params, data }) => {
  const key = String(params.key);
  if (!fileKind(key)) return error(404, 'No such file');
  await env.IMAGES.delete(key);
  console.log(`${data.email} deleted file ${key}`);
  return json({ ok: true });
};
