import { useEffect, useState, type CSSProperties } from 'react';

import { FULL_MOON, type Tile } from '../../shared/spaces';
import { HowlingMoons } from '../moon/howling-moons';
import { moonPhase } from '../moon/moon-phase';
import { daysToFullMoon, daysUntil, timeLeft } from './countdown';
import styles from './spaces.module.css';

const plural = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'day' : 'days'}`;

/** The time now, every second. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const SPARKLES = ['✦', '★', '✧', '✶', '★', '✦', '✧', '✶'];

export function Countdown({ tile }: { tile: Tile }) {
  const { date = '', yearly = false } = tile;
  const now = useNow();
  const days = daysUntil(date, yearly, now);
  if (days === null) return <p className={styles.empty}>No date yet</p>;
  const isMoon = date === FULL_MOON;
  const on = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  const day = on.toLocaleDateString(undefined, { dateStyle: 'long' });

  if (days === 0) {
    return (
      <div className={styles.countdown}>
        {SPARKLES.map((sparkle, i) => (
          <span key={i} className={styles.sparkle} style={{ '--i': i } as CSSProperties} aria-hidden="true">
            {sparkle}
          </span>
        ))}
        <strong className={styles.today}>{isMoon ? 'Tonight!' : 'Today!'}</strong>
        <span>{isMoon ? 'The moon is full' : day}</span>
      </div>
    );
  }
  const clock = days > 0 ? timeLeft(days, now) : { days: -days };
  return (
    <div className={styles.countdown}>
      {/* Read out as one thing, rather than every second. */}
      <span className={styles.clockFace} role="img" aria-label={plural(Math.abs(days))}>
        {Object.entries(clock).map(([unit, n]) => (
          <span key={unit} className={styles.digits} data-unit={unit}>
            <b>{unit === 'days' ? n.toLocaleString() : String(n).padStart(2, '0')}</b>
            <small>{unit === 'minutes' ? 'min' : unit === 'seconds' ? 'sec' : n === 1 ? unit.slice(0, -1) : unit}</small>
          </span>
        ))}
      </span>
      <span>
        {days < 0 ? 'since ' : 'until '}
        {isMoon && 'the full moon, '}
        {day}
      </span>
    </div>
  );
}

export function MoonTonight() {
  const days = daysToFullMoon();
  return (
    <div className={styles.moonTonight}>
      <HowlingMoons size={72} />
      <strong>{moonPhase().name}</strong>
      <span>{days === 0 ? 'Full moon tonight' : `Full moon in ${plural(days)}`}</span>
    </div>
  );
}

export function Marquee({ tile: { text = '', textColor, fillColor, rainbow } }: { tile: Tile }) {
  if (!text) return <p className={styles.empty}>Nothing to say yet</p>;
  return (
    <div className={styles.marquee} style={{ color: textColor, background: fillColor }}>
      {/* Longer messages take longer, so they all go at about the same speed. */}
      <span style={{ '--seconds': `${10 + text.length * 0.12}s` } as CSSProperties}>
        <span className={rainbow ? styles.rainbow : undefined}>{text}</span>
      </span>
    </div>
  );
}

export function Links({ links }: { links: NonNullable<Tile['links']> }) {
  if (!links.length) return <p className={styles.empty}>No links yet</p>;
  return (
    <ul className={styles.links}>
      {links.map(({ url, title }, i) => (
        <li key={i}>
          <a href={url} target="_blank" rel="noopener noreferrer nofollow">
            {title}
          </a>
        </li>
      ))}
    </ul>
  );
}
