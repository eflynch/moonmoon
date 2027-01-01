import { Link, useParams } from 'react-router-dom';

import { houseSpacePath, spacePath } from '../../shared/spaces';
import { wikiPath } from '../../shared/wiki-links';
import { api } from '../api';
import { useHouse } from '../house/house-context';
import { ErrorNotice } from '../house/house-layout';
import { useAsync } from '../use-async';
import wiki from '../wiki/wiki.module.css';
import { SpaceView } from './space-view';
import styles from './spaces.module.css';

/** Every housemate's own page, public or not, and guests' public ones. */
export function Spaces() {
  const { email } = useHouse();
  const [state] = useAsync(api.listSpaces, []);
  if (state.status === 'loading') return <p className="muted">Loading…</p>;
  if (state.status === 'error') return <ErrorNotice error={state.error} />;
  const spaces = state.value;
  return (
    <div>
      <div className={styles.intro}>
        <span className="muted">A page of your own, to decorate however you like.</span>
        <Link className="btn btn-primary" to="/house/my-space">
          {spaces.some((s) => s.email === email) ? 'Edit your space' : 'Make your space'}
        </Link>
      </div>
      {spaces.length === 0 && <p className="muted">Nobody has made one yet.</p>}
      <ul className={wiki.pageList}>
        {spaces.map((s) => (
          <li key={s.slug}>
            <Link to={houseSpacePath(s.slug)}>{s.name}</Link>
            <span className="muted">{s.isPublic ? 'Public' : 'House only'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** For [[links]] in spaces: to a wiki page, or a space, or just text if there's neither. */
export function useWikiLink() {
  const { pageExists, spaceLink } = useHouse();
  return (slug: string, label: string) => {
    const path = spaceLink(slug) ?? (pageExists(slug) ? wikiPath(slug) : null);
    return path ? `[${label}](${path})` : label;
  };
}

/** One space, as housemates see it. */
export function HouseSpace() {
  const { slug = '' } = useParams();
  const { email, who } = useHouse();
  const wikiLink = useWikiLink();
  const [state] = useAsync(() => api.getSpace(slug), [slug]);
  const [friends] = useAsync(api.listSpaces, []);
  if (state.status === 'loading') return <p className="muted">Loading…</p>;
  if (state.status === 'error') return <ErrorNotice error={state.error} />;
  const space = state.value;
  if (!space) {
    return (
      <p>
        There’s no space here. <Link to="/house/spaces">See all spaces</Link>
      </p>
    );
  }
  return (
    <div>
      <div className={styles.intro}>
        <span className="muted">
          {who(space.email)}’s space ·{' '}
          {space.isPublic ? <a href={spacePath(space.slug)}>Public</a> : 'Only housemates can see this'}
        </span>
        {space.email === email && (
          <Link className="btn" to="/house/my-space">
            Edit
          </Link>
        )}
      </div>
      <SpaceView
        space={space}
        friends={friends.status === 'ready' ? friends.value : []}
        friendPath={houseSpacePath}
        wikiLink={wikiLink}
      />
    </div>
  );
}
