import { useEffect, useRef, useState, type ReactNode } from 'react';

import { IMAGE_TOO_BIG, IMAGE_TYPES, MAX_IMAGE_BYTES, UNSUPPORTED_IMAGE } from '../../shared/images';
import { ApiError } from '../api';
import { useUploads } from '../uploads';
import styles from './wiki.module.css';

/** Markdown text with a preview, and images by button, paste or drop. */
export function BodyEditor({
  value,
  onChange,
  onUploading,
  onError,
  disabled,
  placeholder,
  preview,
  autoFocus,
}: {
  value: string;
  /** Takes an updater, since uploads finish while you type. */
  onChange: (update: (text: string) => string) => void;
  /** Saving should wait while this is true. */
  onUploading: (uploading: boolean) => void;
  onError: (error: unknown) => void;
  disabled: boolean;
  placeholder: string;
  preview: ReactNode;
  autoFocus?: boolean;
}) {
  const { uploadImage } = useUploads();
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [uploads, setUploads] = useState(0);
  const uploading = uploads > 0;
  const textarea = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => onUploading(uploading), [onUploading, uploading]);

  // Puts a placeholder at the cursor for each image, then swaps in the real
  // link when its upload finishes, so you can keep typing meanwhile.
  const addImages = (files: File[]) => {
    if (!files.length) return;
    onError(null);
    const items = files.map((file) => {
      const alt = file.name.replace(/\.[^.]*$/, '').replace(/[[\]\\\n]/g, ' ').trim() || 'image';
      return { file, alt, placeholder: `![Uploading ${alt}…](#${crypto.randomUUID()})` };
    });
    const inserted = items.map((i) => i.placeholder).join('\n\n');
    const start = textarea.current?.selectionStart ?? value.length;
    const end = textarea.current?.selectionEnd ?? start;
    onChange((b) => b.slice(0, start) + inserted + b.slice(end));
    setUploads((n) => n + items.length);

    items.forEach(async ({ file, alt, placeholder }) => {
      let markdown = '';
      try {
        if (!(file.type in IMAGE_TYPES)) throw new ApiError(415, UNSUPPORTED_IMAGE);
        if (file.size > MAX_IMAGE_BYTES) throw new ApiError(413, IMAGE_TOO_BIG);
        markdown = `![${alt}](${(await uploadImage(file)).url})`;
      } catch (e) {
        onError(e);
      }
      onChange((b) => b.replace(placeholder, () => markdown));
      setUploads((n) => n - 1);
    });
  };

  return (
    <>
      <div className={styles.tabs} role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'write'} onClick={() => setTab('write')}>
          Write
        </button>
        <button type="button" role="tab" aria-selected={tab === 'preview'} onClick={() => setTab('preview')}>
          Preview
        </button>
      </div>

      <div className={styles.imageTools}>
        <button type="button" className="btn" onClick={() => fileInput.current?.click()} disabled={disabled}>
          Add image
        </button>
        <span className="muted" role="status">
          {uploading ? 'Uploading…' : 'or paste or drop one into the text'}
        </span>
        <input
          ref={fileInput}
          type="file"
          accept={Object.keys(IMAGE_TYPES).join(',')}
          multiple
          hidden
          onChange={(e) => {
            addImages(Array.from(e.target.files ?? []));
            e.target.value = ''; // so the same file can be picked again
          }}
        />
      </div>

      <div className={styles.panes} data-tab={tab}>
        <textarea
          ref={textarea}
          className={styles.textarea}
          value={value}
          onChange={(e) => {
            const text = e.target.value;
            onChange(() => text);
          }}
          onPaste={(e) => {
            // Spreadsheets and the like put a picture next to the text; prefer the text.
            if (e.clipboardData.types.includes('text/plain')) return;
            const files = Array.from(e.clipboardData.files);
            if (!files.length) return;
            e.preventDefault();
            addImages(files);
          }}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) e.preventDefault();
          }}
          onDrop={(e) => {
            const files = Array.from(e.dataTransfer.files);
            if (!files.length) return;
            e.preventDefault();
            addImages(files);
          }}
          placeholder={placeholder}
          aria-label="Page text"
          autoFocus={autoFocus}
          spellCheck
        />
        <div className={styles.preview}>{preview}</div>
      </div>
    </>
  );
}

/** Warns before closing the tab with unsaved changes, and saves on Cmd/Ctrl+S. */
export function useEditorGuards(dirty: boolean, save: () => void) {
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save]);
}
