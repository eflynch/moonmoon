import { useParams } from 'react-router-dom';

import { api } from '../api';
import { useAsync } from '../use-async';
import wiki from '../wiki/wiki.module.css';
import { PlainMarkdown } from './plain-markdown';
import { PublicLayout } from './public-layout';
import styles from './public.module.css';

/** A public wiki page, as anyone on the internet sees it. */
export function PublicWikiPage() {
  const { slug = '' } = useParams();
  const [state] = useAsync(() => api.getPublicPage(slug), [slug]);
  return (
    <PublicLayout state={state} title={(page) => page.title}>
      {(page) => (
        <article className={styles.page}>
          <h1 className={wiki.title}>{page.title}</h1>
          <p className={wiki.meta}>Updated {new Date(page.updatedAt).toLocaleDateString(undefined, { dateStyle: 'long' })}</p>
          <PlainMarkdown source={page.body} />
        </article>
      )}
    </PublicLayout>
  );
}
