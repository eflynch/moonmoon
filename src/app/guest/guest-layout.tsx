import { useState } from 'react';
import { Link, NavLink, Outlet, useOutletContext } from 'react-router-dom';

import { GUEST_HOME, type GuestMe } from '../../shared/guests';
import { spacePath, type PublicSpaceSummary } from '../../shared/spaces';
import { publicPagePath } from '../../shared/wiki';
import { api, guestApi } from '../api';
import { ErrorNotice } from '../house/house-layout';
import house from '../house/house.module.css';
import { HowlingMoons } from '../moon/howling-moons';
import { UploadsProvider } from '../uploads';
import { useAsync } from '../use-async';

interface GuestContext {
  me: GuestMe;
  setMe: (me: GuestMe) => void;
  /** Call after changing what's public. */
  reload: () => void;
  /** Every public space, which are all the others a guest can see. */
  spaces: PublicSpaceSummary[];
  /** For [[links]] in spaces: to a public page, or a public space, or just text if there's neither. */
  wikiLink: (slug: string, label: string) => string;
}

export const useGuest = () => useOutletContext<GuestContext>();

/** The part of the site for people outside the house, who can have a space and nothing else. */
export function GuestLayout() {
  const [state, reload] = useAsync(
    () => Promise.all([guestApi.me(), api.listPublicSpaces(), api.listPublicPages()]),
    [],
  );
  const [updatedMe, setMe] = useState<GuestMe | null>(null);
  return (
    <UploadsProvider value={guestApi}>
      <header className={house.header}>
        <div className={house.headerInner}>
          <div className={house.mark}>
            <HowlingMoons size={24} down />
          </div>
          <Link to="/" className={house.brand}>
            Moon Moon Farm
          </Link>
          <nav className={house.nav}>
            <NavLink to={GUEST_HOME} end>
              Your space
            </NavLink>
            <NavLink to={`${GUEST_HOME}/invite`}>Your invite</NavLink>
            <Link to="/">Public site</Link>
          </nav>
          <div className={house.user}>
            <a href="/cdn-cgi/access/logout">Sign out</a>
          </div>
        </div>
      </header>
      <main className={house.main}>
        {state.status === 'loading' && <p className="muted">Loading…</p>}
        {state.status === 'error' && <ErrorNotice error={state.error} />}
        {state.status === 'ready' && <Outlet context={guestContext(state.value, updatedMe, setMe, reload)} />}
      </main>
    </UploadsProvider>
  );
}

function guestContext(
  [loadedMe, spaces, pages]: [GuestMe, PublicSpaceSummary[], { slug: string }[]],
  updatedMe: GuestMe | null,
  setMe: (me: GuestMe) => void,
  reload: () => void,
): GuestContext {
  const spaceSlugs = new Set(spaces.map((s) => s.slug));
  const pageSlugs = new Set(pages.map((p) => p.slug));
  return {
    me: updatedMe ?? loadedMe,
    setMe,
    reload,
    spaces,
    wikiLink: (slug, label) => {
      const path = pageSlugs.has(slug) ? publicPagePath(slug) : spaceSlugs.has(slug) ? spacePath(slug) : null;
      return path ? `[${label}](${path})` : label;
    },
  };
}
