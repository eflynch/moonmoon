import { useState, type FormEvent } from 'react';

import { GUEST_HOME } from '../../shared/guests';
import { isValidEmail, normalizeEmail, type Housemate } from '../../shared/housemates';
import { api } from '../api';
import { useAsync } from '../use-async';
import { GuestList } from './guests';
import { useHouse } from './house-context';
import { ErrorNotice } from './house-layout';
import styles from './house.module.css';

/** Admins add and remove the people who can sign in. */
export function Housemates() {
  const { email, isAdmin } = useHouse();
  if (email === null) return <p className="muted">Loading…</p>;
  if (!isAdmin) return <div className="notice">Only admins can manage people.</div>;
  return <HousemateList />;
}

function HousemateList() {
  const { email: me, usernames } = useHouse();
  const [state] = useAsync(api.listHousemates, []);
  const [updated, setUpdated] = useState<Housemate[] | null>(null);
  // Changes when guests may have, to load them again.
  const [guestsVersion, setGuestsVersion] = useState(0);
  const [newEmail, setNewEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<unknown>(null);

  if (state.status === 'loading') return <p className="muted">Loading…</p>;
  if (state.status === 'error') return <ErrorNotice error={state.error} />;
  const housemates = updated ?? state.value;

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    setError(null);
    setMessage('');
    try {
      setMessage(await action());
    } catch (e) {
      setError(e);
    }
    setGuestsVersion((v) => v + 1);
    setBusy(false);
  };

  const email = normalizeEmail(newEmail);
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (busy || !isValidEmail(email)) return;
    run(async () => {
      setUpdated(await api.addHousemate(email));
      setNewEmail('');
      return `${email} can now sign in. No email was sent, so let them know.`;
    });
  };

  const remove = (target: string) => {
    if (!window.confirm(`Take ${target} out of the house? They’ll become a guest: they keep their space, but can’t see anything of the house’s. You can remove them as a guest too afterwards.`)) return;
    run(async () => {
      const result = await api.removeHousemate(target);
      setUpdated(result.housemates);
      return result.guestReady
        ? `${target} is now a guest. They can edit their space at ${window.location.host}${GUEST_HOME}.`
        : `${target} is out of the house, but can’t sign in as a guest yet, as Cloudflare didn’t accept it. To try again, remove and restore them under Guests.`;
    });
  };

  return (
    <div className={styles.housemates}>
      <p className="muted">These people can sign in, and read and edit everything in the house site.</p>

      <form className={styles.addHousemate} onSubmit={add}>
        <input
          className="input"
          type="email"
          placeholder="name@example.com"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          aria-label="Email address to add"
        />
        <button className="btn btn-primary" disabled={busy || !isValidEmail(email)}>
          Add
        </button>
      </form>

      <div role="status">{message && <div className="notice">{message}</div>}</div>
      {error !== null && <ErrorNotice error={error} />}

      <ul>
        {housemates.map((h) => (
          <li key={h.email}>
            <span>
              {usernames?.[h.email] && <strong>{usernames[h.email]} </strong>}
              {h.email}
              {h.email === me?.toLowerCase() && <span className="muted"> (you)</span>}
            </span>
            {h.admin ? (
              <span className="muted">Admin</span>
            ) : (
              <button className="btn btn-danger" onClick={() => remove(h.email)} disabled={busy}>
                Move out
              </button>
            )}
          </li>
        ))}
      </ul>

      <GuestList key={guestsVersion} />
    </div>
  );
}
