// Shared between the browser app and the Pages Functions API.

export const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
export const UNSUPPORTED_AUDIO = 'Only MP3 and M4A files can be added';
export const AUDIO_TOO_BIG = `Songs can be at most ${MAX_AUDIO_BYTES / 1024 / 1024} MB`;

/** Accepted types by the extension each is stored under. */
export const AUDIO_TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4' };
export type AudioExtension = keyof typeof AUDIO_TYPES;

export const audioUrl = (key: string) => `/api/audio/${key}`;

/** "/api/audio/….mp3" or .m4a -> its key; null for anything else. */
export const audioKey = (url: string) => /^\/api\/audio\/([0-9a-f-]{36}\.(?:mp3|m4a))$/.exec(url)?.[1] ?? null;
