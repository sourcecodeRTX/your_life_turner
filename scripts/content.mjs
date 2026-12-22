import { starter } from "../src/content.ts";
import { writeFileSync } from "node:fs";
const str = (x) => "'" + String(x).replaceAll("'", "''") + "'";
let fresh = "";
let upgrade = `-- Preserve owner posts and previous language rows. Only replace untouched
-- English starter copy. Published selections made by the owner take priority.
DROP TRIGGER limit_featured;
DROP TRIGGER limit_featured_insert;
CREATE TRIGGER limit_featured AFTER UPDATE OF featured ON posts
WHEN NEW.featured=1 AND (SELECT count(*) FROM posts WHERE featured=1)>6
BEGIN SELECT RAISE(ABORT, 'Six featured guides maximum'); END;
CREATE TRIGGER limit_featured_insert AFTER INSERT ON posts
WHEN NEW.featured=1 AND (SELECT count(*) FROM posts WHERE featured=1)>6
BEGIN SELECT RAISE(ABORT, 'Six featured guides maximum'); END;

CREATE TABLE clean_guides (slug TEXT PRIMARY KEY, category TEXT, title TEXT, excerpt TEXT, blocks TEXT, position INTEGER);
`;
for (const [k, r] of starter.entries()) {
  const id = k + 1;
  const fields = [r.slug, r.category].map(str).join(",");
  const content = [r.title, r.excerpt, JSON.stringify(r.blocks)]
    .map(str)
    .join(",");
  fresh += `INSERT INTO posts(id,slug,category,level,publish,trash,updated) VALUES(${id},${fields},'Beginner',unixepoch()*1000-${k},NULL,unixepoch()*1000);
INSERT INTO translations VALUES(${id},'en','Ready',${content});
`;
  upgrade += `INSERT INTO clean_guides VALUES(${fields},${content},${k});\n`;
}
upgrade += `
-- Old seed IDs 1 and 4 were table and menu. On a fresh install the
-- English rows already match. Skip any slug taken by an owner's post.
DELETE FROM clean_guides AS g WHERE EXISTS (
  SELECT 1 FROM posts p LEFT JOIN translations t ON p.id=t.post AND t.lang='en'
  WHERE p.slug=g.slug AND NOT coalesce((
    p.trash IS NULL AND p.publish IS NOT NULL AND p.category=g.category
    AND t.title=g.title AND t.status='Ready' AND (
      (t.blocks=g.blocks AND t.excerpt=g.excerpt) OR
      (p.slug='table' AND p.id=1 AND p.updated=p.publish) OR
      (p.slug='menu' AND p.id=4 AND p.updated=p.publish+3)
    )
  ),0)
);
INSERT OR IGNORE INTO posts(slug,category,level,publish,updated)
SELECT slug,category,'Beginner',unixepoch()*1000-position,unixepoch()*1000 FROM clean_guides;
INSERT OR REPLACE INTO translations(post,lang,status,title,excerpt,blocks)
SELECT p.id,'en','Ready',g.title,g.excerpt,g.blocks FROM clean_guides g JOIN posts p USING(slug);
UPDATE posts SET publish=unixepoch()*1000-(SELECT position FROM clean_guides WHERE slug=posts.slug),
  updated=unixepoch()*1000 WHERE slug IN (SELECT slug FROM clean_guides);
UPDATE posts SET featured=1 WHERE slug IN (
  SELECT slug FROM clean_guides WHERE slug NOT IN (SELECT slug FROM posts WHERE featured=1)
  ORDER BY position LIMIT (SELECT 6-count(*) FROM posts WHERE featured=1)
);
DROP TABLE clean_guides;
`;
writeFileSync("migrations/0002_guides.sql", fresh);
writeFileSync("migrations/0004_clean_guides.sql", upgrade);
