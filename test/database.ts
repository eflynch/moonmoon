import { readdirSync, readFileSync } from 'node:fs';

// Much of the API's logic is SQL, so tests can run it on a real SQLite, which Node has from 22.13.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sqlite = (process as any).getBuiltinModule?.('node:sqlite');

export const hasDatabase = !!sqlite;

/** An empty database with the site's tables: just enough of D1 on top of SQLite. */
export function database(): D1Database {
  const db = new sqlite.DatabaseSync(':memory:');
  for (const file of readdirSync('migrations').sort()) db.exec(readFileSync(`migrations/${file}`, 'utf8'));
  const prepare = (sql: string, args: unknown[] = []): unknown => {
    const all = async () => {
      // Node takes numbered parameters by name, not by position as D1 does.
      const numbered = /\?\d/.test(sql);
      const named = Object.fromEntries(args.map((v, i) => [`p${i + 1}`, v]));
      const statement = db.prepare(sql.replace(/\?(\d)/g, '$p$1'));
      const results = numbered ? statement.all(named) : statement.all(...args);
      return { results, meta: { changes: db.prepare('SELECT changes() AS n').get().n } };
    };
    return { bind: (...a: unknown[]) => prepare(sql, a), all, run: all, first: async () => (await all()).results[0] ?? null };
  };
  const batch = async (list: { all: () => Promise<unknown> }[]) => {
    const out = [];
    for (const s of list) out.push(await s.all());
    return out;
  };
  return { prepare, batch } as unknown as D1Database;
}
