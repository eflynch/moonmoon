import { isValidSlug } from '../../../../src/shared/wiki';
import { error, json, type Handler } from '../../../../server/env';
import { setPagePublic } from '../../../../server/wiki';

// Separate from saving, so editing a page never changes who can see it.
export const onRequestPut: Handler = async ({ env, params, request, data }) => {
  const slug = String(params.slug);
  if (!isValidSlug(slug)) return error(400, 'Invalid page name');
  const input = (await request.json().catch(() => null)) as { isPublic?: unknown } | null;
  if (typeof input?.isPublic !== 'boolean') return error(400, 'isPublic must be true or false');
  if (!(await setPagePublic(env.DB, slug, input.isPublic))) return error(404, 'No such page');
  console.log(`${data.email} made page ${slug} ${input.isPublic ? 'public' : 'private'}`);
  return json({ ok: true });
};
