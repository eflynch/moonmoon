import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import type { AsyncState } from '../use-async';
import house from '../house/house.module.css';
import { HowlingMoons } from '../moon/howling-moons';
import styles from './public.module.css';

/** The site header around something public, or a "nothing here" page if it isn't. */
export function PublicLayout<T>({
  state,
  title,
  children,
}: {
  state: AsyncState<T | null>;
  title: (value: T) => string;
  children: (value: T) => ReactNode;
}) {
  const value = state.status === 'ready' ? state.value : null;
  const heading = value && title(value);

  useEffect(() => {
    if (!heading) return;
    const before = document.title;
    document.title = `${heading} · Moon Moon Farm`;
    return () => {
      document.title = before;
    };
  }, [heading]);

  if (state.status === 'loading') return null;
  if (!value) {
    return (
      <main className={styles.missing}>
        <h1>{state.status === 'error' ? 'Something went wrong' : 'Nothing here'}</h1>
        <Link to="/">Back to Moon Moon Farm</Link>
      </main>
    );
  }
  return (
    <>
      <header className={house.header}>
        <div className={house.headerInner}>
          <div className={house.mark}>
            <HowlingMoons size={24} down />
          </div>
          <Link to="/" className={house.brand}>
            Moon Moon Farm
          </Link>
        </div>
      </header>
      <main className={styles.main}>{children(value)}</main>
    </>
  );
}
