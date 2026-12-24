-- Allow drafts and scheduled posts to hold featured=1 without blocking
-- or displacing currently live guides; publish rotation keeps at most 6 live.
DROP TRIGGER IF EXISTS limit_featured;
DROP TRIGGER IF EXISTS limit_featured_insert;
UPDATE posts SET featured=0
WHERE featured=1 AND trash IS NULL AND publish IS NOT NULL AND publish<=unixepoch()*1000
  AND id NOT IN (
    SELECT id FROM posts
    WHERE featured=1 AND trash IS NULL AND publish IS NOT NULL AND publish<=unixepoch()*1000
    ORDER BY publish DESC, id DESC
    LIMIT 6
  );
