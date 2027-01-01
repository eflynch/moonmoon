import { useState, type FormEvent } from 'react';

import { GUEST_HOME, type InviteStatus } from '../shared/guests';
import { isValidEmail, normalizeEmail } from '../shared/housemates';
import type { api } from './api';
import { ErrorNotice } from './house/house-layout';
import styles from './house/house.module.css';
import { useAsync } from './use-async';

/** Where you use your one invite, for housemates and guests alike. */
export function InvitePage({ invites }: { invites: Pick<typeof api, 'getInvite' | 'sendInvite' | 'cancelInvite'> }) {
  const [state] = useAsync(invites.getInvite, []);
  const [updated, setUpdated] = useState<InviteStatus | null>(null);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  if (state.status === 'loading') return <p className="muted">Loading…</p>;
  if (state.status === 'error') return <ErrorNotice error={state.error} />;
  const { invite, full } = updated ?? state.value;
  const email = normalizeEmail(value);

  const run = async (action: () => Promise<InviteStatus>) => {
    setBusy(true);
    setError(null);
    try {
      setUpdated(await action());
      setValue('');
    } catch (e) {
      setError(e);
    }
    setBusy(false);
  };
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!busy && isValidEmail(email)) run(() => invites.sendInvite(email));
  };

  return (
    <div className={styles.invite}>
      <h1>Your invite</h1>
      <p className="muted">
        You can invite one person, ever, to make a space here. They’ll get a page of their own and one invite, and
        won’t see anything private to the house.
      </p>
      {invite ? (
        <>
          <p>
            {invite.pending ? (
              <>
                You invited <b>{invite.email}</b>. They haven’t signed in yet.
              </>
            ) : (
              <>
                You used your invite on <b>{invite.email}</b>.
              </>
            )}
          </p>
          {invite.pending && (
            <>
              <Message email={invite.email} />
              <p className="muted">Wrong address? Until they sign in, you can cancel and have your invite back.</p>
              <button className="btn btn-danger" onClick={() => run(invites.cancelInvite)} disabled={busy}>
                Cancel invite
              </button>
            </>
          )}
        </>
      ) : full ? (
        <div className="notice">There’s no room for more guests right now. Your invite will keep.</div>
      ) : (
        <form onSubmit={send}>
          <input
            className="input"
            type="email"
            placeholder="name@example.com"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-label="Email address to invite"
          />
          <button className="btn btn-primary" disabled={busy || !isValidEmail(email)}>
            Invite
          </button>
        </form>
      )}
      {error !== null && <ErrorNotice error={error} />}
    </div>
  );
}

/** The site doesn't send email, so this is for the inviter to send. */
function Message({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);
  const text =
    `I used my one invite on you! Make your own page at ${window.location.origin}${GUEST_HOME} – ` +
    `sign in as ${email}, as no other address will work.`;
  return (
    <>
      <p>We don’t send an email, so let them know yourself:</p>
      <blockquote className={styles.inviteMessage}>{text}</blockquote>
      <p>
        <button
          className="btn"
          onClick={() =>
            navigator.clipboard.writeText(text).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        >
          Copy message
        </button>{' '}
        <span className="muted" role="status">
          {copied && 'Copied'}
        </span>
      </p>
    </>
  );
}
