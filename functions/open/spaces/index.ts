import { json, type Handler } from '../../../server/env';
import { listPublicSpaces } from '../../../server/spaces';

export const onRequestGet: Handler = async ({ env }) => json(await listPublicSpaces(env.DB));
