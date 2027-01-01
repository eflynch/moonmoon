import { useRef } from 'react';

import { AUDIO_TOO_BIG, MAX_AUDIO_BYTES } from '../../shared/audio';
import { MAX_SONG_TITLE_LENGTH, MAX_SONGS, type Song } from '../../shared/spaces';
import { useUploads } from '../uploads';
import styles from './spaces.module.css';

const titleFromFile = (name: string) =>
  name.replace(/\.(mp3|m4a)$/i, '').replace(/_/g, ' ').trim().slice(0, MAX_SONG_TITLE_LENGTH) || 'Untitled';

/** A music tile's songs: add, name, reorder and remove. */
export function SongsEditor({
  songs,
  uploading,
  onChange,
  onUploading,
  onError,
}: {
  songs: Song[];
  uploading: boolean;
  /** Takes an updater, since uploads finish while you type titles. */
  onChange: (update: (songs: Song[]) => Song[]) => void;
  onUploading: (uploading: boolean) => void;
  onError: (error: unknown) => void;
}) {
  const { uploadSong } = useUploads();
  const input = useRef<HTMLInputElement>(null);

  const add = async (files: File[]) => {
    const room = MAX_SONGS - songs.length;
    onError(files.length > room ? new Error(`A tile can have at most ${MAX_SONGS} songs, so some were left out.`) : null);
    onUploading(true);
    // One at a time, to keep them in order.
    for (const file of files.slice(0, room)) {
      try {
        if (file.size > MAX_AUDIO_BYTES) throw new Error(AUDIO_TOO_BIG);
        const title = titleFromFile(file.name);
        const { url } = await uploadSong(file, title);
        onChange((s) => [...s, { url, title }]);
      } catch (e) {
        onError(new Error(`${file.name}: ${e instanceof Error ? e.message : 'couldn’t be added'}`));
      }
    }
    onUploading(false);
  };

  const moveUp = (url: string) =>
    onChange((s) => {
      const i = s.findIndex((x) => x.url === url);
      return i < 1 ? s : [...s.slice(0, i - 1), s[i], s[i - 1], ...s.slice(i + 1)];
    });

  return (
    <>
      <ol className={styles.songRows}>
        {songs.map((song, i) => (
          <li key={song.url}>
            <input
              className="input"
              value={song.title}
              maxLength={MAX_SONG_TITLE_LENGTH}
              required
              aria-label={`Title of song ${i + 1}`}
              onChange={(e) => {
                const title = e.target.value;
                onChange((s) => s.map((x) => (x.url === song.url ? { ...x, title } : x)));
              }}
            />
            <button
              type="button"
              className="btn"
              onClick={() => moveUp(song.url)}
              disabled={i === 0}
              aria-label={`Move ${song.title} up`}
            >
              ↑
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onChange((s) => s.filter((x) => x.url !== song.url))}
              aria-label={`Remove ${song.title}`}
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
          onClick={() => input.current?.click()}
          disabled={uploading || songs.length >= MAX_SONGS}
        >
          {uploading ? 'Uploading…' : 'Add songs'}
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept=".mp3,.m4a,audio/mpeg,audio/mp4,audio/x-m4a"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ''; // so the same file can be picked again
          if (files.length) add(files);
        }}
      />
      <p className="muted">
        MP3 or M4A files of up to {MAX_AUDIO_BYTES / 1024 / 1024} MB each. They play when someone presses play. On a public space,
        anyone can listen to them and download them, so pick songs you may share.
      </p>
    </>
  );
}
