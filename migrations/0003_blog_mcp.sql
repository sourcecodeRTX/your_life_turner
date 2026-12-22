-- Cover, download, steps and prompts remain per-translation blocks.
ALTER TABLE posts ADD COLUMN featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN (0,1));
CREATE TRIGGER limit_featured AFTER UPDATE OF featured ON posts
WHEN NEW.featured = 1 AND (SELECT count(*) FROM posts WHERE featured=1) > 3
BEGIN SELECT RAISE(ABORT, 'Three featured guides maximum'); END;
CREATE TRIGGER limit_featured_insert AFTER INSERT ON posts
WHEN NEW.featured = 1 AND (SELECT count(*) FROM posts WHERE featured=1) > 3
BEGIN SELECT RAISE(ABORT, 'Three featured guides maximum'); END;

UPDATE events SET path='/blog'||substr(path,9)
WHERE path='/journal' OR path LIKE '/journal/%';
CREATE INDEX attempts_by_ip ON attempts(ip,created);

CREATE TABLE mcp_clients(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, redirects TEXT NOT NULL,
  method TEXT NOT NULL, secret TEXT, created INTEGER NOT NULL
);
CREATE TABLE mcp_codes(
  hash TEXT PRIMARY KEY, client TEXT NOT NULL REFERENCES mcp_clients(id) ON DELETE CASCADE,
  redirect TEXT NOT NULL, challenge TEXT NOT NULL, resource TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE mcp_tokens(
  access_hash TEXT PRIMARY KEY, refresh_hash TEXT NOT NULL UNIQUE,
  client TEXT NOT NULL REFERENCES mcp_clients(id) ON DELETE CASCADE,
  resource TEXT NOT NULL, expires INTEGER NOT NULL, refresh_expires INTEGER NOT NULL
);
CREATE INDEX code_expiry ON mcp_codes(expires);
CREATE INDEX refresh_expiry ON mcp_tokens(refresh_expires);
