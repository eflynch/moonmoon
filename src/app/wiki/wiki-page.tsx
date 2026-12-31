import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { HOME_SLUG, publicPagePath, titleFromSlug, type Page } from '../../shared/wiki';
import { api } from '../api';
import { fullDate, timeAgo } from '../format';
import { useHouse } from '../house/house-context';
import { ErrorNotice } from '../house/house-layout';
import { useAsync } from '../use-async';
import { Markdown } from './markdown';
import styles from './wiki.module.css';

export function WikiPage() {
  const { slug = '' } = useParams();
  return <PageView slug={slug} />;
}

/** A rendered wiki page with its title, metadata and Edit/History actions. */
export function PageView({ slug }: { slug: string }) {
  const [state] = useAsync(() => api.getPage(slug), [slug]);

  if (state.status === 'loading') return <p className="muted">Loading…</p>;
  if (state.status === 'error') return <ErrorNotice error={state.error} />;

  const page = state.value;
  if (!page) {
    return (
      <article>
        <h1 className={styles.title}>{titleFromSlug(slug)}</h1>
        <div className="notice">
          <p style={{ marginTop: 0 }}>This page doesn’t exist yet.</p>
          <Link className="btn btn-primary" to={`/house/wiki/${slug}/edit`}>
            Create it
          </Link>
        </div>
      </article>
    );
  }

  return <ExistingPage key={slug} page={page} />;
}

function ExistingPage({ page }: { page: Page }) {
  const { slug } = page;
  const navigate = useNavigate();
  const { refreshPages, who } = useHouse();
  const [deleting, setDeleting] = useState(false);
  const [isPublic, setIsPublic] = useState(page.isPublic);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const togglePublic = async () => {
    const warning =
      `Make “${page.title}” public? Anyone on the internet will be able to read it and see its images, ` +
      'including after later edits. The front page will link to it.';
    if (!isPublic && !window.confirm(warning)) return;
    setSharing(true);
    setError(null);
    try {
      await api.setPagePublic(slug, !isPublic);
      setIsPublic(!isPublic);
      await refreshPages();
    } catch (e) {
      setError(e);
    }
    setSharing(false);
  };

  const remove = async () => {
    if (!window.confirm(`Delete “${page.title}”? You can restore it later from the Directory.`)) return;
    setDeleting(true);
    setError(null);
    try {
      await api.deletePage(slug);
      await refreshPages();
      navigate('/house/wiki');
    } catch (e) {
      setError(e);
      setDeleting(false);
    }
  };

  return (
    <article>
      <div className={styles.pageHeader}>
        <h1 className={styles.title}>{page.title}</h1>
        <div className={styles.actions}>
          {slug !== HOME_SLUG && (
            <button className="btn btn-danger" onClick={remove} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          )}
          <button className="btn" onClick={togglePublic} disabled={sharing}>
            {isPublic ? 'Make private' : 'Make public'}
          </button>
          <Link className="btn" to={`/house/wiki/${slug}/history`}>
            History
          </Link>
          <Link className="btn btn-primary" to={`/house/wiki/${slug}/edit`}>
            Edit
          </Link>
        </div>
      </div>
      {error !== null && <ErrorNotice error={error} />}
      <p className={styles.meta} title={fullDate(page.updatedAt)}>
        Last edited by {who(page.updatedBy)} {timeAgo(page.updatedAt)}
        {isPublic && (
          <>
            {' '}
            · <a href={publicPagePath(slug)}>Public</a>
          </>
        )}
      </p>
      <Markdown source={page.body} />
    </article>
  );
}
