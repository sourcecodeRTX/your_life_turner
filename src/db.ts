import type { D1Database, Fetcher } from "@cloudflare/workers-types";
import type { Post, Translation } from "./data";
import { site } from "../site.config";
export type Env = {
  DB: D1Database;
  ASSETS: Fetcher;
  BLOB_READ_WRITE_TOKEN?: string;
  SESSION_SECRET?: string;
  MCP_API_TOKEN?: string;
  TURNSTILE_SECRET?: string;
  TURNSTILE_SITE_KEY?: string;
  RESEND_API_KEY?: string;
};
export function blobBase(token = "") {
  const id = token.match(/^vercel_blob_rw_([^_]+)_/)?.[1]?.toLowerCase();
  return id ? `https://${id}.public.blob.vercel-storage.com` : "";
}
export type App = { Bindings: Env };
export async function config(db: D1Database) {
  const s = await db
    .prepare("SELECT config FROM settings WHERE id=1")
    .first<string>("config");
  return { ...site, ...(s ? JSON.parse(s) : {}) } as typeof site;
}
export async function posts(db: D1Database, admin = false) {
  const now = Date.now();
  const { results } = await db
    .prepare(
      `SELECT p.*,t.title,t.status,t.excerpt,t.blocks FROM posts p JOIN translations t ON p.id=t.post AND t.lang='en' ${admin ? "" : "WHERE p.trash IS NULL AND p.publish <= ?1 AND t.status='Ready'"} ORDER BY ${admin ? "coalesce(p.publish, p.updated)" : "p.publish"} DESC, p.id DESC`,
    )
    .bind(...(admin ? [] : [now]))
    .all<
      Omit<Post, "translations"> &
        Omit<Translation, "blocks"> & { blocks: string }
    >();
  const list = results.map(({ title, excerpt, status, blocks, ...post }) => ({
    ...post,
    translations: {
      en: {
        title,
        excerpt,
        status,
        blocks: JSON.parse(blocks) as Translation["blocks"],
      },
    },
  }));
  // Reconcile if a scheduled featured post has crossed its publish time.
  const liveFeatured = list.filter(
    (p) =>
      p.featured &&
      !p.trash &&
      p.publish !== null &&
      p.publish <= now &&
      p.translations.en.status === "Ready",
  );
  if (liveFeatured.length > 6) {
    const drop = liveFeatured.slice(6);
    for (const p of drop) p.featured = 0;
    await db.batch(
      drop.map((p) =>
        db.prepare("UPDATE posts SET featured=0 WHERE id=?").bind(p.id),
      ),
    );
  }
  return list;
}
