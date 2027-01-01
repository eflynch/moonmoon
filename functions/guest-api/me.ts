import { json, type Handler } from '../../server/env';

export const onRequestGet: Handler = async ({ data }) => json({ email: data.email });
