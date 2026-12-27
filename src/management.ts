import { config, blobBase, type Env } from "./db";
import { summary, type Post } from "./data";
import { keys, mime, validateFile, https, posterKey, videoUrl } from "./media";
import { validatePost } from "./validation";
import { z } from "zod";
type DB = Env["DB"];
const result = (body: unknown, status = 200) => Response.json(body, { status });
export const audit = (db: DB, action: string, slug: string) =>
  db
    .prepare("INSERT INTO audit(created,action,slug) VALUES(?,?,?)")
    .bind(Date.now(), action, slug);
export async function savePost(
  db: DB,
  p: Post,
  action: string,
  confirm = "",
  source = "",
) {
  const now = Date.now();
  if (
    !p ||
    (p.id != null && !Number.isSafeInteger(p.id)) ||
    !["delete", "trash", "restore", "save", "publish", "draft"].includes(action)
  )
    return result({ error: "Invalid action." }, 400);
  const old = p.id
    ? await db
        .prepare("SELECT * FROM posts WHERE id=?")
        .bind(p.id)
        .first<Post>()
    : null;
  if (p.id && !old) return result({ error: "Post no longer exists." }, 404);
  const stmt = (sql: string, ...v: any[]) => db.prepare(sql).bind(...v);
  const log = (a: string) =>
    stmt(
      "INSERT INTO audit(created,action,slug) VALUES(?,?,?)",
      now,
      source + a,
      old?.slug || p.slug,
    );
  if (["delete", "trash", "restore"].includes(action)) {
    if (!old) return result({ error: "Post no longer exists." }, 404);
    if (action === "delete" && (!old.trash || confirm !== old.slug))
      return result({ error: "Type the exact slug to delete." }, 400);
    await db.batch([
      log(action),
      action === "delete"
        ? stmt("DELETE FROM posts WHERE id=?", p.id)
        : stmt(
            "UPDATE posts SET trash=?,updated=?,featured=0 WHERE id=?",
            action === "trash" ? now : null,
            now,
            p.id,
          ),
    ]);
    return result({ ok: true });
  }
  if (old?.trash)
    return result({ error: "Restore the post before editing." }, 400);
  const issue = validatePost(p);
  if (issue) return result({ error: issue }, 400);
  if (old && old.updated !== p.updated)
    return result(
      { error: "Another edit was saved. Reload before editing." },
      409,
    );
  const t = p.translations.en;
  if (!t.title.trim()) return result({ error: "Enter a title." }, 400);
  if (!t.excerpt.trim()) t.excerpt = summary(t.blocks);
  const rawSlug = (p.slug || "")
    .trim()
    .replace(/^https?:\/\/[^/]+/i, "")
    .replace(/^\/?(?:blog\/)?/, "")
    .replace(/\/+$/, "");
  const automatic = !old && !rawSlug;
  const base =
    t.title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 100)
      .replace(/^-|-$/g, "") || "guide";
  p.slug = old
    ? old.publish === null && rawSlug && !source
      ? rawSlug
      : old.slug
    : automatic
      ? base
      : rawSlug;
  if (!/^[a-z0-9-]+$/.test(p.slug) || p.slug.length > 160)
    return result(
      {
        error:
          "Invalid URL slug. Use lowercase letters, numbers, and hyphens only.",
      },
      400,
    );
  const publish =
    action === "publish"
      ? p.publish && p.publish > now
        ? p.publish
        : old?.publish && old.publish <= now
          ? old.publish
          : now
      : action === "draft"
        ? null
        : old?.publish || null;
  const id = p.id || Math.floor(Math.random() * 1e12) + 100;
  const postRow = () =>
    old
      ? stmt(
          "UPDATE posts SET slug=?,category=?,level=?,publish=?,updated=?,featured=? WHERE id=?",
          p.slug,
          p.category,
          p.level,
          publish,
          now,
          p.featured || 0,
          id,
        )
      : stmt(
          "INSERT INTO posts(id,slug,category,level,publish,trash,updated,featured) VALUES(?,?,?,?,?,NULL,?,?)",
          id,
          p.slug,
          p.category,
          p.level,
          publish,
          now,
          p.featured || 0,
        );
  // The unique constraint also serializes concurrent creates with the same title.
  for (let suffix = 2; ; suffix++) {
    try {
      await db.batch([
        postRow(),
        stmt(
          "INSERT OR REPLACE INTO translations(post,lang,status,title,excerpt,blocks,seo_title,meta_description,focus_keywords) VALUES(?,'en','Ready',?,?,?,?,?,?)",
          id,
          t.title,
          t.excerpt,
          JSON.stringify(t.blocks),
          (t.seo_title || "").trim(),
          (t.meta_description || "").trim(),
          (t.focus_keywords || "").trim(),
        ),
        log(action === "publish" && publish! > now ? "schedule" : action),
      ]);
      break;
    } catch (error) {
      if (/UNIQUE constraint failed: posts\.slug/.test(String(error))) {
        if (automatic) {
          p.slug = base + "-" + suffix;
          continue;
        }
        return result(
          { error: "That URL slug is already used by another post." },
          409,
        );
      }
      throw error;
    }
  }
  return result({ id, updated: now, publish, slug: p.slug });
}
const BLOB_API = "https://blob.vercel-storage.com";

export async function blobDelete(token: string, urls: string[]) {
  const res = await fetch(`${BLOB_API}/delete`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "x-api-version": "7",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ urls }),
  });
  return res.ok;
}
export async function storeMedia(env: Env, form: FormData, source = "") {
  const { DB, BLOB_READ_WRITE_TOKEN: token } = env,
    base = blobBase(token);
  if (!token || !base)
    return result(
      { error: "Configure BLOB_READ_WRITE_TOKEN before uploading media." },
      503,
    );
  const file = form.get("file"),
    alt = String(form.get("alt") || "").trim(),
    name = String(form.get("name") || "").trim();
  const ext =
    file instanceof File
      ? new Map([
          ["application/pdf", ".pdf"],
          ["video/mp4", ".mp4"],
          ["video/webm", ".webm"],
        ]).get(file.type)
      : "";
  if (ext === undefined)
    return result({ error: "Choose a PDF, MP4 or WebM file." }, 400);
  if (!alt && !ext) return result({ error: "Alternative text required." }, 400);
  const uuid = crypto.randomUUID(),
    id = uuid + ext;
  const files = new Map<string, File>();
  for (const key of keys(id)) {
    const part = ext && key === id ? file : form.get(key.slice(uuid.length));
    if (!(part instanceof File))
      return result(
        { error: "Include a WebP poster or both image sizes." },
        400,
      );
    const issue = await validateFile(part, key);
    if (issue) return result({ error: issue }, 400);
    files.set(key, part);
  }
  const uploaded: string[] = [];
  try {
    for (const [key, part] of files) {
      const res = await fetch(`${BLOB_API}/media/${key}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-api-version": "7",
          "x-content-type": mime(key),
          "x-add-random-suffix": "0",
          "Content-Type": mime(key),
        },
        body: await part.arrayBuffer(),
      });
      if (!res.ok) throw Error("Blob write failed");
      uploaded.push(`${base}/media/${key}`);
    }
    await DB.batch([
      DB.prepare("INSERT INTO media VALUES(?,?,?,?)").bind(
        id,
        alt,
        name,
        Date.now(),
      ),
      audit(DB, source + "upload_media", id),
    ]);
    return result({ id, alt, name });
  } catch {
    if (uploaded.length) await blobDelete(token, uploaded).catch(() => false);
    return result({ error: "Media upload failed. Please retry." }, 502);
  }
}

export const leadStatus = z.enum([
  "New",
  "Contacted",
  "Proposal sent",
  "Won",
  "Closed",
]);
export const leadSchema = z.object({
  id: z.number().int().positive(),
  status: leadStatus.optional(),
  notes: z.string().max(10000).optional(),
});
export async function updateLead(db: DB, input: unknown, source = "") {
  const parsed = leadSchema.safeParse(input);
  if (
    !parsed.success ||
    (parsed.data.status === undefined && parsed.data.notes === undefined)
  )
    return result({ error: "Invalid status or notes." }, 400);
  const { id, status, notes } = parsed.data;
  if (
    !(await db.prepare("SELECT id FROM enquiries WHERE id=?").bind(id).first())
  )
    return result({ error: "Unknown enquiry." }, 404);
  await db.batch([
    db
      .prepare(
        "UPDATE enquiries SET status=coalesce(?,status),notes=coalesce(?,notes) WHERE id=?",
      )
      .bind(status ?? null, notes ?? null, id),
    audit(db, source + "update_enquiry", String(id)),
  ]);
  return result({ ok: true });
}
export async function deleteLead(db: DB, input: unknown, source = "") {
  const parsed = z.object({ id: z.number().int().positive() }).safeParse(input);
  if (!parsed.success) return result({ error: "Invalid enquiry ID." }, 400);
  const { id } = parsed.data;
  if (
    !(await db.prepare("SELECT id FROM enquiries WHERE id=?").bind(id).first())
  )
    return result({ error: "Unknown enquiry." }, 404);
  await db.batch([
    db.prepare("DELETE FROM enquiries WHERE id=?").bind(id),
    audit(db, source + "delete_enquiry", String(id)),
  ]);
  return result({ ok: true });
}
const link = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => !v || !!https(v));
export const settingsSchema = z
  .strictObject({
    email: z.union([z.literal(""), z.email()]),
    whatsapp: z.string().regex(/^\d{7,15}$/),
    domain: link.refine(
      (v) => !v || (!!https(v) && v.replace(/\/$/, "") === new URL(v).origin),
    ),
    instagram: link,
    youtube: link,
    facebook: link,
    shareImage: link,
    location: z.string().max(250),
    analytics: z.enum(["off", "consent"]),
    gaMeasurementId: z
      .string()
      .trim()
      .refine((v) => !v || /^G-[A-Z0-9]+$/.test(v)),
    featuredReel: z
      .string()
      .max(100)
      .describe("Uploaded video ID or /media/ path, or empty to clear"),
    featuredReelPoster: z
      .string()
      .max(120)
      .describe("Optional WebP media ID or poster path"),
    featuredReelCaption: z.string().trim().max(150),
  })
  .partial();

export async function saveSettings(db: DB, input: unknown, source = "") {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success)
    return result(
      {
        error:
          "Check " +
          parsed.error.issues[0].path.join(".") +
          " and use valid HTTPS links.",
      },
      400,
    );
  const data = parsed.data;
  const s = { ...(await config(db)), ...data };
  s.domain = s.domain.replace(/\/$/, "");
  const exists = (id: string) =>
    db.prepare("SELECT id FROM media WHERE id=?").bind(id).first();
  if (s.featuredReel) {
    const id = s.featuredReel.replace(/^\/media\//, "");
    s.featuredReel = "/media/" + id;
    if (!videoUrl(s.featuredReel) || !(await exists(id)))
      return result({ error: "Choose an uploaded video." }, 400);
    if (data.featuredReel !== undefined && !data.featuredReelPoster)
      s.featuredReelPoster = "";
    if (!s.featuredReelPoster) s.featuredReelPoster = posterKey(s.featuredReel);
    if (s.featuredReelPoster !== posterKey(s.featuredReel)) {
      const img = s.featuredReelPoster
        .replace(/^\/media\//, "")
        .replace(/-480\.webp$/, "");
      if (!/^[a-f0-9-]+$/.test(img) || !(await exists(img)))
        return result({ error: "Choose a WebP poster." }, 400);
      s.featuredReelPoster = "/media/" + img + "-480.webp";
    }
  } else s.featuredReelPoster = "";
  await db.batch([
    db
      .prepare("INSERT OR REPLACE INTO settings VALUES(1,?)")
      .bind(JSON.stringify(s)),
    audit(db, source + "update_site_settings", Object.keys(data).join(",")),
  ]);
  return result({ ok: true });
}
