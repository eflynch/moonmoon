// Shared between the browser app and the Pages Functions API.

import { audioKey } from './audio';

export const COLOR_KEYS = ['background', 'tile', 'text', 'link', 'bar', 'highlight'] as const;

/**
 * "#rrggbb" colours. Narrow tiles get `bar` title bars and wide ones get
 * `highlight`, like the blue and orange of old MySpace.
 */
export type SpaceColors = Record<typeof COLOR_KEYS[number], string>;

/** How many sixths of the page a tile takes up. */
export const TILE_WIDTHS = [2, 3, 4, 6] as const;
export type TileWidth = typeof TILE_WIDTHS[number];

export interface Song {
  /** An uploaded MP3 or M4A. */
  url: string;
  title: string;
}

export interface Tile {
  id: string;
  /** profile: photo and mood. friends: other people's spaces. image: one picture. music: songs to play. text: whatever `body` says. */
  kind: 'profile' | 'friends' | 'image' | 'music' | 'text';
  width: TileWidth;
  title: string;
  /** Markdown; only for text tiles. */
  body: string;
  /** Only for image tiles. */
  image?: string;
  /** In playing order; only for music tiles. */
  songs?: Song[];
}

/** What the public site gets. Never add the owner's email here. */
export interface PublicSpaceSummary {
  /** The owner's username, as an address. */
  slug: string;
  /** Whatever they want to be called on their page; not necessarily their username. */
  name: string;
  mood: string;
  photo: string;
  colors: SpaceColors;
  updatedAt: string;
  /** Whether they live here, rather than being a guest. */
  isHousemate: boolean;
}

export interface PublicSpace extends PublicSpaceSummary {
  backdrop: string;
  tiles: Tile[];
}

/** What housemates get. */
export interface SpaceSummary extends PublicSpaceSummary {
  email: string;
  isPublic: boolean;
}

export type Space = SpaceSummary & PublicSpace;

export type SaveSpaceRequest = Omit<Space, 'email' | 'slug' | 'updatedAt' | 'isHousemate'>;

export const MAX_SPACE_NAME_LENGTH = 60;
export const MAX_MOOD_LENGTH = 140;
export const MAX_TILE_TITLE_LENGTH = 80;
export const MAX_TILES = 30;
export const MAX_SONGS = 20;
export const MAX_SONG_TITLE_LENGTH = 100;
/** For all of a space's tiles together. */
export const MAX_SPACE_BODY_LENGTH = 50_000;

/** Where anyone can see a public space. */
export const spacePath = (slug: string) => `/space/${slug}`;
/** Where housemates can see any space. */
export const houseSpacePath = (slug: string) => `/house/spaces/${slug}`;

const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
// Only images uploaded here, so pages can't make visitors load things from other sites.
const isImage = (v: unknown): v is string =>
  v === '' || (typeof v === 'string' && /^\/api\/images\/[0-9a-f-]{36}\.(?:jpg|png|gif|webp)$/.test(v));

const TILE_KINDS: Tile['kind'][] = ['profile', 'friends', 'image', 'music', 'text'];

function validateTile(input: unknown): Tile | string {
  const { id, kind, width, title, body, image, songs } = (input ?? {}) as Record<string, unknown>;
  if (typeof id !== 'string' || !/^[\w-]{1,40}$/.test(id)) return 'A tile has a bad id';
  if (!TILE_KINDS.includes(kind as Tile['kind'])) return 'A tile has an unknown kind';
  if (!TILE_WIDTHS.includes(width as TileWidth)) return 'A tile has an unknown width';
  if (typeof title !== 'string' || typeof body !== 'string') return 'A tile is missing its text';
  if (title.length > MAX_TILE_TITLE_LENGTH) return 'A tile’s title is too long';
  const tile: Tile = {
    id,
    kind: kind as Tile['kind'],
    width: width as TileWidth,
    title: title.trim(),
    body: kind === 'text' ? body : '',
  };
  if (kind === 'music') {
    if (!Array.isArray(songs)) return 'Expected a list of songs';
    if (songs.length > MAX_SONGS) return `A tile can have at most ${MAX_SONGS} songs`;
    const cleanSongs: Song[] = [];
    for (const song of songs) {
      const { url, title } = (song ?? {}) as Record<string, unknown>;
      if (typeof url !== 'string' || !audioKey(url)) return 'Songs must be uploaded here';
      if (typeof title !== 'string' || !title.trim()) return 'Every song needs a title';
      if (title.length > MAX_SONG_TITLE_LENGTH) return 'A song’s title is too long';
      cleanSongs.push({ url, title: title.trim() });
    }
    return { ...tile, songs: cleanSongs };
  }
  if (kind !== 'image') return tile;
  if (!isImage(image)) return 'Pictures must be uploaded here';
  return { ...tile, image };
}

/** Returns the cleaned-up request, or what's wrong with it. */
export function validateSpace(input: unknown): SaveSpaceRequest | string {
  if (typeof input !== 'object' || input === null) return 'Expected a JSON object';
  const { name, mood, photo, backdrop, colors, tiles, isPublic } = input as Record<string, unknown>;
  if (typeof name !== 'string' || !name.trim()) return 'Your page needs a name';
  if (name.length > MAX_SPACE_NAME_LENGTH) return 'That name is too long';
  if (typeof mood !== 'string') return 'Mood must be a string';
  if (mood.length > MAX_MOOD_LENGTH) return 'That mood is too long';
  if (!isImage(photo) || !isImage(backdrop)) return 'Pictures must be uploaded here';

  const given = (colors ?? {}) as Record<string, unknown>;
  if (!COLOR_KEYS.every((k) => isColor(given[k]))) return 'Colours must look like #6699cc';
  const cleanColors = Object.fromEntries(COLOR_KEYS.map((k) => [k, given[k]])) as SpaceColors;

  if (!Array.isArray(tiles)) return 'Expected a list of tiles';
  if (tiles.length > MAX_TILES) return `A page can have at most ${MAX_TILES} tiles`;
  const cleanTiles: Tile[] = [];
  for (const t of tiles) {
    const tile = validateTile(t);
    if (typeof tile === 'string') return tile;
    if (cleanTiles.some((o) => o.id === tile.id)) return 'Two tiles have the same id';
    cleanTiles.push(tile);
  }
  if (cleanTiles.reduce((n, t) => n + t.body.length, 0) > MAX_SPACE_BODY_LENGTH) return 'Your page is too long';

  // Publishing has to be explicit, so don't guess from truthy values.
  if (typeof isPublic !== 'boolean') return 'isPublic must be true or false';
  return {
    name: name.trim(),
    mood: mood.trim(),
    photo,
    backdrop,
    colors: cleanColors,
    tiles: cleanTiles,
    isPublic,
  };
}
