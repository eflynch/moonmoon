import type { Tile, TileWidth } from '../../shared/spaces';

const COLUMNS = 6;

/**
 * The columns each tile really gets. Tiles fill rows in order; when the next
 * one doesn't fit, the last tile in the row grows to close the gap.
 */
export function tileSpans(widths: TileWidth[]): number[] {
  const spans: number[] = [];
  let used = 0;
  for (const width of widths) {
    if (used + width > COLUMNS) {
      spans[spans.length - 1] += COLUMNS - used;
      used = 0;
    }
    spans.push(width);
    used += width;
  }
  if (spans.length) spans[spans.length - 1] += COLUMNS - used;
  return spans;
}

/** Moves a tile to where another one is. */
export function moveTile(tiles: Tile[], id: string, to: number): Tile[] {
  const tile = tiles.find((t) => t.id === id);
  if (!tile || to < 0 || to >= tiles.length) return tiles;
  const rest = tiles.filter((t) => t !== tile);
  return [...rest.slice(0, to), tile, ...rest.slice(to)];
}
