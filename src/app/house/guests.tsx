import { useState } from 'react';

import { MAX_GUESTS, type GuestAction, type GuestInfo } from '../../shared/guests';
import { api } from '../api';
import { useAsync } from '../use-async';
import { useHouse } from './house-context';
import { ErrorNotice } from './house-layout';
import styles from './house.module.css';

/** Admins see who has been invited, and can take their access or their public page away. */
export function GuestList() {
  const { usernames, who } = useHouse();
  const [state] = useAsync(api.listGuests, []);
  const [updated, setUpdated] = useState<GuestInfo[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  if (state.status === 'loading') return <p className="muted">Loading…</p>;
  if (state.status === 'error') return <ErrorNotice error={state.error} />;
  const guests = updated ?? state.value;

  const change = async (email: string, action: GuestAction) => {
    const warning = {
      remove: `Remove ${email}? They won’t be able to sign in, and their space will be taken off the public site. Nobody gets an invite back.`,
      unpublish: `Take ${email}’s space off the public site? They can put it back; to stop that, remove them.`,
      restore: '',
    }[action];
    if (warning && !window.confirm(warning)) return;
    setBusy(true);
    setError(null);
    try {
      setUpdated(await api.changeGuest(email, action));
    } catch (e) {
      setError(e);
    }
    setBusy(false);
  };

  const describe = (g: GuestInfo) =>
    [
      g.invitedBy ? `Invited by ${who(g.invitedBy)}` : 'Used to live here',
      g.removed ? 'removed' : !g.seen && 'hasn’t signed in yet',
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <section aria-labelledby="guests">
      <h2 id="guests">Guests</h2>
      <p className="muted">
        These people can have a space, and see nothing of the house’s. Everyone can invite one; there are{' '}
        {guests.filter((g) => !g.removed).length} of {MAX_GUESTS}.
      </p>
      {error !== null && <ErrorNotice error={error} />}
      <ul>
        {guests.map((g) => (
          <li key={g.email}>
            <span>
              {usernames?.[g.email] && <strong>{usernames[g.email]} </strong>}
              {g.email}
              <span className={styles.recentMeta}>
                {describe(g)}
                {g.publicSpace && (
                  <>
                    {' · '}
                    <a href={g.publicSpace}>Public space</a>
                  </>
                )}
              </span>
            </span>
            <span className={styles.guestActions}>
              {g.publicSpace && (
                <button className="btn" onClick={() => change(g.email, 'unpublish')} disabled={busy}>
                  Unpublish
                </button>
              )}
              {g.removed ? (
                <button className="btn" onClick={() => change(g.email, 'restore')} disabled={busy}>
                  Restore
                </button>
              ) : (
                <button className="btn btn-danger" onClick={() => change(g.email, 'remove')} disabled={busy}>
                  Remove
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
