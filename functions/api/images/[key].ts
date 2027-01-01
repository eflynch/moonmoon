import type { Handler } from '../../../server/env';
import { sendImage } from '../../../server/images';

export const onRequestGet: Handler = ({ env, params, request }) => sendImage(env, request, String(params.key));
