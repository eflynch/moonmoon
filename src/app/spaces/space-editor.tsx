import { useEffect, useRef, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { IMAGE_TOO_BIG, IMAGE_TYPES, MAX_IMAGE_BYTES } from '../../shared/images';
import {
  MAX_MOOD_LENGTH,
  MAX_SPACE_NAME_LENGTH,
  MAX_TILE_TITLE_LENGTH,
  MAX_TILES,
  spacePath,
  validateSpace,
  type PublicSpaceSummary,
  type SaveSpaceRequest,
  type Space,
  type SpaceColors,
  type Tile,
  type TileWidth,
} from '../../shared/spaces';
import { usernameSlug } from '../../shared/usernames';
import { ErrorNotice } from '../house/house-layout';
import { useUploads } from '../uploads';
import { BodyEditor, useEditorGuards } from '../wiki/body-editor';
import wiki from '../wiki/wiki.module.css';
import { CountdownEditor, LinksEditor, MarqueeEditor, TopFriendsEditor } from './extra-tile-editors';
import { ImageCropper } from './image-cropper';
import { SongsEditor } from './songs-editor';
import { SpaceView, spaceStyle, TileView, type SpaceContext } from './space-view';
import styles from './spaces.module.css';
import { STARTER_TILES, THEMES } from './themes';
import { moveTile } from './tiling';

const COLOR_LABELS: Record<keyof SpaceColors, string> = {
  background: 'Background',
  tile: 'Tiles',
  text: 'Text',
  link: 'Links',
  bar: 'Narrow titles',
  highlight: 'Wide titles',
};

const WIDTH_LABELS: Record<TileWidth, string> = { 2: '⅓', 3: '½', 4: '⅔', 6: 'Full' };
const KIND_LABELS: Record<Tile['kind'], string> = {
  text: 'Text',
  image: 'Image',
  music: 'Music',
  links: 'Links',
  marquee: 'Marquee',
  countdown: 'Countdown',
  moon: 'Moon',
  profile: 'Profile',
  friends: 'Friends',
};
/** Hidden tiles go last, so that the others' places in the list are their places on the page. */
const hiddenLast = (tiles: Tile[]) => [...tiles.filter((t) => !t.hidden), ...tiles.filter((t) => t.hidden)];

/** Spaces from when profile tiles could be removed get theirs back, hidden. */
const withProfile = (tiles: Tile[]): Tile[] =>
  tiles.some((t) => t.kind === 'profile') || tiles.length >= MAX_TILES
    ? hiddenLast(tiles)
    : [...tiles, { id: crypto.randomUUID(), kind: 'profile', width: 2, title: '', body: '', hidden: true }];

/** One of each is enough. */
const ONLY_ONE: Tile['kind'][] = ['profile', 'friends', 'moon'];
const NEW_TITLES: Record<Tile['kind'], string> = {
  text: 'New tile',
  image: '',
  music: 'My Music',
  links: 'My Links',
  marquee: '',
  countdown: 'Countdown',
  moon: 'Tonight’s Moon',
  profile: '',
  friends: 'My Friend Space',
};

/** Decorating a space. What differs between housemates and guests comes in as props. */
export function SpaceEditor({
  space,
  username,
  isHousemate,
  friends,
  friendPath,
  wikiLink,
  usernamePath,
  cancelPath,
  privateNote,
  friendsNote,
  toStored = (req) => req,
  onSave,
}: {
  /** Null until they make one. */
  space: Space | null;
  username: string;
  isHousemate: boolean;
  /** The other spaces its owner can see. */
  friends: PublicSpaceSummary[];
  friendPath: (slug: string) => string;
  wikiLink: (slug: string, label: string) => string;
  usernamePath: string;
  cancelPath: string;
  /** Who can see a space that isn't on the public site. */
  privateNote: string;
  friendsNote: string;
  /** Turns the addresses of files back into the ones spaces are stored with, if they differ. */
  toStored?: (req: SaveSpaceRequest) => SaveSpaceRequest;
  /** Saves and goes elsewhere. */
  onSave: (req: SaveSpaceRequest) => Promise<void>;
}) {
  const navigate = useNavigate();
  const [initial] = useState<SaveSpaceRequest>(() => ({
    name: space?.name ?? username,
    mood: space?.mood ?? '',
    photo: space?.photo ?? '',
    backdrop: space?.backdrop ?? '',
    colors: space?.colors ?? THEMES[0].colors,
    tiles: withProfile(space?.tiles ?? STARTER_TILES),
    isPublic: space?.isPublic ?? false,
  }));
  const [draft, setDraft] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const set = (change: Partial<SaveSpaceRequest>) => setDraft((d) => ({ ...d, ...change }));
  const setTiles = (update: (tiles: Tile[]) => Tile[]) => setDraft((d) => ({ ...d, tiles: hiddenLast(update(d.tiles)) }));
  const updateTile = (id: string, update: (tile: Tile) => Tile) =>
    setTiles((tiles) => tiles.map((t) => (t.id === id ? update(t) : t)));
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);

  const save = async () => {
    if (saving || uploading) return;
    const req = validateSpace(toStored(draft));
    if (typeof req === 'string') {
      setError(new Error(`${req}.`));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(req);
    } catch (e) {
      setError(e);
      setSaving(false);
    }
  };
  useEditorGuards(dirty && !saving, save);

  const leave = (path: string) => {
    if (!dirty || window.confirm('Discard your changes?')) navigate(path);
  };

  const addTile = (kind: Tile['kind']) => {
    const id = crypto.randomUUID();
    const width = { profile: 2, moon: 2, countdown: 2, marquee: 6 }[kind as string] ?? 3;
    const tile: Tile = { id, kind, width: width as TileWidth, title: NEW_TITLES[kind], body: '' };
    if (kind === 'image') tile.image = '';
    if (kind === 'music') tile.songs = [];
    if (kind === 'links') tile.links = [{ url: '', title: '' }];
    if (kind === 'marquee') tile.text = '';
    if (kind === 'countdown') tile.date = '';
    setTiles((tiles) => [...tiles, tile]);
    if (!ONLY_ONE.includes(kind)) setEditing(id);
  };

  const removeTile = (tile: Tile) => {
    const contents = tile.image
      ? 'picture'
      : tile.songs?.length
        ? 'songs'
        : tile.links?.some((l) => l.url || l.title)
          ? 'links'
          : (tile.body.trim() || tile.text?.trim()) && 'text';
    if (contents && !window.confirm(`Remove “${tile.title || 'this tile'}” and its ${contents}?`)) return;
    setTiles((tiles) => tiles.filter((t) => t.id !== tile.id));
  };

  const context: SpaceContext = {
    space: { ...draft, slug: usernameSlug(username), updatedAt: space?.updatedAt, isHousemate },
    friends,
    friendPath,
    wikiLink,
  };
  const editedTile = draft.tiles.find((t) => t.id === editing);
  const hiddenProfile = draft.tiles.find((t) => t.hidden);
  const shownCount = draft.tiles.filter((t) => !t.hidden).length;

  const tools = (tile: Tile, i: number) => {
    const name = tile.title || KIND_LABELS[tile.kind];
    return (
      <div
        className={styles.tools}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', name); // Firefox won't drag without data
          setDragging(tile.id);
        }}
        onDragEnd={() => {
          setDragging(null);
          setDropTarget(null);
        }}
      >
        <span className={styles.grip} title="Drag to move" aria-hidden="true">
          ⠿
        </span>
        <button
          onClick={() => setTiles((t) => moveTile(t, tile.id, i - 1))}
          disabled={i === 0}
          aria-label={`Move ${name} earlier`}
        >
          ←
        </button>
        <button
          onClick={() => setTiles((t) => moveTile(t, tile.id, i + 1))}
          disabled={i === shownCount - 1}
          aria-label={`Move ${name} later`}
        >
          →
        </button>
        <select
          value={tile.width}
          onChange={(e) => {
            const width = Number(e.target.value) as TileWidth;
            updateTile(tile.id, (t) => ({ ...t, width }));
          }}
          aria-label={`Width of ${name}`}
        >
          {Object.entries(WIDTH_LABELS).map(([width, label]) => (
            <option key={width} value={width}>
              {label}
            </option>
          ))}
        </select>
        <span className={styles.toolsEnd}>
          <button onClick={() => setEditing(tile.id)} aria-label={`Edit ${name}`}>
            Edit
          </button>
          {tile.kind === 'profile' ? (
            <button onClick={() => updateTile(tile.id, (t) => ({ ...t, hidden: true }))} aria-label={`Hide ${name}`}>
              Hide
            </button>
          ) : (
            <button onClick={() => removeTile(tile)} aria-label={`Remove ${name}`}>
              ✕
            </button>
          )}
        </span>
      </div>
    );
  };

  const dropProps = (tile: Tile, i: number) => ({
    'data-tile': tile.id,
    'data-dragging': dragging === tile.id || undefined,
    'data-drop': (dropTarget === tile.id && dragging !== tile.id) || undefined,
    onDragOver: (e: DragEvent) => {
      if (!dragging) return;
      e.preventDefault();
      setDropTarget(tile.id);
    },
    onDrop: (e: DragEvent) => {
      if (!dragging) return;
      e.preventDefault();
      setTiles((t) => moveTile(t, dragging, i));
      setDragging(null);
      setDropTarget(null);
    },
  });

  return (
    <div className={wiki.editor}>
      <div className={wiki.pageHeader}>
        <h1 className={wiki.editorHeading}>Your space</h1>
        <div className={wiki.actions}>
          <button className="btn" onClick={() => leave(cancelPath)} disabled={saving}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save} disabled={saving || uploading}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
      {error !== null && !editedTile && <ErrorNotice error={error} />}

      <div className={styles.address}>
        <span className="muted">{window.location.host + spacePath(usernameSlug(username))}</span>
        <button className="btn" onClick={() => leave(usernamePath)} disabled={saving}>
          Change username
        </button>
      </div>

      <label className={`notice ${styles.publish}`}>
        <input type="checkbox" checked={draft.isPublic} onChange={(e) => set({ isPublic: e.target.checked })} />
        <span>
          <b>Show on the public site</b>
          <br />
          <span className="muted">
            {draft.isPublic
              ? 'Once you save, anyone on the internet can see this page and its images, and the front page links to it.'
              : privateNote}
          </span>
        </span>
      </label>

      <details className={styles.style}>
        <summary>
          Style
          <span className={styles.swatches} aria-hidden="true">
            {Object.values(draft.colors).map((color, i) => (
              <span key={i} style={{ background: color }} />
            ))}
          </span>
        </summary>
        <div>
          <h2>Themes</h2>
          <div className={styles.colors}>
            {THEMES.map(({ name, colors }) => (
              <button
                key={name}
                className="btn"
                style={{ background: colors.tile, color: colors.text, borderColor: colors.bar }}
                onClick={() => set({ colors })}
              >
                {name}
              </button>
            ))}
          </div>
          <h2>Colours</h2>
          <div className={styles.colors}>
            {(Object.keys(COLOR_LABELS) as (keyof SpaceColors)[]).map((key) => (
              <label key={key}>
                <input
                  type="color"
                  value={draft.colors[key]}
                  onChange={(e) => {
                    const { value } = e.target;
                    setDraft((d) => ({ ...d, colors: { ...d.colors, [key]: value } }));
                  }}
                />
                {COLOR_LABELS[key]}
              </label>
            ))}
          </div>
          <PicturePicker
            label="Background picture"
            url={draft.backdrop}
            onChange={(backdrop) => set({ backdrop })}
            uploading={uploading}
            onUploading={setUploading}
            onError={setError}
          />
        </div>
      </details>

      <div className={styles.colors}>
        {(Object.keys(KIND_LABELS) as Tile['kind'][])
          .filter((kind) => !ONLY_ONE.includes(kind) || !draft.tiles.some((t) => t.kind === kind))
          .map((kind) => (
            <button key={kind} className="btn" onClick={() => addTile(kind)} disabled={draft.tiles.length >= MAX_TILES}>
              + {KIND_LABELS[kind]} tile
            </button>
          ))}
        <span className="muted">Drag a tile by its toolbar to move it. Tiles grow to fill their row.</span>
      </div>

      {hiddenProfile && (
        <div className={styles.tools} data-hidden>
          <span>Your profile tile is hidden</span>
          <span className={styles.toolsEnd}>
            <button onClick={() => setEditing(hiddenProfile.id)} aria-label="Edit Profile">
              Edit
            </button>
            <button
              onClick={() =>
                setTiles((tiles) => {
                  const { hidden: _, ...profile } = hiddenProfile;
                  return [profile, ...tiles.filter((t) => t.id !== profile.id)];
                })
              }
              aria-label="Show Profile"
            >
              Show
            </button>
          </span>
        </div>
      )}
      <SpaceView {...context} tileTools={tools} tileProps={dropProps} />

      {editedTile && (
        <TileDialog
          key={editedTile.id}
          tile={editedTile}
          context={context}
          friendsNote={friendsNote}
          onProfile={set}
          error={error}
          uploading={uploading}
          onChange={(update) => updateTile(editedTile.id, update)}
          onUploading={setUploading}
          onError={setError}
          onClose={() => {
            setError(null);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function PicturePicker({
  label,
  url,
  onChange,
  uploading,
  onUploading,
  onError,
}: {
  label: string;
  url: string;
  onChange: (url: string) => void;
  /** Whether anything on the page is uploading. One at a time, and saving waits for it. */
  uploading: boolean;
  onUploading: (uploading: boolean) => void;
  onError: (error: unknown) => void;
}) {
  const { uploadImage } = useUploads();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    setBusy(true);
    onUploading(true);
    onError(null);
    try {
      if (file.size > MAX_IMAGE_BYTES) throw new Error(IMAGE_TOO_BIG);
      onChange((await uploadImage(file)).url);
    } catch (e) {
      onError(e);
    }
    setBusy(false);
    onUploading(false);
  };

  return (
    <div>
      {label}
      <div className={styles.picture}>
        {url && <img src={url} alt="" />}
        <button
          type="button"
          className="btn"
          onClick={() => input.current?.click()}
          disabled={uploading}
          aria-label={`Choose ${label}`}
        >
          {busy ? 'Uploading…' : url ? 'Change' : 'Choose'}
        </button>
        {url && (
          <button
            type="button"
            className="btn"
            onClick={() => onChange('')}
            disabled={uploading}
            aria-label={`Remove ${label}`}
          >
            Remove
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={Object.keys(IMAGE_TYPES).join(',')}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload(file);
          e.target.value = ''; // so the same file can be picked again
        }}
      />
    </div>
  );
}

function TileDialog({
  tile,
  context,
  friendsNote,
  onProfile,
  error,
  uploading,
  onChange,
  onUploading,
  onError,
  onClose,
}: {
  tile: Tile;
  context: SpaceContext;
  friendsNote: string;
  /** For what the profile tile shows, which belongs to the space rather than the tile. */
  onProfile: (change: Partial<Pick<SaveSpaceRequest, 'name' | 'mood' | 'photo'>>) => void;
  error: unknown;
  uploading: boolean;
  onChange: (update: (tile: Tile) => Tile) => void;
  onUploading: (uploading: boolean) => void;
  onError: (error: unknown) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [cropping, setCropping] = useState(false);
  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={`${wiki.imageDialog} ${styles.tileDialog}`}
      aria-label="Edit tile"
      onCancel={(e) => {
        e.preventDefault();
        if (!uploading) onClose();
      }}
    >
      <form
        className={wiki.editor}
        onSubmit={(e) => {
          e.preventDefault();
          if (!uploading && !cropping) onClose();
        }}
      >
        {error !== null && <ErrorNotice error={error} />}
        <div className={styles.dialogTop}>
          <input
            className="input"
            value={tile.title}
            maxLength={MAX_TILE_TITLE_LENGTH}
            placeholder="Title (optional)"
            aria-label="Tile title"
            onChange={(e) => {
              const title = e.target.value;
              onChange((t) => ({ ...t, title }));
            }}
          />
          <button className="btn btn-primary" disabled={uploading || cropping}>
            Done
          </button>
        </div>
        {tile.kind === 'text' ? (
          <BodyEditor
            value={tile.body}
            onChange={(update) => onChange((t) => ({ ...t, body: update(t.body) }))}
            onUploading={onUploading}
            onError={onError}
            disabled={false}
            autoFocus
            placeholder="Write in Markdown. Link to a page or housemate with [[Name]]. A table makes a classic Interests box."
            preview={
              <div className={styles.space} style={spaceStyle(context.space.colors)}>
                <div className={styles.tile}>
                  <TileView tile={tile} {...context} />
                </div>
              </div>
            }
          />
        ) : tile.kind === 'image' ? (
          <ImageTileEditor
            tile={tile}
            uploading={uploading}
            onChange={(image) => onChange((t) => ({ ...t, image }))}
            onCropping={setCropping}
            onUploading={onUploading}
            onError={onError}
          />
        ) : tile.kind === 'music' ? (
          <SongsEditor
            songs={tile.songs ?? []}
            uploading={uploading}
            onChange={(update) => onChange((t) => ({ ...t, songs: update(t.songs ?? []) }))}
            onUploading={onUploading}
            onError={onError}
          />
        ) : tile.kind === 'friends' ? (
          <TopFriendsEditor tile={tile} onChange={onChange} friends={context.friends} note={friendsNote} />
        ) : tile.kind === 'countdown' ? (
          <CountdownEditor tile={tile} onChange={onChange} />
        ) : tile.kind === 'marquee' ? (
          <MarqueeEditor tile={tile} onChange={onChange} colors={context.space.colors} />
        ) : tile.kind === 'links' ? (
          <LinksEditor tile={tile} onChange={onChange} />
        ) : tile.kind === 'profile' ? (
          <>
            <div className={styles.fields}>
              <label>
                Profile name
                <input
                  className="input"
                  value={context.space.name}
                  maxLength={MAX_SPACE_NAME_LENGTH}
                  onChange={(e) => onProfile({ name: e.target.value })}
                />
              </label>
              <label>
                Mood
                <input
                  className="input"
                  value={context.space.mood}
                  maxLength={MAX_MOOD_LENGTH}
                  placeholder="Howling"
                  onChange={(e) => onProfile({ mood: e.target.value })}
                />
              </label>
              <PicturePicker
                label="Photo"
                url={context.space.photo}
                onChange={(photo) => onProfile({ photo })}
                uploading={uploading}
                onUploading={onUploading}
                onError={onError}
              />
            </div>
            <p className="muted">If your space is public, these are on its card on the front page too, even if this tile is hidden.</p>
          </>
        ) : (
          <p className="muted">Shows the moon as it is tonight. Visitors can howl at it.</p>
        )}
      </form>
    </dialog>
  );
}

/** Choosing and cropping an image tile's picture. */
function ImageTileEditor({
  tile,
  uploading,
  onChange,
  onCropping,
  onUploading,
  onError,
}: {
  tile: Tile;
  uploading: boolean;
  onChange: (image: string) => void;
  onCropping: (cropping: boolean) => void;
  onUploading: (uploading: boolean) => void;
  onError: (error: unknown) => void;
}) {
  // The tile's shape when cropping started; null while not cropping.
  const [aspect, setAspect] = useState<number | null>(null);
  const [uncropped, setUncropped] = useState<string | null>(null);
  const url = tile.image ?? '';

  const crop = () => {
    // Measured on the page behind the dialog, as it depends on the tile's neighbours.
    const shown = document.querySelector(`[data-tile="${tile.id}"] img`)?.getBoundingClientRect();
    setAspect(shown?.width && shown.height ? shown.width / shown.height : 1);
    onCropping(true);
  };
  const stopCropping = () => {
    setAspect(null);
    onCropping(false);
  };

  if (aspect !== null) {
    return (
      <ImageCropper
        url={url}
        tileAspect={aspect}
        onCropped={(cropped) => {
          setUncropped(url);
          onChange(cropped);
          stopCropping();
        }}
        onCancel={stopCropping}
        onUploading={onUploading}
        onError={onError}
      />
    );
  }
  return (
    <>
      <PicturePicker
        label="Picture"
        url={url}
        onChange={(image) => {
          setUncropped(null);
          onChange(image);
        }}
        uploading={uploading}
        onUploading={onUploading}
        onError={onError}
      />
      {url && (
        <>
          <img className={styles.dialogImage} src={url} alt="" />
          <div className={styles.colors}>
            <button type="button" className="btn" onClick={crop} disabled={uploading}>
              Crop
            </button>
            {uncropped && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onChange(uncropped);
                  setUncropped(null);
                }}
                disabled={uploading}
              >
                Undo crop
              </button>
            )}
          </div>
        </>
      )}
      <p className="muted">
        The picture fills its tile, so its edges may be cut off beside a taller tile. Crop it to choose what shows.
      </p>
    </>
  );
}
