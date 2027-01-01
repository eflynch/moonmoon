import { useState } from 'react';
import { Link } from 'react-router-dom';

import { GUEST_HOME } from '../../shared/guests';
import { spacePath, type PublicSpaceSummary } from '../../shared/spaces';
import { publicPagePath } from '../../shared/wiki';
import { api } from '../api';
import { HowlingMoons } from '../moon/howling-moons';
import { HousemateMoon } from '../spaces/housemate-moon';
import { spaceStyle } from '../spaces/space-view';
import { useAsync } from '../use-async';
import styles from './landing.module.css';
import { matches } from './search';

export function Landing() {
  return (
    <div className={styles.page}>
      <div className={styles.stars} aria-hidden="true" />
      <header className={styles.top}>
        {/* Real links (not client-side routing) so the requests go through Cloudflare Access. */}
        <a href={GUEST_HOME}>Guests: sign in →</a>
        <a href="/house">Housemates: sign in →</a>
      </header>
      <main className={styles.main}>
        <div className={styles.hero}>
          <HowlingMoons size={56} />
          <h1 className={styles.title}>Moon Moon Farm</h1>
          <p className={styles.tagline}>A housing co-op.</p>
        </div>
        <PublicPages />
      </main>
    </div>
  );
}

/** Wiki pages and people's spaces that have been made public. */
function PublicPages() {
  const [state] = useAsync(() => Promise.all([api.listPublicPages(), api.listPublicSpaces()]), []);
  const [query, setQuery] = useState('');
  // The landing page is fine without these, so don't show loading or errors.
  if (state.status !== 'ready') return null;
  const [pages, publicSpaces] = state.value;
  if (pages.length + publicSpaces.length === 0) return null;
  const foundPages = pages.filter((p) => matches(query, p.title));
  const foundSpaces = publicSpaces.filter((s) => matches(query, s.name, s.slug, s.mood));
  return (
    <section className={styles.publicPages} aria-labelledby="public-pages">
      <div className={styles.heading}>
        <h2 id="public-pages">Public pages</h2>
        <input
          className={styles.search}
          type="search"
          placeholder="Search"
          aria-label="Search public pages"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <p className={styles.noneFound} role="status">
        {foundPages.length + foundSpaces.length === 0 && `Nothing matches “${query.trim()}”.`}
      </p>
      <ul>
        {foundPages.map(({ slug, title, image }) => (
          <li key={`page/${slug}`}>
            <Link className={`${styles.card} ${styles.wikiCard}`} to={publicPagePath(slug)}>
              {image && <img src={image} alt="" loading="lazy" />}
              <strong>{title}</strong>
            </Link>
          </li>
        ))}
        {foundSpaces.map((space) => (
          <li key={`space/${space.slug}`}>
            <SpaceCard space={space} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SpaceCard({ space: { slug, name, mood, photo, colors, isHousemate } }: { space: PublicSpaceSummary }) {
  return (
    <Link className={styles.card} to={spacePath(slug)} style={spaceStyle(colors)}>
      <span className={styles.picture}>
        {photo ? (
          <img src={photo} alt="" loading="lazy" />
        ) : (
          <span className={styles.initial} aria-hidden="true">
            {Array.from(name)[0]}
          </span>
        )}
        {isHousemate && <HousemateMoon />}
      </span>
      <span className={styles.cardText}>
        <strong>{name}</strong>
        {mood && <span className={styles.mood}>{mood}</span>}
      </span>
    </Link>
  );
}
