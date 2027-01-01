import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { spacePath } from '../shared/spaces';
import { MAX_USERNAME_LENGTH, normalizeUsername, usernameProblem, usernameSlug } from '../shared/usernames';
import { ErrorNotice } from './house/house-layout';
import styles from './house/house.module.css';

/** Picking a username, for housemates and guests alike. */
export function UsernameForm({
  current,
  placeholder,
  intro,
  spaceEditPath,
  onSave,
}: {
  current: string;
  placeholder: string;
  intro: ReactNode;
  spaceEditPath: string;
  onSave: (username: string) => Promise<void>;
}) {
  const [value, setValue] = useState(current);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const username = normalizeUsername(value);
  const problem = usernameProblem(username);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || problem) return;
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      await onSave(username);
      setValue(username);
      setSaved(true);
    } catch (err) {
      setError(err);
    }
    setSaving(false);
  };

  return (
    <div className={styles.username}>
      <h1>Your username</h1>
      <p className="muted">{intro}</p>
      <p className="muted">
        It’s also the address of <Link to={spaceEditPath}>your space</Link>
        {username && !problem && (
          <>
            , <b>{window.location.host + spacePath(usernameSlug(username))}</b>
          </>
        )}
        . If you change it, links to the old one stop working.
      </p>
      <form onSubmit={save}>
        <input
          className="input"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSaved(false);
          }}
          placeholder={placeholder}
          maxLength={MAX_USERNAME_LENGTH}
          aria-label="Username"
          autoComplete="nickname"
          autoFocus
        />
        <button className="btn btn-primary" disabled={saving || !!problem || username === current}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </form>
      {username && problem && <p className="muted">{problem}.</p>}
      <p role="status">{saved && `Hello, ${current}!`}</p>
      {error !== null && <ErrorNotice error={error} />}
    </div>
  );
}
