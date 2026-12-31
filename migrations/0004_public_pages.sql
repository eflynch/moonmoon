-- Wiki pages are for housemates only until one of them makes a page public.
ALTER TABLE pages ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0;
