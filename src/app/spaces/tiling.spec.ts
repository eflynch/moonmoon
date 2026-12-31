import type { Tile } from '../../shared/spaces';
import { moveTile, tileSpans } from './tiling';

it('leaves full rows alone', () => {
  expect(tileSpans([2, 4, 3, 3, 6, 2, 2, 2])).toEqual([2, 4, 3, 3, 6, 2, 2, 2]);
});

it('grows the last tile of a short row', () => {
  expect(tileSpans([2, 6, 4, 3, 2])).toEqual([6, 6, 6, 3, 3]);
  expect(tileSpans([2])).toEqual([6]);
  expect(tileSpans([])).toEqual([]);
});

it('moves tiles both ways and ignores impossible moves', () => {
  const tiles = ['a', 'b', 'c'].map((id): Tile => ({ id, kind: 'text', width: 2, title: '', body: '' }));
  const ids = (t: Tile[]) => t.map((x) => x.id).join('');
  expect(ids(moveTile(tiles, 'a', 2))).toBe('bca');
  expect(ids(moveTile(tiles, 'c', 0))).toBe('cab');
  expect(ids(moveTile(tiles, 'a', -1))).toBe('abc');
  expect(ids(moveTile(tiles, 'c', 3))).toBe('abc');
});
