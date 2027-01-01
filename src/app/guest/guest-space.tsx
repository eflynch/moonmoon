import { Link, useNavigate } from 'react-router-dom';

import { GUEST_HOME, storedSpace } from '../../shared/guests';
import { spacePath } from '../../shared/spaces';
import { nameFromEmail, usernameSlug } from '../../shared/usernames';
import { guestApi } from '../api';
import { ErrorNotice } from '../house/house-layout';
import { SpaceEditor } from '../spaces/space-editor';
import { SpaceView } from '../spaces/space-view';
import styles from '../spaces/spaces.module.css';
import { useAsync } from '../use-async';
import { UsernameForm } from '../username-form';
import { useGuest } from './guest-layout';

const EDIT_PATH = `${GUEST_HOME}/edit`;
const USERNAME_PATH = `${GUEST_HOME}/username`;

/** A guest's own space, as they see it. */
export function GuestSpace() {
  const { spaces, wikiLink } = useGuest();
  const [state] = useAsync(guestApi.getMySpace, []);
  if (state.status === 'loading') return <p className="muted">Loading…</p>;
  if (state.status === 'error') return <ErrorNotice error={state.error} />;
  const space = state.value;
  if (!space) {
    return (
      <div className={styles.intro}>
        <span className="muted">A page of your own, to decorate however you like.</span>
        <Link className="btn btn-primary" to={EDIT_PATH}>
          Make your space
        </Link>
      </div>
    );
  }
  return (
    <div>
      <div className={styles.intro}>
        <span className="muted">
          Your space · {space.isPublic ? <a href={spacePath(space.slug)}>Public</a> : 'Only you can see this'}
        </span>
        <Link className="btn" to={EDIT_PATH}>
          Edit
        </Link>
      </div>
      <SpaceView space={space} friends={spaces} friendPath={spacePath} wikiLink={wikiLink} />
    </div>
  );
}

export function GuestSpaceEdit() {
  const { me, spaces, wikiLink, reload } = useGuest();
  const navigate = useNavigate();
  const [state] = useAsync(guestApi.getMySpace, []);
  if (state.status === 'loading') return <p className="muted">Loading…</p>;
  if (state.status === 'error') return <ErrorNotice error={state.error} />;
  const slug = usernameSlug(me.username);
  // Once they have one, this shows the editor.
  if (!slug) {
    return (
      <>
        <div className="notice">Your space lives at your username, so pick one first.</div>
        <GuestUsername />
      </>
    );
  }
  return (
    <SpaceEditor
      space={state.value}
      username={me.username}
      isHousemate={false}
      friends={spaces.filter((s) => s.slug !== slug)}
      friendPath={spacePath}
      wikiLink={wikiLink}
      usernamePath={USERNAME_PATH}
      cancelPath={GUEST_HOME}
      privateNote="Only you can see this page."
      friendsNote="Shows up to eight other public spaces."
      toStored={storedSpace}
      onSave={async (req) => {
        await guestApi.saveMySpace(req);
        navigate(GUEST_HOME);
        reload(); // whether it's public may have changed
      }}
    />
  );
}

export function GuestUsername() {
  const { me, setMe } = useGuest();
  return (
    <UsernameForm
      current={me.username}
      placeholder={nameFromEmail(me.email)}
      intro={`This is what people call you here. Only you can see that you sign in as ${me.email}.`}
      spaceEditPath={EDIT_PATH}
      onSave={async (username) => {
        setMe(await guestApi.setUsername(username));
      }}
    />
  );
}
