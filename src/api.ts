import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { config, posts, safe, blobBase, type App } from "./db";
import {
  needs,
  types,
  languages,
  MAX_MEDIA_BYTES,
  type Post,
} from "./data";
import { article } from "./reading";
const enc = new TextEncoder();
const hex = (v: ArrayBuffer) =>
  Array.from(new Uint8Array(v), (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );
async function sign(
  key: Uint8Array<ArrayBuffer>,
  msg: Uint8Array<ArrayBuffer>,
  hash = "SHA-256",
) {
  const k = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash },
    false,
    ["sign"],
  );
  return crypto.subtle.sign("HMAC", k, msg);
}
export async function totp(secret: string, step: number) {
  const bits = Array.from(secret, (x) =>
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(x).toString(2).padStart(5, "0"),
  ).join("");
  const key = new Uint8Array(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const msg = new Uint8Array(8);
  new DataView(msg.buffer).setUint32(4, step);
  const mac = await sign(key, msg, "SHA-1");
  return String(
    (new DataView(mac).getUint32(new Uint8Array(mac)[19] & 15) & 0x7fffffff) %
      1000000,
  ).padStart(6, "0");
}
async function verify(password: string, owner: any, code: string) {
  const k = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const h = hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: enc.encode(owner.salt),
        hash: "SHA-256",
        iterations: 100000,
      },
      k,
      256,
    ),
  );
  let diff = 0;
  for (let j = 0; j < h.length; j++)
    diff |= h.charCodeAt(j) ^ owner.password.charCodeAt(j);
  if (diff) return 0;
  const step = Math.floor(Date.now() / 30000);
  for (const n of [step, step - 1, step + 1])
    if ((await totp(owner.totp, n)) === code) return n;
  return 0;
}
const digest = async (secret: string, v: string) =>
  hex(await sign(enc.encode(secret), enc.encode(v)));
const day = 86400000;
export const api = new Hono<App>();
api.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  if (c.req.method !== "GET") {
    const origin = c.req.header("origin");
    if (
      origin &&
      (!/^https?:\/\//.test(origin) ||
        new URL(origin).host !== new URL(c.req.url).host)
    )
      return c.json({ error: "Origin mismatch" }, 403);
    if (
      !/^(application\/json|multipart\/form-data)/.test(
        c.req.header("content-type") || "",
      )
    )
      return c.json({ error: "Invalid content" }, 415);
  }
  await next();
});
api.use("*", bodyLimit({ maxSize: 9_000_000 }));
api.post("/enquiry", async (c) => {
  const env = c.env,
    d = await c.req.json<any>(),
    s = await config(env.DB);
  if (!env.TURNSTILE_SECRET || !env.TURNSTILE_SITE_KEY)
    return c.json({ saved: false, error: "Verification unavailable" });
  const data: Record<string, string> = {};
  for (const k of [
    "name",
    "contact",
    "business",
    "type",
    "budget",
    "timeline",
    "message",
    "source",
  ]) {
    data[k] = typeof d[k] === "string" ? d[k].trim() : "";
    if (data[k].length > (k === "message" || k === "source" ? 500 : 150))
      return c.json({ error: "Please shorten " + k }, 400);
  }
  if (
    !data.name ||
    !data.business ||
    !types.includes(data.type) ||
    !Array.isArray(d.need) ||
    !d.need.length ||
    d.need.length > needs.length ||
    !d.need.every((v: string) => needs.includes(v)) ||
    !/^([^\s@]+@[^\s@]+\.[^\s@]+|\+?[\d() .-]{7,24})$/.test(data.contact)
  )
    return c.json({ error: "Please check the required fields." }, 400);
  data.need = d.need.join(", ");
  const token = d["cf-turnstile-response"];
  if (!token) return c.json({ error: "Please complete verification." }, 400);
  const check = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET,
        response: token,
      }),
    },
  );
  if (!((await check.json()) as any).success)
    return c.json({ error: "Please complete verification again." }, 400);
  const { source, ...rest } = data;
  await env.DB.prepare(
    "INSERT INTO enquiries(created,data,source) VALUES(?,?,?)",
  )
    .bind(Date.now(), JSON.stringify(rest), source)
    .run();
  let emailed = false;
  if (env.RESEND_API_KEY && s.email)
    try {
      emailed = (
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + env.RESEND_API_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: s.email,
            to: [s.email],
            subject: "Website enquiry",
            text: Object.entries(data)
              .map(([k, v]) => k + ": " + v)
              .join("\n"),
          }),
          signal: AbortSignal.timeout(7000),
        })
      ).ok;
    } catch {}
  return c.json({ saved: true, emailed });
});
api.post("/event", async (c) => {
  const d = await c.req.json<any>();
  if (
    !/^\/(journal(\/[a-z0-9-]+)?|resources|menu)?$/.test(d.path) ||
    !["view", "depth", "time", "wa"].includes(d.event) ||
    ![d.reader, d.visit].every(
      (v) => typeof v === "string" && /^[\da-f-]{36}$/.test(v),
    ) ||
    !Number.isInteger(d.value) ||
    d.value < 0 ||
    d.value > 86400
  )
    return c.json({ error: "Invalid event" }, 400);
  if ((await config(c.env.DB)).analytics !== "off")
    await c.env.DB.prepare(
      "INSERT INTO events(created,path,reader,visit,event,value) VALUES(?,?,?,?,?,?)",
    )
      .bind(Date.now(), d.path, d.reader, d.visit, d.event, d.value)
      .run();
  return c.json({ ok: true });
});
api.post("/login", async (c) => {
  const { DB, SESSION_SECRET } = c.env;
  if (!SESSION_SECRET || SESSION_SECRET.length < 32)
    return c.json(
      { error: "SESSION_SECRET is missing or shorter than 32 characters." },
      503,
    );
  const ip = await digest(
    SESSION_SECRET,
    c.req.header("cf-connecting-ip") || "local",
  );
  const attempts = await DB.prepare(
    "SELECT COUNT(*) AS n FROM attempts WHERE ip=? AND created>?",
  )
    .bind(ip, Date.now() - 600000)
    .first<number>("n");
  if (Number(attempts) >= 6)
    return c.json(
      { error: "Too many attempts. Try again in ten minutes." },
      429,
    );
  const user = await DB.prepare("SELECT * FROM owner WHERE id=1").first<any>();
  if (!user)
    return c.json({ error: "Owner account has not been seeded." }, 503);
  const { email, password, code } = await c.req.json<any>();
  const n =
    email?.toLowerCase() === user.email
      ? await verify(password, user, code)
      : 0;
  if (
    !n ||
    !(
      await DB.prepare(
        "UPDATE owner SET last_code=? WHERE id=1 AND last_code<?",
      )
        .bind(n, n)
        .run()
    ).meta.changes
  ) {
    await DB.prepare("INSERT INTO attempts VALUES(?,?)")
      .bind(ip, Date.now())
      .run();
    return c.json(
      { error: "Check the login and use a fresh authenticator code." },
      401,
    );
  }
  const token = crypto.randomUUID() + crypto.randomUUID();
  await DB.prepare("INSERT INTO sessions VALUES(?,?)")
    .bind(await digest(SESSION_SECRET, token), Date.now())
    .run();
  setCookie(c, "owner", token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === "https:",
    sameSite: "Strict",
    path: "/api/admin",
  });
  return c.json({ ok: true });
});
api.use("/admin/*", async (c, next) => {
  const secret = c.env.SESSION_SECRET,
    token = getCookie(c, "owner");
  if (!secret || !token) return c.json({ error: "Sign in required." }, 401);
  const id = await digest(secret, token);
  if (
    !(
      await c.env.DB.prepare("UPDATE sessions SET seen=? WHERE id=? AND seen>?")
        .bind(Date.now(), id, Date.now() - 1800000)
        .run()
    ).meta.changes
  )
    return c.json({ error: "Session expired." }, 401);
  if (c.req.path.endsWith("/logout")) {
    await c.env.DB.prepare("DELETE FROM sessions WHERE id=?").bind(id).run();
    deleteCookie(c, "owner", { path: "/api/admin" });
    return c.json({ ok: true });
  }
  await next();
});
api.get("/admin/state", async (c) => {
  const {
    DB,
    BLOB_READ_WRITE_TOKEN,
    RESEND_API_KEY,
    TURNSTILE_SECRET,
    TURNSTILE_SITE_KEY,
  } = c.env;
  const s = await config(DB);
  const missing = Object.entries({
    BLOB_READ_WRITE_TOKEN,
    RESEND_API_KEY,
    TURNSTILE_SECRET,
    TURNSTILE_SITE_KEY,
    "Professional email": s.email,
    Domain: s.domain,
  })
    .filter(([, v]) => !v)
    .map(([k]) => k);
  const [list, inbox, media, audit] = await Promise.all([
    posts(DB, true),
    ...["enquiries", "media", "audit"].map((t) =>
      DB.prepare("SELECT * FROM " + t + " ORDER BY created DESC").all(),
    ),
  ] as const);
  return c.json({
    posts: list,
    inbox: inbox.results,
    media: media.results,
    audit: audit.results,
    settings: s,
    missing,
  });
});
api.get("/admin/stats", async (c) => {
  const days = Number(c.req.query("days")),
    cut = Date.now() - ([7, 30, 90].includes(days) ? days : 30) * day;
  const data = await c.env.DB.prepare(
    `SELECT path,substr(datetime((created+19800000)/1000,'unixepoch'),1,10) date,visit,reader,max(event='view') views,max(CASE WHEN event='time' THEN value ELSE 0 END) seconds,max(CASE WHEN event='depth' THEN value ELSE 0 END) depth,sum(event='wa') wa FROM events WHERE created>=? GROUP BY visit,path`,
  )
    .bind(cut)
    .all();
  return c.json(data.results);
});
api.post("/admin/post", async (c) => {
  const db = c.env.DB;
  const {
    post: p,
    action,
    confirm,
  } = (await c.req.json<any>()) as {
    post: Post;
    action: string;
    confirm: string;
  };
  const now = Date.now();
  const old = p.id
    ? await db
        .prepare("SELECT * FROM posts WHERE id=?")
        .bind(p.id)
        .first<Post>()
    : null;
  if (p.id && !old) return c.json({ error: "Post no longer exists." }, 404);
  const stmt = (sql: string, ...v: any[]) => db.prepare(sql).bind(...v);
  const log = (a: string) =>
    stmt(
      "INSERT INTO audit(created,action,slug) VALUES(?,?,?)",
      now,
      a,
      old?.slug || p.slug,
    );
  if (old && ["delete", "trash", "restore"].includes(action)) {
    if (action === "delete" && (!old.trash || confirm !== old.slug))
      return c.json({ error: "Type the exact slug to delete." }, 400);
    await db.batch([
      log(action),
      action === "delete"
        ? stmt("DELETE FROM posts WHERE id=?", p.id)
        : stmt(
            "UPDATE posts SET trash=?,updated=? WHERE id=?",
            action === "trash" ? now : null,
            now,
            p.id,
          ),
    ]);
    return c.json({ ok: true });
  }
  if (old && old.updated !== p.updated)
    return c.json(
      { error: "Another edit was saved. Reload before editing." },
      409,
    );
  if (
    (action === "publish" || (action === "save" && old?.publish)) &&
    (!p.slug || !p.translations.en.title.trim())
  )
    return c.json({ error: "Enter an English title and slug." }, 400);
  if (!p.slug) p.slug = "draft-" + crypto.randomUUID();
  if (
    !/^[a-z0-9-]+$/.test(p.slug) ||
    (await stmt(
      "SELECT id FROM posts WHERE slug=? AND id!=?",
      p.slug,
      p.id || 0,
    ).first())
  )
    return c.json(
      {
        error:
          "Choose a unique slug with lowercase letters, digits and hyphens.",
      },
      400,
    );
  const publish =
    action === "publish"
      ? p.publish && p.publish > now
        ? p.publish
        : now
      : action === "draft"
        ? null
        : old?.publish || null;
  const id = p.id || Math.floor(Math.random() * 1e12) + 100;
  const batch = [
    stmt(
      "INSERT INTO posts VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET slug=excluded.slug,category=excluded.category,level=excluded.level,publish=excluded.publish,updated=excluded.updated",
      id,
      p.slug,
      p.category,
      p.level,
      publish,
      null,
      now,
    ),
  ];
  for (const [lang, t] of Object.entries(p.translations)) {
    if (!Object.hasOwn(languages, lang) || !Array.isArray(t.blocks))
      return c.json({ error: "Invalid translation." }, 400);
    for (const b of t.blocks)
      if (
        b.image &&
        (!b.alt?.trim() || !/^\/(examples|media)\/[a-z0-9-]+$/.test(b.image))
      )
        return c.json(
          { error: "Choose an image and enter its alternative text." },
          400,
        );
    batch.push(
      stmt(
        "INSERT OR REPLACE INTO translations VALUES(?,?,?,?,?,?)",
        id,
        lang,
        lang === "en" ? "Ready" : t.status,
        t.title,
        t.excerpt,
        JSON.stringify(t.blocks),
      ),
    );
  }
  if (action === "publish")
    batch.push(log(publish! > now ? "schedule" : "publish"));
  await db.batch(batch);
  return c.json({ id, updated: now, publish, slug: p.slug });
});
api.post("/admin/preview", async (c) => {
  const { post, lang } = await c.req.json<any>();
  return c.html(article(post, [], lang, await config(c.env.DB), "", true));
});
api.post("/admin/inbox", async (c) => {
  const { id, status, notes } = await c.req.json<any>();
  if (!["New", "Contacted", "Proposal sent", "Won", "Closed"].includes(status))
    return c.json({ error: "Invalid status" }, 400);
  await c.env.DB.prepare("UPDATE enquiries SET status=?,notes=? WHERE id=?")
    .bind(status, notes, id)
    .run();
  return c.json({ ok: true });
});
api.post("/admin/settings", async (c) => {
  const s = await config(c.env.DB),
    data = await c.req.json<any>();
  for (const key of [
    "email",
    "whatsapp",
    "domain",
    "instagram",
    "youtube",
    "facebook",
    "shareImage",
    "location",
    "analytics",
  ] as const) {
    const v = String(data[key] || "").trim();
    if (
      (v &&
        ["domain", "instagram", "youtube", "facebook", "shareImage"].includes(
          key,
        ) &&
        !safe(v)) ||
      (key === "whatsapp" && !/^\d{7,15}$/.test(v)) ||
      (key === "email" && v && !/^\S+@\S+\.\S+$/.test(v))
    )
      return c.json(
        { error: "Check " + key + " and include https:// in links." },
        400,
      );
    s[key] = key === "domain" ? v.replace(/\/$/, "") : v;
  }
  await c.env.DB.prepare("INSERT OR REPLACE INTO settings VALUES(1,?)")
    .bind(JSON.stringify(s))
    .run();
  return c.json({ ok: true });
});
const BLOB_API = "https://blob.vercel-storage.com";
const MEDIA_VARIANTS = ["-480.webp", "-1200.webp"] as const;
async function blobDelete(token: string, urls: string[]) {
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
api.post("/admin/media", async (c) => {
  const { DB, BLOB_READ_WRITE_TOKEN: token } = c.env,
    base = blobBase(token);
  if (!token || !base)
    return c.json(
      { error: "Configure BLOB_READ_WRITE_TOKEN before uploading media." },
      503,
    );
  const form = await c.req.formData(),
    id = crypto.randomUUID(),
    alt = String(form.get("alt") || "").trim();
  if (!alt) return c.json({ error: "Alternative text required" }, 400);
  const files: Array<readonly [string, File]> = [];
  for (const suffix of MEDIA_VARIANTS) {
    const f = form.get(suffix);
    if (!(f instanceof File) || f.type !== "image/webp")
      return c.json({ error: "Images must be WebP." }, 400);
    if (!f.size || f.size > MAX_MEDIA_BYTES)
      return c.json({ error: "Each WebP image must be under 250 KB." }, 400);
    files.push([suffix, f]);
  }
  const uploaded: string[] = [];
  for (const [suffix, f] of files) {
    const res = await fetch(`${BLOB_API}/media/${id}${suffix}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "x-api-version": "7",
        "x-content-type": "image/webp",
        "x-add-random-suffix": "0",
        "Content-Type": "image/webp",
      },
      body: await f.arrayBuffer(),
    });
    if (!res.ok) {
      // Remove any already-uploaded variant so failed uploads leave no orphans in Vercel Blob.
      if (uploaded.length) await blobDelete(token, uploaded);
      return c.json({ error: "Media upload failed." }, 502);
    }
    const data = (await res.json()) as { url?: string };
    uploaded.push(data.url || `${base}/media/${id}${suffix}`);
  }
  await DB.prepare("INSERT INTO media VALUES(?,?,?,?)")
    .bind(id, alt, String(form.get("name")), Date.now())
    .run();
  return c.json({ id });
});
api.post("/admin/remove", async (c) => {
  const { id, force } = await c.req.json<any>();
  const { DB, BLOB_READ_WRITE_TOKEN: token } = c.env,
    base = blobBase(token);
  if (!token || !base)
    return c.json(
      { error: "Configure BLOB_READ_WRITE_TOKEN before removing media." },
      503,
    );
  if (
    !force &&
    (await DB.prepare("SELECT post FROM translations WHERE instr(blocks,?)>0")
      .bind(id)
      .first())
  )
    return c.json({ error: "This image is in use." }, 409);
  if (
    !(await blobDelete(
      token,
      MEDIA_VARIANTS.map((v) => `${base}/media/${id}${v}`),
    ))
  )
    return c.json({ error: "Failed to remove image from storage." }, 502);
  await DB.prepare("DELETE FROM media WHERE id=?").bind(id).run();
  return c.json({ ok: true });
});
api.get("/session", async (c) => {
  const { DB, SESSION_SECRET } = c.env;
  if (!SESSION_SECRET || SESSION_SECRET.length < 32)
    return c.json({
      warning:
        "Configure SESSION_SECRET (32 characters minimum) before signing in.",
    });
  if (!(await DB.prepare("SELECT id FROM owner WHERE id=1").first()))
    return c.json({ warning: "Seed the owner account before signing in." });
  const id = await digest(SESSION_SECRET, getCookie(c, "owner") || "");
  return c.json({
    signed: !!(await DB.prepare("SELECT id FROM sessions WHERE id=? AND seen>?")
      .bind(id, Date.now() - 1800000)
      .first()),
  });
});
