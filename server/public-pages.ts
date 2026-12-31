// What anyone on the internet can read of the wiki. See functions/open.

import type { PublicPage, PublicPageSummary } from '../src/shared/wiki';
import { imageKeysIn, publicImageUrls } from './images';
import { publicLinks, publicLinkTargets } from './public-links';

interface PageRow {
  slug: string;
  title: string;
  body: string;
  updated_at: string;
}

const openPath = (slug: string) => `/open/pages/${slug}`;

const toSummary = (r: PageRow): PublicPageSummary => ({
  slug: r.slug,
  title: r.title,
  image: publicImageUrls(firstImage(r.body), openPath(r.slug)),
  updatedAt: r.updated_at,
});

/** The address of the first uploaded image shown in some markdown, or empty. */
export const firstImage = (body: string) =>
  /!\[[^\]]*\]\((\/api\/images\/[0-9a-f-]{36}\.[a-z]+)/.exec(body)?.[1] ?? '';

export async function listPublicPages(db: D1Database): Promise<PublicPageSummary[]> {
  const { results } = await db
    .prepare('SELECT slug, title, body, updated_at FROM pages WHERE is_public = 1 ORDER BY title COLLATE NOCASE')
    .all<PageRow>();
  return results.map(toSummary);
}

const getRow = (db: D1Database, slug: string) =>
  db
    .prepare('SELECT slug, title, body, updated_at FROM pages WHERE slug = ? AND is_public = 1')
    .bind(slug)
    .first<PageRow>();

export async function getPublicPage(db: D1Database, slug: string): Promise<PublicPage | null> {
  const row = await getRow(db, slug);
  if (!row) return null;
  const body = publicImageUrls(publicLinks(row.body, await publicLinkTargets(db)), openPath(slug));
  return { ...toSummary(row), body };
}

/** Whether an image is on a public page, and so may be shown to anyone. */
export async function isPublicPageImage(db: D1Database, slug: string, key: string): Promise<boolean> {
  const row = await getRow(db, slug);
  return !!row && imageKeysIn(row.body).has(key);
}
