import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';

import { COLOR_KEYS, MAX_TOP_FRIENDS, type PublicSpace, type PublicSpaceSummary, type SpaceColors, type Tile } from '../../shared/spaces';
import { expandWikiLinks } from '../../shared/wiki-links';
import { PlainMarkdown } from '../public/plain-markdown';
import { Countdown, Links, Marquee, MoonTonight } from './extra-tiles';
import { HousemateMoon } from './housemate-moon';
import { MusicPlayer } from './music-player';
import styles from './spaces.module.css';
import { tileSpans } from './tiling';

/** Black or white, whichever is easier to read on a colour. */
function readableOn(color: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(color.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#000000' : '#ffffff';
}

/** The owner's colours as CSS variables, for spaces.module.css to use. */
export function spaceStyle(colors: SpaceColors, backdrop = ''): CSSProperties {
  const vars = Object.fromEntries(COLOR_KEYS.map((k) => [`--space-${k}`, colors[k]]));
  return {
    ...vars,
    '--space-bar-text': readableOn(colors.bar),
    ...(backdrop && { backgroundImage: `url("${backdrop}")` }),
  } as CSSProperties;
}

type ViewedSpace = Pick<PublicSpace, 'slug' | 'name' | 'mood' | 'photo' | 'backdrop' | 'colors' | 'tiles'> & {
  updatedAt?: string;
  isHousemate: boolean;
};

export interface SpaceContext {
  space: ViewedSpace;
  /** Every space this viewer may see. */
  friends: PublicSpaceSummary[];
  friendPath: (slug: string) => string;
  /** Makes markdown of a [[link]]. Not needed on the public site, where the server has done it. */
  wikiLink?: (slug: string, label: string) => string;
}

/** Someone's page: their tiles, in their colours. */
export function SpaceView({
  tileTools,
  tileProps,
  ...context
}: SpaceContext & {
  /** For the editor: controls to put on top of a tile, and handlers to put around it. */
  tileTools?: (tile: Tile, index: number) => ReactNode;
  tileProps?: (tile: Tile, index: number) => HTMLAttributes<HTMLElement>;
}) {
  const { colors, backdrop } = context.space;
  const tiles = context.space.tiles.filter((t) => !t.hidden);
  const spans = tileSpans(tiles.map((t) => t.width));
  return (
    <div className={styles.space} style={spaceStyle(colors, backdrop)}>
      <div className={styles.tiles}>
        {tiles.map((tile, i) => (
          <section
            key={tile.id}
            {...tileProps?.(tile, i)}
            className={styles.tile}
            style={{ '--span': spans[i] } as CSSProperties}
          >
            {tileTools?.(tile, i)}
            <TileView tile={tile} {...context} />
          </section>
        ))}
      </div>
    </div>
  );
}

export function TileView({ tile, space, friends, friendPath, wikiLink }: SpaceContext & { tile: Tile }) {
  return (
    <>
      {tile.title && <h2 className={tile.width > 3 ? styles.highlight : styles.bar}>{tile.title}</h2>}
      {tile.kind === 'image' ? (
        <TileImage tile={tile} />
      ) : (
        <div className={styles.tileBody}>
          {tile.kind === 'profile' && <Profile space={space} />}
          {tile.kind === 'friends' && <Friends space={space} friends={friends} friendPath={friendPath} top={tile.friends} />}
          {tile.kind === 'music' && <MusicPlayer songs={tile.songs ?? []} />}
          {tile.kind === 'countdown' && <Countdown tile={tile} />}
          {tile.kind === 'moon' && <MoonTonight />}
          {tile.kind === 'marquee' && <Marquee tile={tile} />}
          {tile.kind === 'links' && <Links links={tile.links ?? []} />}
          {tile.kind === 'text' && (
            <PlainMarkdown source={wikiLink ? expandWikiLinks(tile.body, wikiLink) : tile.body} />
          )}
        </div>
      )}
    </>
  );
}

function TileImage({ tile }: { tile: Tile }) {
  return tile.image ? (
    <img className={styles.tileImage} src={tile.image} alt={tile.title} />
  ) : (
    <span className={styles.noPhoto}>No picture</span>
  );
}

function Photo({ url }: { url: string }) {
  return url ? <img className={styles.photo} src={url} alt="" /> : <span className={styles.noPhoto}>No photo</span>;
}

function Profile({ space }: { space: ViewedSpace }) {
  return (
    <>
      <h1 className={styles.name}>{space.name || 'Your name'}</h1>
      <div className={styles.profile}>
        <span className={styles.marked}>
          <Photo url={space.photo} />
          {space.isHousemate && <HousemateMoon />}
        </span>
        <div>
          {space.mood && (
            <p>
              <b>Mood:</b> {space.mood}
            </p>
          )}
          {space.isHousemate && <p>Moon Moon Farm</p>}
          {space.updatedAt && (
            <p>
              Last updated:
              <br />
              {new Date(space.updatedAt).toLocaleDateString()}
            </p>
          )}
        </div>
      </div>
    </>
  );
}

function Friends({ space, friends, friendPath, top }: SpaceContext & { top?: string[] }) {
  const others = friends.filter((f) => f.slug !== space.slug);
  const shown = top ? top.flatMap((slug) => others.find((f) => f.slug === slug) ?? []) : others.slice(0, MAX_TOP_FRIENDS);
  return (
    <>
      <p className={styles.friendCount}>
        <b>
          {space.name || 'You'} {space.name ? 'has' : 'have'} <span>{others.length}</span>{' '}
          {others.length === 1 ? 'friend' : 'friends'}.
        </b>
      </p>
      <ul className={styles.friends}>
        {shown.map((f) => (
          <li key={f.slug}>
            <a href={friendPath(f.slug)}>
              {f.name}
              <Photo url={f.photo} />
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
