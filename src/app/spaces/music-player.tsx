import { useEffect, useRef, useState } from 'react';

import type { Song } from '../../shared/spaces';
import styles from './spaces.module.css';

const clock = (seconds: number) =>
  Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}` : '–:––';

// Starting one player stops any other.
let playing: HTMLAudioElement | null = null;

/** Plays songs one after another, in the space's colours. Never starts by itself. */
export function MusicPlayer({ songs }: { songs: Song[] }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(NaN);
  const [failed, setFailed] = useState(false);
  const playNext = useRef(false);

  const current = Math.min(index, songs.length - 1); // the editor can remove songs
  const song = songs[current];

  // A different song has been put in the player.
  useEffect(() => {
    setTime(0);
    setDuration(NaN);
    setFailed(false);
    if (playNext.current) play();
    playNext.current = false;
  }, [song?.url, current]);

  if (!song) return <span>No songs</span>;

  function play() {
    // A failure to load is reported by onError; being interrupted by another song is fine.
    audio.current?.play().catch(() => undefined);
  }

  const toggle = () => (audio.current?.paused ? play() : audio.current?.pause());

  const choose = (i: number) => {
    if (i === current) {
      toggle();
      return;
    }
    playNext.current = true;
    setIndex(i);
  };

  return (
    <div className={styles.player}>
      <audio
        key={`${current} ${song.url}`}
        ref={audio}
        src={song.url}
        preload="metadata"
        onPlay={(e) => {
          if (playing !== e.currentTarget) playing?.pause();
          playing = e.currentTarget;
          setIsPlaying(true);
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={() => current + 1 < songs.length && choose(current + 1)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onError={() => {
          setFailed(true);
          setIsPlaying(false);
        }}
      />
      <p className={styles.nowPlaying}>{song.title}</p>
      <div className={styles.controls}>
        <button type="button" onClick={toggle} disabled={failed} aria-label={`${isPlaying ? 'Pause' : 'Play'} ${song.title}`}>
          <svg viewBox="0 0 12 12" width="14" height="14" fill="currentColor" aria-hidden="true">
            <path d={isPlaying ? 'M2 1h3v10H2zM7 1h3v10H7z' : 'M2 0.5v11l9-5.5z'} />
          </svg>
        </button>
        {failed ? (
          <span>This song can’t be played.</span>
        ) : (
          <>
            <input
              type="range"
              min={0}
              max={Number.isFinite(duration) ? duration : 0}
              step="any"
              value={time}
              onChange={(e) => {
                const to = Number(e.target.value);
                if (audio.current) audio.current.currentTime = to;
                setTime(to);
              }}
              disabled={!Number.isFinite(duration)}
              aria-label="Position in the song"
              aria-valuetext={`${clock(time)} of ${clock(duration)}`}
            />
            <span className={styles.clock}>
              {clock(time)} / {clock(duration)}
            </span>
          </>
        )}
      </div>
      {songs.length > 1 && (
        <ol className={styles.songs}>
          {songs.map((s, i) => (
            <li key={`${i} ${s.url}`}>
              <button type="button" onClick={() => choose(i)} aria-current={i === current || undefined}>
                {i + 1}. {s.title}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
