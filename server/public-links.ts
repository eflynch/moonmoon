import { spacePath } from '../src/shared/spaces';
import { usernameSlug } from '../src/shared/usernames';
import { publicPagePath } from '../src/shared/wiki';
import { expandWikiLinks, WIKI_PREFIX } from '../src/shared/wiki-links';

export interface LinkTargets {
  /** Every wiki page, and whether it's public. */
  pages: ReadonlyMap<string, boolean>;
  /** The addresses of public spaces, which are what [[username]] links to. */
  spaces: ReadonlySet<string>;
}

export async function publicLinkTargets(db: D1Database): Promise<LinkTargets> {
  const [pages, spaces] = await Promise.all([
    db.prepare('SELECT slug, is_public FROM pages').all<{ slug: string; is_public: number }>(),
    db
      .prepare('SELECT username FROM spaces JOIN usernames USING (email) WHERE is_public = 1')
      .all<{ username: string }>(),
  ]);
  return {
    pages: new Map(pages.results.map((p) => [p.slug, p.is_public === 1])),
    spaces: new Set(spaces.results.map((s) => usernameSlug(s.username))),
  };
}

/**
 * Points [[links]] at the public addresses of pages and spaces. Links to
 * anything else become plain text, so visitors don't see private pages' names
 * (unless that's what the link says).
 */
export function publicLinks(body: string, { pages, spaces }: LinkTargets): string {
  const expanded = expandWikiLinks(body, (slug, label) => {
    if (pages.get(slug)) return `[${label}](${publicPagePath(slug)})`;
    // As in the house, a page comes before a space of the same name, even if it's private.
    return spaces.has(slug) && !pages.has(slug) ? `[${label}](${spacePath(slug)})` : label;
  });
  return expanded.replace(
    new RegExp(`\\]\\(${WIKI_PREFIX}([a-z0-9-]+)\\)`, 'g'),
    (match, slug: string) => (pages.get(slug) ? `](${publicPagePath(slug)})` : match),
  );
}
