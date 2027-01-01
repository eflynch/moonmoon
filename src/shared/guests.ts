// Shared between the browser app and the Pages Functions API.

export const MAX_GUEST_BYTES = 200 * 1024 * 1024;
export const GUEST_STORAGE_FULL =
  `You’ve used all your ${MAX_GUEST_BYTES / 1024 / 1024} MB. Remove some pictures or songs and save. ` +
  'Anything you uploaded in the last hour still counts until you save again later';

/** Including those who haven't signed in yet. Cloudflare's free plan has 50 seats, which housemates need too. */
export const MAX_GUESTS = 30;

/** Everyone gets one invite ever. */
export interface InviteStatus {
  /** Null while they still have it. It can be cancelled while pending, that is until the person signs in. */
  invite: { email: string; pending: boolean } | null;
  /** Whether there's no room for another guest. */
  full: boolean;
}

/** A guest, as admins see them. */
export interface GuestInfo {
  email: string;
  /** Null for people who moved out of the house. */
  invitedBy: string | null;
  /** Whether they've ever signed in. */
  seen: boolean;
  /** Removed guests can't sign in, but can be restored. */
  removed: boolean;
  /** Where their space is; null unless it's public. */
  publicSpace: string | null;
}

/** What admins can do to a guest. */
export const GUEST_ACTIONS = ['remove', 'restore', 'unpublish'] as const;
export type GuestAction = typeof GUEST_ACTIONS[number];

/** Who a guest is, to themselves. */
export interface GuestMe {
  email: string;
  /** Empty until they pick one. */
  username: string;
}

/** Where a guest sees their own space. */
export const GUEST_HOME = '/myspace';

// Spaces are stored with /api addresses for their files, which guests can't load. They get /guest-api ones instead.
export const toGuestUrls = (text: string) =>
  text.replace(/\/api\/(images|audio)\/(?=[0-9a-f-]{36}\.)/g, '/guest-api/$1/');
const fromGuestUrls = (text: string) =>
  text.replace(/\/guest-api\/(images|audio)\/(?=[0-9a-f-]{36}\.)/g, '/api/$1/');

/** Puts a space from a guest's editor back to how spaces are stored. */
export const storedSpace = <T>(space: T): T => JSON.parse(fromGuestUrls(JSON.stringify(space))) as T;
