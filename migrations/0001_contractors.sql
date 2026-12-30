CREATE TABLE IF NOT EXISTS claims (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL,
  city TEXT NOT NULL,
  trade TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('claim','add','correction')),
  business TEXT NOT NULL,
  contact TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE,
  role TEXT NOT NULL,
  evidence TEXT NOT NULL,
  draft TEXT NOT NULL CHECK(json_valid(draft)),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined','superseded')),
  created_at INTEGER NOT NULL DEFAULT(unixepoch()),
  reviewed_at INTEGER,
  reviewed_by TEXT,
  public_profile TEXT CHECK(public_profile IS NULL OR json_valid(public_profile)),
  CHECK(status='approved' OR public_profile IS NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS pending_by_requester
  ON claims(listing_id,email,kind) WHERE status='pending';
CREATE UNIQUE INDEX IF NOT EXISTS approved_by_business
  ON claims(listing_id) WHERE status='approved';
CREATE INDEX IF NOT EXISTS directory_area ON claims(city,trade,status);
CREATE TABLE IF NOT EXISTS claim_limits (
  bucket TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS d1_migrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO d1_migrations(name) VALUES ('0001_contractors.sql');
