import type { CalendarResponse } from '../shared/calendar';
import type { FileInfo } from '../shared/files';
import type { GuestAction, GuestInfo, GuestMe, InviteStatus } from '../shared/guests';
import type { Housemate, RemoveHousemateResult } from '../shared/housemates';
import type { UploadedImage } from '../shared/images';
import type { HouseLink } from '../shared/links';
import type { PublicSpace, PublicSpaceSummary, SaveSpaceRequest, Space, SpaceSummary } from '../shared/spaces';
import type { Usernames } from '../shared/usernames';
import type {
  DeletedPage,
  Page,
  PageSummary,
  PublicPage,
  PublicPageSummary,
  Revision,
  RevisionSummary,
  SavePageRequest,
} from '../shared/wiki';

export class ApiError extends Error {
  constructor(public status: number, message: string, public body?: unknown) {
    super(message);
  }
}

/** Thrown by savePage when someone else saved the page first. */
export class ConflictError extends ApiError {
  constructor(public current: Page | null) {
    super(409, 'Someone else edited this page while you were editing');
  }
}

/** They're signed in, but not as someone who may use this. */
export const isForbidden = (e: unknown) => e instanceof ApiError && e.status === 403;
export const isSessionExpired = (e: unknown) => e instanceof ApiError && e.status === 401;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    // When the Access session has expired, Access answers with a redirect to
    // its login page. Don't follow it (it's cross-origin); treat it as 401.
    res = await fetch(path, { ...init, redirect: 'manual', credentials: 'same-origin' });
  } catch {
    throw new ApiError(0, "Couldn't reach the server. Check your connection.");
  }
  const body = res.type === 'opaqueredirect' ? null : await res.json().catch(() => null);
  // A 403 without a message of ours is from Access.
  const refused = res.status === 403 && !(body as { error?: string } | null)?.error;
  if (res.type === 'opaqueredirect' || res.status === 401 || refused) {
    throw new ApiError(401, 'Your session has expired.');
  }
  if (res.status === 409) throw new ConflictError((body as { current: Page | null })?.current);
  if (!res.ok) {
    const message = (body as { error?: string } | null)?.error ?? `Request failed (${res.status})`;
    throw new ApiError(res.status, message, body);
  }
  return body as T;
}

/** Turns "no such thing" into null. */
const orNull = <T>(result: Promise<T>): Promise<T | null> =>
  result.catch((e) => {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  });

const page = (slug: string) => `/api/pages/${encodeURIComponent(slug)}`;

const uploads = (base: string) => ({
  uploadImage: (file: Blob) =>
    request<UploadedImage>(`${base}/images`, {
      method: 'POST',
      headers: { 'content-type': file.type },
      body: file,
    }),
  uploadSong: (file: Blob, name: string) =>
    request<{ url: string }>(`${base}/audio?name=${encodeURIComponent(name)}`, {
      method: 'POST',
      // Any audio type will do: browsers disagree on M4A's, so the server looks at the file.
      headers: { 'content-type': 'audio/mpeg' },
      body: file,
    }),
});

const invites = (base: string) => ({
  getInvite: () => request<InviteStatus>(`${base}/invite`),
  sendInvite: (email: string) =>
    request<InviteStatus>(`${base}/invite`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email }),
    }),
  cancelInvite: () => request<InviteStatus>(`${base}/invite`, { method: 'DELETE' }),
});

export const api = {
  me: () => request<{ email: string; isAdmin: boolean; links: HouseLink[] }>('/api/me'),
  listHousemates: () => request<Housemate[]>('/api/housemates'),
  addHousemate: (email: string) =>
    request<Housemate[]>('/api/housemates', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email }),
    }),
  removeHousemate: (email: string) =>
    request<RemoveHousemateResult>(`/api/housemates/${encodeURIComponent(email)}`, { method: 'DELETE' }),
  listGuests: () => request<GuestInfo[]>('/api/guests'),
  changeGuest: (email: string, action: GuestAction) =>
    request<GuestInfo[]>(`/api/guests/${encodeURIComponent(email)}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action }),
    }),
  listPages: () => request<PageSummary[]>('/api/pages'),
  /** Resolves to null if the page doesn't exist yet. */
  getPage: (slug: string) => orNull(request<Page>(page(slug))),
  savePage: (slug: string, req: SavePageRequest) =>
    request<Page>(page(slug), {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req),
    }),
  listUsernames: () => request<Usernames>('/api/usernames'),
  setUsername: (username: string) =>
    request<Usernames>('/api/usernames', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username }),
    }),
  listSpaces: () => request<SpaceSummary[]>('/api/spaces'),
  getSpace: (slug: string) => orNull(request<Space>(`/api/spaces/${encodeURIComponent(slug)}`)),
  /** Your own space; null until you make one. */
  getMySpace: () => request<Space | null>('/api/my-space'),
  saveMySpace: (req: SaveSpaceRequest) =>
    request<Space>('/api/my-space', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req),
    }),
  setPagePublic: (slug: string, isPublic: boolean) =>
    request<{ ok: true }>(`${page(slug)}/public`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ isPublic }),
    }),
  // These need no sign-in.
  listPublicPages: () => request<PublicPageSummary[]>('/open/pages'),
  getPublicPage: (slug: string) => orNull(request<PublicPage>(`/open/pages/${encodeURIComponent(slug)}`)),
  listPublicSpaces: () => request<PublicSpaceSummary[]>('/open/spaces'),
  getPublicSpace: (slug: string) => orNull(request<PublicSpace>(`/open/spaces/${encodeURIComponent(slug)}`)),
  getCalendar: (from: Date, to: Date) =>
    request<CalendarResponse>(`/api/calendar?from=${from.toISOString()}&to=${to.toISOString()}`),
  listFiles: () => request<FileInfo[]>('/api/files'),
  deleteFile: (key: string) =>
    request<{ ok: true }>(`/api/files/${encodeURIComponent(key)}`, { method: 'DELETE' }),
  ...uploads('/api'),
  ...invites('/api'),
  /** The page's history is kept, so it can be restored. */
  deletePage: (slug: string) => request<{ ok: true }>(page(slug), { method: 'DELETE' }),
  listDeletedPages: () => request<DeletedPage[]>('/api/deleted-pages'),
  listRevisions: (slug: string) => request<RevisionSummary[]>(`${page(slug)}/revisions`),
  getRevision: (slug: string, id: number) => request<Revision>(`${page(slug)}/revisions/${id}`),
};

/** What guests use in place of the house's API. */
export const guestApi = {
  me: () => request<GuestMe>('/guest-api/me'),
  setUsername: (username: string) =>
    request<GuestMe>('/guest-api/me', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username }),
    }),
  /** Null until they make one. */
  getMySpace: () => request<Space | null>('/guest-api/my-space'),
  saveMySpace: (req: SaveSpaceRequest) =>
    request<Space>('/guest-api/my-space', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req),
    }),
  ...uploads('/guest-api'),
  ...invites('/guest-api'),
};
