-- Each housemate's own page, at the address their username makes. Only its owner can edit it. Housemates can always
-- see it; everyone else can only while is_public is 1.
CREATE TABLE spaces (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  mood TEXT NOT NULL,
  photo TEXT NOT NULL,    -- /api/images/… or empty
  backdrop TEXT NOT NULL, -- likewise; repeats behind the tiles
  colors TEXT NOT NULL,   -- JSON: SpaceColors in src/shared/spaces.ts
  tiles TEXT NOT NULL,    -- JSON: Tile[], in order
  is_public INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
