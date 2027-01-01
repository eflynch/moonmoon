import {
  FULL_MOON,
  MAX_LINK_LENGTH,
  MAX_LINK_TITLE_LENGTH,
  MAX_LINKS,
  MAX_MARQUEE_LENGTH,
  MAX_TOP_FRIENDS,
  type PublicSpaceSummary,
  type SpaceColors,
  type Tile,
} from '../../shared/spaces';
import { Marquee } from './extra-tiles';
import { spaceStyle } from './space-view';
import styles from './spaces.module.css';

interface EditorProps {
  tile: Tile;
  onChange: (update: (tile: Tile) => Tile) => void;
}

const moveUp = <T,>(list: T[], i: number): T[] =>
  i < 1 ? list : [...list.slice(0, i - 1), list[i], list[i - 1], ...list.slice(i + 1)];

/** Choosing who's in your top friends, and in what order. */
export function TopFriendsEditor({ tile, onChange, friends, note }: EditorProps & { friends: PublicSpaceSummary[]; note: string }) {
  const chosen = tile.friends ?? [];
  const set = (update: (friends: string[]) => string[]) =>
    onChange((t) => ({ ...t, friends: update(t.friends ?? []) }));
  const nameOf = (slug: string) => friends.find((f) => f.slug === slug)?.name;
  const others = friends.filter((f) => !chosen.includes(f.slug));
  return (
    <>
      <p className="muted">
        {note} Choose up to {MAX_TOP_FRIENDS} in order, or nobody to show the first {MAX_TOP_FRIENDS} by name.
      </p>
      <ol className={styles.songRows}>
        {chosen.map((slug, i) => (
          <li key={slug}>
            <span className={styles.rowName}>
              {i + 1}. {nameOf(slug) ?? `${slug} (their space isn’t there any more)`}
            </span>
            <button
              type="button"
              className="btn"
              onClick={() => set((s) => moveUp(s, i))}
              disabled={i === 0}
              aria-label={`Move ${nameOf(slug) ?? slug} up`}
            >
              ↑
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => set((s) => s.filter((x) => x !== slug))}
              aria-label={`Remove ${nameOf(slug) ?? slug}`}
            >
              ✕
            </button>
          </li>
        ))}
      </ol>
      {chosen.length < MAX_TOP_FRIENDS && others.length > 0 && (
        <select
          className="input"
          value=""
          onChange={(e) => {
            const slug = e.target.value;
            set((s) => [...s, slug]);
          }}
          aria-label="Add a friend"
        >
          <option value="" disabled>
            Add a friend…
          </option>
          {others.map((f) => (
            <option key={f.slug} value={f.slug}>
              {f.name}
            </option>
          ))}
        </select>
      )}
    </>
  );
}

export function CountdownEditor({ tile, onChange }: EditorProps) {
  const fullMoon = tile.date === FULL_MOON;
  return (
    <>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={fullMoon}
          onChange={(e) => {
            const date = e.target.checked ? FULL_MOON : '';
            onChange((t) => ({ ...t, date, yearly: false }));
          }}
        />
        Count down to the next full moon
      </label>
      {!fullMoon && (
        <>
          <label>
            Date
            <input
              className="input"
              type="date"
              value={tile.date}
              onChange={(e) => {
                const date = e.target.value;
                onChange((t) => ({ ...t, date }));
              }}
            />
          </label>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={!!tile.yearly}
              onChange={(e) => {
                const yearly = e.target.checked;
                onChange((t) => ({ ...t, yearly }));
              }}
            />
            Every year, such as a birthday
          </label>
        </>
      )}
      <p className="muted">
        Say what it’s for in the title. For dates that come round every year, only the day
        and month are kept.
      </p>
    </>
  );
}

const MARQUEE_COLORS = [
  { name: 'Neon', textColor: '#39ff14', fillColor: '#000000' },
  { name: 'Hot pink', textColor: '#ffffff', fillColor: '#ff1493' },
  { name: 'Taxi', textColor: '#000000', fillColor: '#ffd500' },
  { name: 'Ice', textColor: '#00308f', fillColor: '#c9f0ff' },
  { name: 'Lava', textColor: '#ffdd00', fillColor: '#c1121f' },
];

export function MarqueeEditor({ tile, onChange, colors }: EditorProps & { colors: SpaceColors }) {
  const set = (part: Partial<Tile>) => onChange((t) => ({ ...t, ...part }));
  const { text = '', textColor, fillColor, rainbow = false } = tile;
  return (
    <>
      <input
        className="input"
        value={text}
        maxLength={MAX_MARQUEE_LENGTH}
        placeholder="~*~ welcome 2 my page ~*~"
        aria-label="Scrolling text"
        onChange={(e) => set({ text: e.target.value })}
      />
      <div className={styles.colors}>
        {MARQUEE_COLORS.map(({ name, ...preset }) => (
          <button
            key={name}
            type="button"
            className="btn"
            style={{ color: preset.textColor, background: preset.fillColor }}
            onClick={() => set({ ...preset, rainbow: false })}
          >
            {name}
          </button>
        ))}
      </div>
      <div className={styles.colors}>
        <label>
          <input
            type="color"
            value={textColor ?? colors.link}
            disabled={rainbow}
            onChange={(e) => set({ textColor: e.target.value })}
          />
          Text
        </label>
        <label>
          <input type="color" value={fillColor ?? colors.tile} onChange={(e) => set({ fillColor: e.target.value })} />
          Background
        </label>
        <label>
          <input type="checkbox" checked={rainbow} onChange={(e) => set({ rainbow: e.target.checked })} />
          Rainbow text
        </label>
        {(textColor || fillColor || rainbow) && (
          <button
            type="button"
            className="btn"
            onClick={() => set({ textColor: undefined, fillColor: undefined, rainbow: false })}
          >
            Use my space’s colours
          </button>
        )}
      </div>
      <div className={styles.space} style={spaceStyle(colors)}>
        <div className={styles.tile}>
          <div className={styles.tileBody}>
            <Marquee tile={tile} />
          </div>
        </div>
      </div>
      <p className="muted">It stops while the pointer is on it, and stays still for people who’ve turned animations off.</p>
    </>
  );
}

export function LinksEditor({ tile, onChange }: EditorProps) {
  const links = tile.links ?? [];
  const set = (update: (links: NonNullable<Tile['links']>) => NonNullable<Tile['links']>) =>
    onChange((t) => ({ ...t, links: update(t.links ?? []) }));
  const change = (i: number, part: { url?: string; title?: string }) =>
    set((l) => l.map((x, j) => (j === i ? { ...x, ...part } : x)));
  return (
    <>
      <ol className={styles.songRows}>
        {links.map((link, i) => (
          <li key={i} className={styles.linkRow}>
            <input
              className="input"
              value={link.title}
              maxLength={MAX_LINK_TITLE_LENGTH}
              placeholder="Name"
              aria-label={`Name of link ${i + 1}`}
              onChange={(e) => change(i, { title: e.target.value })}
            />
            <input
              className="input"
              value={link.url}
              maxLength={MAX_LINK_LENGTH}
              placeholder="example.com"
              inputMode="url"
              autoCapitalize="none"
              aria-label={`Address of link ${i + 1}`}
              onChange={(e) => change(i, { url: e.target.value })}
            />
            <button
              type="button"
              className="btn"
              onClick={() => set((l) => moveUp(l, i))}
              disabled={i === 0}
              aria-label={`Move link ${i + 1} up`}
            >
              ↑
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => set((l) => l.filter((_, j) => j !== i))}
              aria-label={`Remove link ${i + 1}`}
            >
              ✕
            </button>
          </li>
        ))}
      </ol>
      <div>
        <button
          type="button"
          className="btn"
          onClick={() => set((l) => [...l, { url: '', title: '' }])}
          disabled={links.length >= MAX_LINKS}
        >
          Add link
        </button>
      </div>
    </>
  );
}
