-- People outside the house who can have a space and nothing else. Anyone with a row here, even a removed guest, is
-- kept out of the house's own API; a housemate never has one.
CREATE TABLE guests (
  email TEXT PRIMARY KEY, -- lower case
  created_at TEXT NOT NULL,
  first_seen_at TEXT,     -- null until they first sign in
  removed_at TEXT         -- null while they may sign in
);

-- Everyone, housemate or guest, gets one invite ever: the primary key sees to that. Kept apart from guests so that
-- it's remembered when a guest becomes a housemate or the other way round.
CREATE TABLE invites (
  inviter TEXT PRIMARY KEY,
  invitee TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
