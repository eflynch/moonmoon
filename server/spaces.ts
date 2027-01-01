import type { PublicSpace, PublicSpaceSummary, SaveSpaceRequest, Space, SpaceSummary, Tile } from '../src/shared/spaces';
import { usernameSlug } from '../src/shared/usernames';
import { audioUrl } from '../src/shared/audio';
import { imageKeysIn, publicImageUrls } from './images';
import { publicLinks, publicLinkTargets } from './public-links';
import { emailFromSlug } from './usernames';

interface SummaryRow {
  email: string;
  username: string;
  name: string;
  mood: string;
  photo: string;
  colors: string;
  is_public: number;
  is_housemate: number;
  updated_at: string;
}

interface SpaceRow extends SummaryRow {
  backdrop: string;
  tiles: string;
}

const NOT_A_GUEST = 'email NOT IN (SELECT email FROM guests)';
const SUMMARY_COLUMNS =
  `email, username, name, mood, photo, colors, is_public, spaces.updated_at, ${NOT_A_GUEST} AS is_housemate`;
// Nobody can make a space without a username, so this leaves none out.
const FROM = 'FROM spaces JOIN usernames USING (email)';

// A guest's space is nobody else's business until they publish it.
const HOUSE_MAY_SEE = `(is_public = 1 OR ${NOT_A_GUEST})`;

const toSummary = (r: SummaryRow): SpaceSummary => ({
  slug: usernameSlug(r.username),
  name: r.name,
  mood: r.mood,
  photo: r.photo,
  colors: JSON.parse(r.colors),
  updatedAt: r.updated_at,
  isHousemate: r.is_housemate === 1,
  email: r.email,
  isPublic: r.is_public === 1,
});

const toSpace = (r: SpaceRow): Space => ({ ...toSummary(r), backdrop: r.backdrop, tiles: JSON.parse(r.tiles) });

/** Every space housemates may see. */
export async function listSpaces(db: D1Database): Promise<SpaceSummary[]> {
  const { results } = await db
    .prepare(`SELECT ${SUMMARY_COLUMNS} ${FROM} WHERE ${HOUSE_MAY_SEE} ORDER BY name COLLATE NOCASE`)
    .all<SummaryRow>();
  return results.map(toSummary);
}

/** A space, if housemates may see it. */
export async function getSpace(db: D1Database, slug: string): Promise<Space | null> {
  const email = await emailFromSlug(db, slug);
  const row = email === null ? null : await getRow(db, email, HOUSE_MAY_SEE);
  return row && toSpace(row);
}

const getRow = (db: D1Database, email: string, condition = '1') =>
  db
    .prepare(`SELECT ${SUMMARY_COLUMNS}, backdrop, tiles ${FROM} WHERE email = ? AND ${condition}`)
    .bind(email)
    .first<SpaceRow>();

export async function getSpaceOf(db: D1Database, email: string): Promise<Space | null> {
  const row = await getRow(db, email);
  return row && toSpace(row);
}

/** Creates or replaces someone's own space. Returns null if they have no username yet. */
export async function saveSpace(
  db: D1Database,
  email: string,
  s: SaveSpaceRequest,
  now = new Date().toISOString(),
): Promise<Space | null> {
  const user = await db.prepare('SELECT username FROM usernames WHERE email = ?').bind(email).first<{ username: string }>();
  if (!user || !usernameSlug(user.username)) return null;
  await db
    .prepare(
      `INSERT INTO spaces (email, name, mood, photo, backdrop, colors, tiles, is_public, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (email) DO UPDATE SET
         name = excluded.name, mood = excluded.mood, photo = excluded.photo,
         backdrop = excluded.backdrop, colors = excluded.colors, tiles = excluded.tiles,
         is_public = excluded.is_public, updated_at = excluded.updated_at`,
    )
    .bind(
      email, s.name, s.mood, s.photo, s.backdrop,
      JSON.stringify(s.colors), JSON.stringify(s.tiles), s.isPublic ? 1 : 0, now,
    )
    .run();
  return getSpaceOf(db, email);
}

/** Takes someone's space off the public site, keeping its contents. */
export async function unpublishSpace(db: D1Database, email: string): Promise<void> {
  await db.prepare('UPDATE spaces SET is_public = 0 WHERE email = ?').bind(email).run();
}

const openPath = (slug: string) => `/open/spaces/${slug}`;

// Lists each field on purpose, so new private ones can't slip out.
const toPublicSummary = (r: SummaryRow): PublicSpaceSummary => ({
  slug: usernameSlug(r.username),
  name: r.name,
  mood: r.mood,
  photo: publicImageUrls(r.photo, openPath(usernameSlug(r.username))),
  colors: JSON.parse(r.colors),
  updatedAt: r.updated_at,
  isHousemate: r.is_housemate === 1,
});

export async function listPublicSpaces(db: D1Database): Promise<PublicSpaceSummary[]> {
  const { results } = await db
    .prepare(`SELECT ${SUMMARY_COLUMNS} ${FROM} WHERE is_public = 1 ORDER BY name COLLATE NOCASE`)
    .all<SummaryRow>();
  return results.map(toPublicSummary);
}

async function getPublicRow(db: D1Database, slug: string): Promise<SpaceRow | null> {
  const email = await emailFromSlug(db, slug);
  const row = email === null ? null : await getRow(db, email);
  return row?.is_public === 1 ? row : null;
}

export async function getPublicSpace(db: D1Database, slug: string): Promise<PublicSpace | null> {
  const row = await getPublicRow(db, slug);
  if (!row) return null;
  const targets = await publicLinkTargets(db);
  const tiles: Tile[] = JSON.parse(publicImageUrls(row.tiles, openPath(slug)));
  return {
    ...toPublicSummary(row),
    backdrop: publicImageUrls(row.backdrop, openPath(slug)),
    tiles: tiles.map((t) => ({
      ...t,
      body: publicLinks(t.body, targets),
      // Visitors shouldn't learn who has a private space.
      ...(t.friends && { friends: t.friends.filter((slug) => targets.spaces.has(slug)) }),
      ...(t.songs && {
        songs: t.songs.map((s) => ({ ...s, url: s.url.replace(/^\/api\//, `${openPath(slug)}/`) })),
      }),
    })),
  };
}

/** Whether an image is on a public space, and so may be shown to anyone. */
export async function isPublicImage(db: D1Database, slug: string, key: string): Promise<boolean> {
  const row = await getPublicRow(db, slug);
  return !!row && imageKeysIn(`${row.photo} ${row.backdrop} ${row.tiles}`).has(key);
}

/** Whether a song is on a public space, and so may be played by anyone. */
export async function isPublicSong(db: D1Database, slug: string, key: string): Promise<boolean> {
  const row = await getPublicRow(db, slug);
  return !!row && (JSON.parse(row.tiles) as Tile[]).some((t) => t.songs?.some((s) => s.url === audioUrl(key)));
}
