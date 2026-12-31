import { json, type Handler } from '../../../server/env';
import { listFiles } from '../../../server/files';

export const onRequestGet: Handler = async ({ env }) => json(await listFiles(env.IMAGES, env.DB));
