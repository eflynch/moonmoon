import { useParams } from 'react-router-dom';

import { spacePath } from '../../shared/spaces';
import { api } from '../api';
import { PublicLayout } from '../public/public-layout';
import { useAsync } from '../use-async';
import { SpaceView } from './space-view';

/** A public space, as anyone on the internet sees it. */
export function PublicSpacePage() {
  const { slug = '' } = useParams();
  const [state] = useAsync(() => api.getPublicSpace(slug), [slug]);
  const [friends] = useAsync(api.listPublicSpaces, []);
  return (
    <PublicLayout state={state} title={(space) => space.name}>
      {(space) => (
        <SpaceView space={space} friends={friends.status === 'ready' ? friends.value : []} friendPath={spacePath} />
      )}
    </PublicLayout>
  );
}
