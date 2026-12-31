import { error, json, type Handler } from '../../../server/env';
import { getSpace } from '../../../server/spaces';

export const onRequestGet: Handler = async ({ env, params }) => {
  const space = await getSpace(env.DB, String(params.slug));
  return space ? json(space) : error(404, 'No such page');
};
