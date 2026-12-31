import { json, type Handler } from '../../../server/env';
import { listSpaces } from '../../../server/spaces';

export const onRequestGet: Handler = async ({ env }) => json(await listSpaces(env.DB));
