import { error, json, type Handler } from '../../../../server/env';
import { getPublicSpace } from '../../../../server/spaces';

// Private and missing pages look the same from outside.
export const onRequestGet: Handler = async ({ env, params }) => {
  const space = await getPublicSpace(env.DB, String(params.slug));
  return space ? json(space) : error(404, 'No such page');
};
