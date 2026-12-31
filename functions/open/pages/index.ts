import { json, type Handler } from '../../../server/env';
import { listPublicPages } from '../../../server/public-pages';

export const onRequestGet: Handler = async ({ env }) => json(await listPublicPages(env.DB));
