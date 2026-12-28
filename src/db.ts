import type { D1Database, Fetcher } from "@cloudflare/workers-types";
import type { Post, Translation } from "./data";
import { site } from "../site.config";
export type Env = {
  DB: D1Database;
  ASSETS: Fetcher;
  BLOB_READ_WRITE_TOKEN?: string;
  SESSION_SECRET?: string;
  MCP_API_TOKEN?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  GA_MEASUREMENT_ID?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  ENQUIRY_WEBHOOK_URL?: string;
  EMAIL_FORWARD_TO?: string;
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
  const { analytics: _analytics, ...rest } = s ? JSON.parse(s) : {};
  return { ...site, ...rest } as typeof site;
}
export async function posts(db: D1Database, admin = false) {
  const { results } = await db
    .prepare(
      `SELECT p.*,t.* FROM posts p JOIN translations t ON p.id=t.post AND t.lang='en' ${admin ? "" : "WHERE p.trash IS NULL AND p.publish <= ?1 AND t.status='Ready'"} ORDER BY ${admin ? "coalesce(p.publish, p.updated)" : "p.publish"} DESC, p.id DESC`,
    )
    .bind(...(admin ? [] : [Date.now()]))
    .all<
      Omit<Post, "translations"> &
        Omit<Translation, "blocks"> & {
          post?: number;
          lang?: string;
          blocks: string;
        }
    >();
  return results.map(
    ({
      post: _post,
      lang: _lang,
      title,
      excerpt,
      seo_title = "",
      meta_description = "",
      focus_keywords = "",
      status,
      blocks,
      ...post
    }) => ({
      ...post,
      translations: {
        en: {
          title,
          excerpt,
          seo_title,
          meta_description,
          focus_keywords,
          status,
          blocks: JSON.parse(blocks) as Translation["blocks"],
        },
      },
    }),
  );
}
