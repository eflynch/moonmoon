import { error, json, type Handler } from '../../../../server/env';
import { getPublicPage } from '../../../../server/public-pages';

// Private and missing pages look the same from outside.
export const onRequestGet: Handler = async ({ env, params }) => {
  const page = await getPublicPage(env.DB, String(params.slug));
  return page ? json(page) : error(404, 'No such page');
};
