/** Lower case and without accents, so "jose" finds "José". */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Whether every word of a search is somewhere in these texts. An empty search matches everything. */
export function matches(query: string, ...texts: string[]): boolean {
  const text = plain(texts.join('\n'));
  return plain(query).split(/\s+/).every((word) => text.includes(word));
}
