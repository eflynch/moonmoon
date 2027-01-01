import { Link } from 'react-router-dom';

import { api } from '../api';
import { UsernameForm } from '../username-form';
import { useHouse } from './house-context';
import styles from './house.module.css';

/** Where you pick the name everyone sees. */
export function UsernamePage() {
  const { email, usernames, who, setUsernames, refreshSpaces } = useHouse();
  if (email === null || usernames === null) return <p className="muted">Loading…</p>;
  return (
    <UsernameForm
      current={usernames[email] ?? ''}
      placeholder={who(email)}
      intro={`This is the name housemates see on your edits and images, including past ones. You sign in as ${email}.`}
      spaceEditPath="/house/my-space"
      onSave={async (username) => {
        setUsernames(await api.setUsername(username));
        await refreshSpaces(); // their addresses come from usernames
      }}
    />
  );
}

/** Nudges people who haven't picked a username yet. */
export function UsernamePrompt() {
  const { email, usernames, who } = useHouse();
  if (email === null || usernames === null || usernames[email]) return null;
  return (
    <div className={`notice ${styles.usernamePrompt}`}>
      You’re showing up as “{who(email)}”. <Link to="/house/username">Pick a username</Link>
    </div>
  );
}
