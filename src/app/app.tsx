import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';

import { api, guestApi } from './api';
import { Calendar } from './calendar/calendar';
import { GuestLayout } from './guest/guest-layout';
import { GuestSpace, GuestSpaceEdit, GuestUsername } from './guest/guest-space';
import { HouseHome } from './house/house-home';
import { HouseLayout } from './house/house-layout';
import { Housemates } from './house/housemates';
import { UsernamePage } from './house/username';
import { InvitePage } from './invite-page';
import { Landing } from './public/landing';
import { PublicWikiPage } from './public/public-page';
import { PublicSpacePage } from './spaces/public-space';
import { SpaceEdit } from './spaces/space-edit';
import { HouseSpace, Spaces } from './spaces/spaces';
import { Directory } from './wiki/directory';
import { Files } from './wiki/files';
import { WikiEdit } from './wiki/wiki-edit';
import { WikiHistory } from './wiki/wiki-history';
import { WikiIndex } from './wiki/wiki-index';
import { WikiPage } from './wiki/wiki-page';

function NotFound() {
  return (
    <main style={{ padding: '64px 16px', textAlign: 'center' }}>
      <h1>Nothing here</h1>
      <p>
        <Link to="/">Back to Moon Moon Farm</Link>
      </p>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/page/:slug" element={<PublicWikiPage />} />
        <Route path="/space/:slug" element={<PublicSpacePage />} />
        <Route path="/myspace" element={<GuestLayout />}>
          <Route index element={<GuestSpace />} />
          <Route path="edit" element={<GuestSpaceEdit />} />
          <Route path="username" element={<GuestUsername />} />
          <Route path="invite" element={<InvitePage invites={guestApi} />} />
        </Route>
        <Route path="/house" element={<HouseLayout />}>
          <Route index element={<HouseHome />} />
          <Route path="username" element={<UsernamePage />} />
          <Route path="invite" element={<InvitePage invites={api} />} />
          <Route path="calendar" element={<Calendar />} />
          <Route element={<Directory />}>
            <Route path="wiki" element={<WikiIndex />} />
            <Route path="spaces" element={<Spaces />} />
            <Route path="files" element={<Files />} />
            <Route path="images" element={<Navigate to="/house/files" replace />} />
            <Route path="people" element={<Housemates />} />
          </Route>
          <Route path="my-space" element={<SpaceEdit />} />
          <Route path="spaces/:slug" element={<HouseSpace />} />
          <Route path="wiki/:slug" element={<WikiPage />} />
          <Route path="wiki/:slug/edit" element={<WikiEdit />} />
          <Route path="wiki/:slug/history" element={<WikiHistory />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
