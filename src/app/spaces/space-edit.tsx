import { useNavigate } from 'react-router-dom';

import { houseSpacePath } from '../../shared/spaces';
import { usernameSlug } from '../../shared/usernames';
import { api } from '../api';
import { useHouse } from '../house/house-context';
import { ErrorNotice } from '../house/house-layout';
import { UsernamePage } from '../house/username';
import { useAsync } from '../use-async';
import { SpaceEditor } from './space-editor';
import { useWikiLink } from './spaces';

/** Where a housemate decorates their own space. */
export function SpaceEdit() {
  const { email, usernames, refreshSpaces } = useHouse();
  const navigate = useNavigate();
  const wikiLink = useWikiLink();
  const [state] = useAsync(() => Promise.all([api.getMySpace(), api.listSpaces()]), []);
  if (state.status === 'error') return <ErrorNotice error={state.error} />;
  if (state.status === 'loading' || email === null || usernames === null) return <p className="muted">Loading…</p>;
  const [space, spaces] = state.value;
  const username = usernames[email] ?? '';
  // Once they have one, this shows the editor.
  if (!usernameSlug(username)) {
    return (
      <>
        <div className="notice">Your space lives at your username, so pick one first.</div>
        <UsernamePage />
      </>
    );
  }
  return (
    <SpaceEditor
      space={space}
      username={username}
      isHousemate
      friends={spaces.filter((s) => s.email !== email)}
      friendPath={houseSpacePath}
      wikiLink={wikiLink}
      usernamePath="/house/username"
      cancelPath={space ? houseSpacePath(space.slug) : '/house/spaces'}
      privateNote="Only housemates can see this page."
      friendsNote="Shows up to eight other housemates’ spaces. Visitors only see the public ones."
      onSave={async (req) => {
        const saved = await api.saveMySpace(req);
        await refreshSpaces();
        navigate(houseSpacePath(saved.slug));
      }}
    />
  );
}
