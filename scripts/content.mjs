import { starter } from "../src/content.ts";
import { writeFileSync } from "node:fs";
const str = (x) => "'" + String(x).replaceAll("'", "''") + "'";
let sql = "";
for (const [k, r] of starter.entries()) {
  const id = k + 1;
  sql +=
    "INSERT INTO posts VALUES(" +
    id +
    "," +
    str(r.slug) +
    "," +
    str(r.category) +
    ",'Beginner',unixepoch()*1000-" +
    k +
    ",NULL,unixepoch()*1000);\n";
  for (const [lang, t] of Object.entries(r.translations))
    sql +=
      "INSERT INTO translations VALUES(" +
      id +
      "," +
      [lang, t.status, t.title, t.excerpt, JSON.stringify(t.blocks)]
        .map(str)
        .join(",") +
      ");\n";
  sql +=
    "INSERT INTO prompts VALUES(" +
    str(r.slug) +
    "," +
    str(JSON.stringify(r.prompt)) +
    ");\n";
}
writeFileSync("migrations/0002_guides.sql", sql);
