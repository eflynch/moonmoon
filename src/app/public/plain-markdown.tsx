import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

// Plain links, not client-side routing: links into /house have to go through
// Cloudflare Access. Turn [[links]] into markdown first.
const COMPONENTS: Components = {
  a: ({ href, children }) =>
    href?.startsWith('/') || href?.startsWith('#') ? (
      <a href={href}>{children}</a>
    ) : (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ),
};
const REMARK_PLUGINS = [remarkGfm];

/** Markdown for anything visitors may see, so it can't rely on being signed in. */
export function PlainMarkdown({ source }: { source: string }) {
  return (
    <div className="prose">
      <ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={COMPONENTS}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
