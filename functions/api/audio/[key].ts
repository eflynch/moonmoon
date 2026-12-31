import { sendAudio } from '../../../server/audio';
import type { Handler } from '../../../server/env';

export const onRequestGet: Handler = ({ env, params, request }) => sendAudio(env, request, String(params.key));
