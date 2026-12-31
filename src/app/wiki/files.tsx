import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import type { FileInfo } from '../../shared/files';
import { api } from '../api';
import { fullDate, timeAgo } from '../format';
import { useHouse } from '../house/house-context';
import { ErrorNotice } from '../house/house-layout';
import { useAsync } from '../use-async';
import styles from './wiki.module.css';

const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const totalSize = (files: FileInfo[]) => fileSize(files.reduce((n, f) => n + f.size, 0));

const usedOnText = (file: FileInfo) => file.usedOn.map((p) => p.title).join(', ') || 'Not used anywhere';

const PAGE_SIZE = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

function deleteWarning({ kind, usedOn, uploadedAt }: FileInfo): string {
  let warning = '';
  if (usedOn.length) {
    const where = usedOn.map((p) => p.title).join(', ');
    warning = `This ${kind} is used on ${where} and ${kind === 'image' ? 'will show as broken' : 'won’t play'} there. `;
  } else if (Date.now() - new Date(uploadedAt).getTime() < DAY_MS) {
    warning = `This ${kind} is new, so someone may still be adding it to a page they haven’t saved. `;
  }
  return `${warning}Delete this ${kind} for good? This can’t be undone.`;
}

/** Every uploaded image and song, where it's used, and a way to delete it. */
export function Files() {
  const { who } = useHouse();
  const [state] = useAsync(api.listFiles, []);
  const [deleted, setDeleted] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState('');
  const [unusedOnly, setUnusedOnly] = useState(false);
  const [open, setOpen] = useState<FileInfo | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  if (state.status === 'loading') return <p className="muted">Loading…</p>;
  if (state.status === 'error') return <ErrorNotice error={state.error} />;
  const files = state.value.filter((f) => !deleted.has(f.key));
  const unused = files.filter((f) => f.usedOn.length === 0);
  const q = query.trim().toLowerCase();
  const matches = (unusedOnly ? unused : files).filter(
    (f) =>
      !q ||
      f.name.toLowerCase().includes(q) ||
      f.usedOn.some((p) => p.title.toLowerCase().includes(q)) ||
      (f.uploadedBy && who(f.uploadedBy).toLowerCase().includes(q)),
  );
  const songs = matches.filter((f) => f.kind === 'song');
  const images = matches.filter((f) => f.kind === 'image');

  const show = (file: FileInfo) => {
    setError(null);
    setOpen(file);
  };

  const remove = async (file: FileInfo) => {
    if (!window.confirm(deleteWarning(file))) return;
    setDeleting(true);
    setError(null);
    try {
      await api.deleteFile(file.key);
      setDeleted((d) => new Set(d).add(file.key));
      setOpen(null);
    } catch (e) {
      setError(e);
    }
    setDeleting(false);
  };

  return (
    <div>
      <p className={styles.meta}>
        Images and songs added to wiki pages and housemates’ spaces. To add one, edit a page or your space.
      </p>
      {files.length === 0 ? (
        <p className="muted">No files yet.</p>
      ) : (
        <>
          <div className={styles.fileFilters}>
            <input
              className="input"
              type="search"
              placeholder="Find by song, page or person…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Find files by song, page or person"
            />
            <label>
              <input type="checkbox" checked={unusedOnly} onChange={(e) => setUnusedOnly(e.target.checked)} /> Not used
              anywhere ({unused.length}, {totalSize(unused)})
            </label>
          </div>
          {matches.length === 0 && <p className="muted">No files match.</p>}
          {/* The key starts each list from the top again when the filters change. */}
          <FileList key={`songs ${q} ${unusedOnly}`} title="Songs" files={songs} className={styles.songList}>
            {(file) => (
              <button onClick={() => show(file)}>
                <strong>{file.name}</strong>
                <span className="muted">
                  {file.uploadedBy && `${who(file.uploadedBy)} · `}
                  {fileSize(file.size)} · {usedOnText(file)}
                </span>
              </button>
            )}
          </FileList>
          <FileList key={`images ${q} ${unusedOnly}`} title="Images" files={images} className={styles.imageGrid}>
            {(file) => (
              <button onClick={() => show(file)} aria-label={`Image from ${fullDate(file.uploadedAt)}, ${usedOnText(file)}`}>
                <img src={file.url} alt="" loading="lazy" />
              </button>
            )}
          </FileList>
        </>
      )}
      {open && (
        <FileDialog
          file={open}
          error={error}
          deleting={deleting}
          onDelete={() => remove(open)}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

function FileList({
  title,
  files,
  className,
  children,
}: {
  title: string;
  files: FileInfo[];
  className: string;
  children: (file: FileInfo) => ReactNode;
}) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  if (files.length === 0) return null;
  return (
    <section className={styles.fileSection}>
      <h2>
        {title}{' '}
        <span className="muted">
          {files.length} · {totalSize(files)}
        </span>
      </h2>
      <ul className={className}>
        {files.slice(0, limit).map((file) => (
          <li key={file.key}>{children(file)}</li>
        ))}
      </ul>
      {files.length > limit && (
        <button className="btn" style={{ marginTop: 16 }} onClick={() => setLimit(limit + PAGE_SIZE)}>
          Show more ({files.length - limit} left)
        </button>
      )}
    </section>
  );
}

function FileDialog({
  file,
  error,
  deleting,
  onDelete,
  onClose,
}: {
  file: FileInfo;
  error: unknown;
  deleting: boolean;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { who } = useHouse();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.imageDialog}
      aria-label={file.kind === 'image' ? 'Image details' : 'Song details'}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.imageDetails}>
        {file.kind === 'image' ? (
          <img src={file.url} alt="" />
        ) : (
          <>
            <strong className={styles.songName}>{file.name}</strong>
            <audio src={file.url} controls preload="metadata" />
          </>
        )}
        <span className="muted" title={fullDate(file.uploadedAt)}>
          {file.uploadedBy && `${who(file.uploadedBy)} · `}
          {timeAgo(file.uploadedAt)} · {fileSize(file.size)}
        </span>
        <span>
          {file.usedOn.length === 0
            ? 'Not used anywhere'
            : file.usedOn.map((p, i) => (
                <span key={p.path}>
                  {i === 0 ? 'Used on ' : ', '}
                  <Link to={p.path}>{p.title}</Link>
                </span>
              ))}
        </span>
        {error !== null && <ErrorNotice error={error} />}
        <div className={styles.actions}>
          <button className="btn" onClick={onClose}>
            Close
          </button>
          {file.kind === 'image' && (
            <a className="btn" href={file.url} target="_blank" rel="noopener noreferrer">
              Full size
            </a>
          )}
          <button className="btn btn-danger" onClick={onDelete} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
