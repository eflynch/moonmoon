import { useCallback, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { titleFromSlug, type Page } from '../../shared/wiki';
import { api, ConflictError } from '../api';
import { useHouse } from '../house/house-context';
import { ErrorNotice } from '../house/house-layout';
import { useAsync } from '../use-async';
import { BodyEditor, useEditorGuards } from './body-editor';
import { Markdown } from './markdown';
import styles from './wiki.module.css';

export function WikiEdit() {
  const { slug = '' } = useParams();
  const [state] = useAsync(() => api.getPage(slug), [slug]);

  if (state.status === 'loading') return <p className="muted">Loading…</p>;
  if (state.status === 'error') return <ErrorNotice error={state.error} />;
  // Remount the editor per page so its draft state starts fresh.
  return <Editor key={slug} slug={slug} page={state.value} />;
}

function Editor({ slug, page }: { slug: string; page: Page | null }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshPages } = useHouse();

  const suggestedTitle = (location.state as { title?: string } | null)?.title;
  const [title, setTitle] = useState(page?.title ?? suggestedTitle ?? titleFromSlug(slug));
  const [body, setBody] = useState(page?.body ?? '');
  const [baseVersion, setBaseVersion] = useState(page?.version ?? 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [conflict, setConflict] = useState<Page | null>(null);

  const [uploading, setUploading] = useState(false);
  const dirty = page ? title !== page.title || body !== page.body : body.trim() !== '';

  const save = useCallback(async () => {
    if (saving || uploading || !title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await api.savePage(slug, { title, body, baseVersion });
      await refreshPages();
      navigate(`/house/wiki/${slug}`);
    } catch (e) {
      if (e instanceof ConflictError && e.current) {
        setConflict(e.current);
      } else if (e instanceof ConflictError) {
        setBaseVersion(0);
        setError(new Error('Someone deleted this page while you were editing. Save again to bring it back with your text.'));
      } else {
        setError(e);
      }
      setSaving(false);
    }
  }, [saving, uploading, title, body, baseVersion, slug, refreshPages, navigate]);

  useEditorGuards(dirty && !saving, save);

  const cancel = () => {
    if (dirty && !window.confirm('Discard your changes?')) return;
    if (page) navigate(`/house/wiki/${slug}`);
    else navigate(-1);
  };

  return (
    <div className={styles.editor}>
      <div className={styles.pageHeader}>
        <h1 className={styles.editorHeading}>{page ? 'Editing' : 'New page'}</h1>
        <div className={styles.actions}>
          <button className="btn" onClick={cancel} disabled={saving}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save} disabled={saving || uploading || !title.trim() || !!conflict}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {page?.isPublic && (
        <div className="notice">This page is public. Anyone on the internet will see your changes once you save.</div>
      )}
      {conflict !== null && (
        <ConflictNotice
          current={conflict}
          onKeepMine={() => {
            setBaseVersion(conflict.version);
            setConflict(null);
          }}
          onTakeTheirs={() => {
            setTitle(conflict.title);
            setBody(conflict.body);
            setBaseVersion(conflict.version);
            setConflict(null);
          }}
        />
      )}
      {error !== null && <ErrorNotice error={error} />}

      <input
        className={`input ${styles.titleInput}`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Page title"
        aria-label="Page title"
      />

      <BodyEditor
        value={body}
        onChange={setBody}
        onUploading={setUploading}
        onError={setError}
        disabled={saving}
        autoFocus
        placeholder="Write in Markdown. Link to other pages with [[Page Name]]."
        preview={body.trim() ? <Markdown source={body} /> : <p className="muted">Nothing to preview yet.</p>}
      />

      <p className={styles.help}>
        <b>**bold**</b> · <i>*italic*</i> · <code># Heading</code> · <code>- list</code> ·{' '}
        <code>- [ ] checkbox</code> · <code>[[Page Name]]</code> · <code>[[Page Name|label]]</code> ·{' '}
        <code>[[username]]</code> ·{' '}
        <code>[text](https://…)</code> · <kbd>⌘S</kbd> to save
      </p>
    </div>
  );
}

function ConflictNotice({
  current,
  onKeepMine,
  onTakeTheirs,
}: {
  current: Page;
  onKeepMine: () => void;
  onTakeTheirs: () => void;
}) {
  const { who } = useHouse();
  return (
    <div className={`notice notice-danger ${styles.conflict}`}>
      <p style={{ marginTop: 0 }}>
        <b>{who(current.updatedBy)}</b> saved this page while you were editing. Their version is
        below. Copy anything you need from it into yours, then choose:
      </p>
      <pre className={styles.conflictText}>{current.body}</pre>
      <div className={styles.actions}>
        <button className="btn" onClick={onTakeTheirs}>
          Discard mine, edit theirs
        </button>
        <button className="btn btn-primary" onClick={onKeepMine}>
          Keep editing mine (replaces theirs on save)
        </button>
      </div>
    </div>
  );
}
