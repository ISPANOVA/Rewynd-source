CREATE TABLE IF NOT EXISTS clips (
  id TEXT PRIMARY KEY,
  title TEXT,
  src TEXT,            -- external URL when not hosted on R2
  r2key TEXT,          -- R2 object key when hosted here
  size INTEGER DEFAULT 0,
  w INTEGER DEFAULT 0,
  h INTEGER DEFAULT 0,
  dur INTEGER DEFAULT 0,
  created INTEGER,
  expires INTEGER,
  del_token TEXT,
  views INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS clips_expires ON clips (expires);
CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS ip_uploads (ip TEXT, day TEXT, n INTEGER, PRIMARY KEY (ip, day));
