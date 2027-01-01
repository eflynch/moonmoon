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

export interface WebLink {
  /** Always http or https. */
  url: string;
  title: string;
}

/** In place of a countdown's date. */
export const FULL_MOON = 'full-moon';

export interface Tile {
  id: string;
  /**
   * profile: photo and mood. friends: other people's spaces. image: one picture. music: songs to play. text: whatever
   * `body` says. countdown: days until `date`. moon: tonight's. marquee: scrolling `text`. links: to other sites.
   */
  kind: 'profile' | 'friends' | 'image' | 'music' | 'text' | 'countdown' | 'moon' | 'marquee' | 'links';
  width: TileWidth;
  title: string;
  /** Only for profile tiles, which are hidden rather than removed: the front page needs what's in them. */
  hidden?: boolean;
  /** Markdown; only for text tiles. */
  body: string;
  /** Only for image tiles. */
  image?: string;
  /** In playing order; only for music tiles. */
  songs?: Song[];
  /** Usernames, as addresses, of the friends to show; only for friends tiles. Without it they show whoever's first. */
  friends?: string[];
  /** "2027-01-31", FULL_MOON or empty; only for countdown tiles. The year means nothing if it's yearly. */
  date?: string;
  /** Whether the date comes round every year. */
  yearly?: boolean;
  /** Plain text; only for marquee tiles, as are its colours. Without those it has the space's. */
  text?: string;
  textColor?: string;
  fillColor?: string;
  /** In place of textColor. */
  rainbow?: boolean;
  /** Only for links tiles. */
  links?: WebLink[];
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
export const MAX_TOP_FRIENDS = 8;
export const MAX_MARQUEE_LENGTH = 200;
export const MAX_LINKS = 20;
export const MAX_LINK_TITLE_LENGTH = 80;
export const MAX_LINK_LENGTH = 500;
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

const TILE_KINDS: Tile['kind'][] = [
  'profile', 'friends', 'image', 'music', 'text', 'countdown', 'moon', 'marquee', 'links',
];

const isDate = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) &&
  new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

/** "example.com" -> "https://example.com/"; null for anything that isn't a web address. */
export function webAddress(input: string): string | null {
  const text = input.trim();
  try {
    // Putting https:// before things like "javascript:" turns them into nonsense that the checks below refuse.
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.hostname.includes('.') && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function validateLinks(input: unknown): WebLink[] | string {
  if (!Array.isArray(input)) return 'Expected a list of links';
  if (input.length > MAX_LINKS) return `A tile can have at most ${MAX_LINKS} links`;
  const links: WebLink[] = [];
  for (const link of input) {
    const { url, title } = (link ?? {}) as Record<string, unknown>;
    if (typeof url !== 'string' || typeof title !== 'string') return 'A link is missing its name or address';
    if (!url.trim() && !title.trim()) continue; // a row nobody filled in
    const address = webAddress(url);
    if (!address) return `“${(url.trim() || title.trim()).slice(0, 60)}” needs a web address, like example.com`;
    if (address.length > MAX_LINK_LENGTH || title.length > MAX_LINK_TITLE_LENGTH) return 'A link is too long';
    links.push({ url: address, title: title.trim() || address.replace(/^https?:\/\/|\/$/g, '').slice(0, MAX_LINK_TITLE_LENGTH) });
  }
  return links;
}

/** What the newer kinds of tile have of their own, or what's wrong with it. */
function validateExtras(kind: Tile['kind'], input: Record<string, unknown>): Partial<Tile> | string {
  const { hidden, friends, date, yearly, text, textColor, fillColor, rainbow, links } = input;
  if (kind === 'profile') return hidden === true ? { hidden } : {};
  if (kind === 'friends') {
    if (friends === undefined) return {};
    if (!Array.isArray(friends) || !friends.every((f) => typeof f === 'string' && /^[a-z0-9-]{1,100}$/.test(f))) {
      return 'Expected a list of friends';
    }
    const unique = [...new Set(friends as string[])];
    if (unique.length > MAX_TOP_FRIENDS) return `You can pick at most ${MAX_TOP_FRIENDS} friends`;
    return unique.length ? { friends: unique } : {};
  }
  if (kind === 'countdown') {
    if (typeof date !== 'string' || (date && date !== FULL_MOON && !isDate(date))) return 'A countdown has a bad date';
    if (yearly !== true || !date || date === FULL_MOON) return { date, yearly: false };
    // Public pages shouldn't give away the year someone was born. 2000 had a 29 February.
    return { date: `2000${date.slice(4)}`, yearly: true };
  }
  if (kind === 'marquee') {
    if (typeof text !== 'string') return 'A marquee is missing its text';
    if (text.length > MAX_MARQUEE_LENGTH) return 'A marquee’s text is too long';
    if (![textColor, fillColor].every((c) => c === undefined || isColor(c))) return 'Colours must look like #6699cc';
    return {
      text: text.trim(),
      ...(isColor(textColor) && { textColor }),
      ...(isColor(fillColor) && { fillColor }),
      ...(rainbow === true && { rainbow }),
    };
  }
  if (kind === 'links') {
    const clean = validateLinks(links);
    return typeof clean === 'string' ? clean : { links: clean };
  }
  return {};
}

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
  if (kind !== 'image') {
    const extras = validateExtras(tile.kind, input as Record<string, unknown>);
    return typeof extras === 'string' ? extras : { ...tile, ...extras };
  }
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
