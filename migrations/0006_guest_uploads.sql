-- What guests have uploaded, to limit how much they store and to keep them to their own files.
CREATE TABLE guest_uploads (
  key TEXT PRIMARY KEY, -- in the images bucket
  email TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX guest_uploads_email ON guest_uploads (email);
