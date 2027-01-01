// Shared between the browser app and the Pages Functions API.

export interface Housemate {
  email: string;
  /** Admins manage this list. They are set in Cloudflare, not on the site. */
  admin: boolean;
}

/** Someone who's removed from the house becomes a guest. */
export interface RemoveHousemateResult {
  housemates: Housemate[];
  /** False if Cloudflare hasn't been told yet that they may sign in as a guest. */
  guestReady: boolean;
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const isValidEmail = (email: string) =>
  email.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email);
