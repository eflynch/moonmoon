import { json, type Handler } from '../../../server/env';
import { listGuests } from '../../../server/guests';

export const onRequestGet: Handler = async ({ env }) => json(await listGuests(env.DB));
