import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { config, posts, blobBase, type App } from "./db";
import { needs, types, type Post } from "./data";
import { wa } from "../site.config";
import { keys, mime } from "./media";
import { validatePost } from "./validation";
import { article } from "./reading";
import {
  savePost,
  saveSettings,
  storeMedia,
  updateLead,
  deleteLead,
  blobDelete,
} from "./management";
import { digest, authenticateOwner } from "./auth";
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
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const istOffset = 5.5 * 3600000;
function addBusinessDays(nowMs: number, count: number) {
  const d = new Date(nowMs + istOffset);
  let added = 0;
  while (added < count) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dayOfWeek = d.getUTCDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) added++;
  }
  return d;
}
function fmtISTDate(d: Date) {
  return d.toLocaleDateString("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
function icsDate(d: Date) {
  return d.toISOString().slice(0, 10).replaceAll("-", "");
}
function replyWindowIST(nowMs: number) {
  const first = addBusinessDays(nowMs, 1);
  const second = addBusinessDays(nowMs, 2);
  const nextAfterSecond = new Date(second.getTime() + day);
  return {
    first: fmtISTDate(first),
    second: fmtISTDate(second),
    label: `${fmtISTDate(first)} – ${fmtISTDate(second)}`,
    submittedIST: new Date(nowMs).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    dtStart: icsDate(first),
    dtEnd: icsDate(nextAfterSecond),
  };
}
function buildReminderIcs(
  business: string,
  dtStart: string,
  dtEnd: string,
  origin: string,
  ownerEmail: string,
) {
  const safe = (v: string) =>
    v.replaceAll("\\", "\\\\").replaceAll(",", "\\,").replaceAll(";", "\\;").replaceAll("\n", " ");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Your Life Turner//Enquiry//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${crypto.randomUUID()}@yourlifeturner.in`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${safe(`Expected reply from Your Life Turner — ${business}`)}`,
    `DESCRIPTION:${safe(`Follow-up window for your enquiry submitted at ${origin}. Reach us at ${ownerEmail} if urgent.`)}`,
    `URL:${origin}/contact`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const bytes = new TextEncoder().encode(ics);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
api.post("/enquiry", async (c) => {
  const env = c.env,
    d = await c.req.json<any>(),
    s = await config(env.DB);
  // Silent honeypot drop for automated spam bots
  if (typeof d?.website === "string" && d.website.trim())
    return c.json({ saved: true, emailed: false, visitorEmailed: false });
  const unavailable = { saved: false, code: "verification", error: "Verification unavailable" };
  if (!env.TURNSTILE_SECRET || !env.TURNSTILE_SITE_KEY)
    return c.json(unavailable);
  const ipAddr = c.req.header("cf-connecting-ip") || "local";
  if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 32) {
    const ipKey = await digest(env.SESSION_SECRET, "enq:" + ipAddr);
    const recent = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM attempts WHERE ip=? AND created>?",
    )
      .bind(ipKey, Date.now() - 600000)
      .first<number>("n");
    if (Number(recent) >= 6)
      return c.json(
        { error: "Please wait a few minutes before sending another enquiry." },
        429,
      );
    await env.DB.prepare("INSERT INTO attempts VALUES(?,?)")
      .bind(ipKey, Date.now())
      .run();
  }
  const data: Record<string, string> = {};
  for (const k of [
    "name",
    "contact",
    "email",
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
    !/^([^\s@]+@[^\s@]+\.[^\s@]+|\+?[\d() .-]{7,24})$/.test(data.contact) ||
    (data.email && !emailRe.test(data.email))
  )
    return c.json({ error: "Please check the required fields." }, 400);
  if (!data.email) delete data.email;
  data.need = d.need.join(", ");
  const token = d["cf-turnstile-response"];
  if (typeof token !== "string" || !token || token.length > 2048)
    return c.json({ saved: false, code: "verification", error: "Please complete verification." }, 400);
  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET,
    response: token,
  });
  if (ipAddr !== "local") body.set("remoteip", ipAddr);
  let verified = false;
  try {
    const check = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body,
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!check.ok)
      return c.json(unavailable, 503);
    verified = !!((await check.json()) as any).success;
  } catch {
    return c.json(unavailable, 503);
  }
  if (!verified)
    return c.json({ saved: false, code: "verification", error: "Please complete verification again." }, 400);
  const { source, ...rest } = data;
  const created = Date.now();
  await env.DB.prepare(
    "INSERT INTO enquiries(created,data,source) VALUES(?,?,?)",
  )
    .bind(created, JSON.stringify(rest), source)
    .run();
  const origin = (s.domain || new URL(c.req.url).origin).replace(/\/$/, "");
  const win = replyWindowIST(created);
  const visitorEmail =
    (data.email && emailRe.test(data.email) ? data.email : "") ||
    (emailRe.test(data.contact) ? data.contact : "");
  const lines = [
    ["Name", data.name],
    ["Phone / Contact", data.contact],
    ["Email", data.email || (emailRe.test(data.contact) ? data.contact : "")],
    ["Business", data.business],
    ["Business Type", data.type],
    ["Interested In", data.need],
    ["Budget", data.budget],
    ["Timeline", data.timeline],
    ["Message", data.message],
    ["Submitted (IST)", win.submittedIST],
    ["Expected Reply Window", `${win.label} (IST)`],
    ["Source", source || "/"],
  ].filter(([, v]) => v);
  const esc = (v: string) =>
    v
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const tasks: Promise<unknown>[] = [];
  let emailIdx = -1;
  let visitorIdx = -1;
  const fromAddr = env.RESEND_FROM || s.email;
  const from = fromAddr ? `${s.name} <${fromAddr}>` : "";
  if (env.RESEND_API_KEY && s.email && from) {
    emailIdx = tasks.length;
    tasks.push(
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [s.email],
          ...(visitorEmail ? { reply_to: visitorEmail } : {}),
          subject: `New enquiry: ${data.name} (${data.business})`,
          text:
            lines.map(([k, v]) => `${k}: ${v}`).join("\n") +
            `\n\nOpen dashboard: ${origin}/admin#enquiries`,
          html:
            `<h2>New website enquiry</h2><p><strong>Reply by:</strong> ${esc(win.label)} (IST)</p><table style="border-collapse:collapse;font-family:sans-serif">` +
            lines
              .map(
                ([k, v]) =>
                  `<tr><td style="padding:6px 12px 6px 0;font-weight:700;vertical-align:top">${esc(k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>`,
              )
              .join("") +
            `</table><p><a href="${esc(origin)}/admin#enquiries">Open Enquiries in Owner dashboard</a></p>`,
        }),
        signal: AbortSignal.timeout(7000),
      }),
    );
    if (visitorEmail) {
      visitorIdx = tasks.length;
      const summaryLines = [
        ["Business", data.business],
        ["Business Type", data.type],
        ["Interested In", data.need],
        ["Budget", data.budget],
        ["Timeline", data.timeline],
        ["Message", data.message],
      ].filter(([, v]) => v);
      const waLink = wa(
        s,
        `Hi, I just submitted an enquiry for ${data.business}.`,
      );
      tasks.push(
        fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + env.RESEND_API_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from,
            to: [visitorEmail],
            reply_to: s.email,
            subject: `Enquiry received — ${s.name} (reply window: ${win.first} – ${win.second})`,
            text: [
              `Hi ${data.name},`,
              "",
              `Thank you for contacting ${s.name}! Your enquiry details have been saved safely.`,
              `We will review your request and reply within 1–2 business days:`,
              `Expected reply dates: ${win.label} (IST)`,
              "",
              "Summary of your enquiry:",
              ...summaryLines.map(([k, v]) => `- ${k}: ${v}`),
              "",
              `For urgent help, message on WhatsApp: ${waLink}`,
              `Or reply directly to this email (${s.email}).`,
              "",
              `— ${s.owner}, ${s.name}`,
              origin,
            ].join("\n"),
            html: `<div style="font-family:sans-serif;max-width:600px;margin:auto;border:2px solid #1b1915;border-radius:12px;overflow:hidden;background:#fff9ec;color:#1b1915">
              <div style="background:#ffda22;padding:18px 22px;border-bottom:2px solid #1b1915">
                <strong style="font-size:18px">${esc(s.name)}</strong>
              </div>
              <div style="padding:22px">
                <h2 style="margin:0 0 10px;font-size:22px">Hi ${esc(data.name)}, your details are saved!</h2>
                <p style="margin:0 0 16px;line-height:1.5">Thank you for reaching out. We will review your enquiry and connect with you within <strong>1–2 business days</strong>.</p>
                <div style="background:#fff;border:2px solid #1b1915;border-radius:8px;padding:14px 16px;margin:0 0 18px">
                  <div style="font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#5a5a55;font-weight:700">Expected reply calendar dates (IST)</div>
                  <div style="font-size:19px;font-weight:800;margin-top:4px">${esc(win.label)}</div>
                </div>
                <table style="border-collapse:collapse;width:100%;font-size:14px;margin-bottom:18px">
                  ${summaryLines.map(([k, v]) => `<tr><td style="padding:5px 10px 5px 0;font-weight:700;vertical-align:top;width:130px">${esc(k)}</td><td style="padding:5px 0">${esc(v)}</td></tr>`).join("")}
                </table>
                <p style="margin:0 0 14px;font-size:14px">A calendar reminder (<code>reply-reminder.ics</code>) is attached so you can save this follow-up window.</p>
                <a href="${esc(waLink)}" style="display:inline-block;background:#ffda22;color:#1b1915;text-decoration:none;font-weight:700;padding:10px 18px;border:2px solid #1b1915;border-radius:999px">Urgent? Message on WhatsApp</a>
                <p style="margin:20px 0 0;font-size:13px;color:#5a5a55">— ${esc(s.owner)}, ${esc(s.name)} · <a href="${esc(origin)}" style="color:#1b1915">${esc(origin.replace(/^https?:\/\//, ""))}</a></p>
              </div>
            </div>`,
            attachments: [
              {
                filename: "reply-reminder.ics",
                content: buildReminderIcs(
                  data.business,
                  win.dtStart,
                  win.dtEnd,
                  origin,
                  s.email,
                ),
              },
            ],
          }),
          signal: AbortSignal.timeout(7000),
        }),
      );
    }
  }
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    tasks.push(
      fetch(
        `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: env.TELEGRAM_CHAT_ID,
            parse_mode: "HTML",
            disable_web_page_preview: true,
            text:
              `<b>New Website Enquiry</b>\n\n` +
              lines.map(([k, v]) => `<b>${esc(k)}:</b> ${esc(v)}`).join("\n") +
              `\n\n<a href="${esc(origin)}/admin#enquiries">Open Owner Dashboard</a>`,
          }),
          signal: AbortSignal.timeout(7000),
        },
      ),
    );
  }
  if (env.ENQUIRY_WEBHOOK_URL && /^https:\/\//.test(env.ENQUIRY_WEBHOOK_URL)) {
    tasks.push(
      fetch(env.ENQUIRY_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "enquiry.created",
          created,
          source: source || "/",
          data: rest,
        }),
        signal: AbortSignal.timeout(7000),
      }),
    );
  }
  const settled = tasks.length ? await Promise.allSettled(tasks) : [];
  const emailed =
    emailIdx >= 0 &&
    settled[emailIdx]?.status === "fulfilled" &&
    (settled[emailIdx] as PromiseFulfilledResult<Response>).value.ok;
  const visitorEmailed =
    visitorIdx >= 0 &&
    settled[visitorIdx]?.status === "fulfilled" &&
    (settled[visitorIdx] as PromiseFulfilledResult<Response>).value.ok;
  const message = visitorEmailed
    ? `Your details have been saved and a confirmation email has been sent. We will reply within 1–2 business days (${win.label} IST).`
    : `Your details have been saved. We will contact you within 1–2 business days (${win.label} IST).`;
  return c.json({
    saved: true,
    emailed,
    visitorEmailed,
    replyWindow: win.label,
    message,
  });
});
api.post("/event", async (c) => {
  const d = await c.req.json<any>();
  if (
    !/^\/(blog(\/[a-z0-9-]+)?|menu)?$/.test(d.path) ||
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
  const failure = await authenticateOwner(
    c.env,
    c.req.header("cf-connecting-ip") || "local",
    await c.req.json(),
  );
  if (failure) return failure;
  const token = crypto.randomUUID() + crypto.randomUUID();
  await DB.prepare("INSERT INTO sessions VALUES(?,?)")
    .bind(await digest(SESSION_SECRET!, token), Date.now())
    .run();
  setCookie(c, "owner", token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === "https:",
    sameSite: "Strict",
    path: "/api/admin",
  });
  return c.json({ ok: true });
});
api.on("GET", ["/session", "/admin/session"], async (c) => {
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
api.use("/admin/*", async (c, next) => {
  const secret = c.env.SESSION_SECRET,
    token = getCookie(c, "owner");
  if (!secret || !token) return c.json({ error: "Sign in required." }, 401);
  const id = await digest(secret, token);
  const active = c.req.method === "GET" && c.req.path.endsWith("/inbox-check")
    ? !!(
        await c.env.DB.prepare("SELECT id FROM sessions WHERE id=? AND seen>?")
          .bind(id, Date.now() - 1800000)
          .first()
      )
    : !!(
        await c.env.DB.prepare("UPDATE sessions SET seen=? WHERE id=? AND seen>?")
          .bind(Date.now(), id, Date.now() - 1800000)
          .run()
      ).meta.changes;
  if (!active) return c.json({ error: "Session expired." }, 401);
  if (c.req.path.endsWith("/logout")) {
    await c.env.DB.prepare("DELETE FROM sessions WHERE id=?").bind(id).run();
    deleteCookie(c, "owner", { path: "/api/admin" });
    return c.json({ ok: true });
  }
  await next();
});
api.get("/admin/inbox-check", async (c) => {
  const row = await c.env.DB.prepare(
    "SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN status='New' THEN 1 ELSE 0 END),0) AS unread, COALESCE(MAX(id),0) AS latestId FROM enquiries",
  ).first<{ total: number; unread: number; latestId: number }>();
  return c.json(row || { total: 0, unread: 0, latestId: 0 });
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
  const [list, inbox, audit] = await Promise.all([
    posts(DB, true),
    ...["enquiries", "audit"].map((t) =>
      DB.prepare("SELECT * FROM " + t + " ORDER BY created DESC").all(),
    ),
  ] as const);
  return c.json({
    posts: list,
    inbox: inbox.results,
    audit: audit.results,
    settings: s,
    mcp: {
      bearer: !!c.env.MCP_API_TOKEN,
      oauth: !!c.env.SESSION_SECRET && c.env.SESSION_SECRET.length >= 32,
      endpoint: new URL("/mcp", c.req.url).href,
    },
    alerts: {
      email: !!(RESEND_API_KEY && s.email),
      telegram: !!(c.env.TELEGRAM_BOT_TOKEN && c.env.TELEGRAM_CHAT_ID),
      webhook: !!(
        c.env.ENQUIRY_WEBHOOK_URL && /^https:\/\//.test(c.env.ENQUIRY_WEBHOOK_URL)
      ),
    },
    missing,
  });
});
api.get("/admin/stats", async (c) => {
  const days = Number(c.req.query("days")),
    cut = Date.now() - ([7, 30, 90].includes(days) ? days : 30) * day;
  const data = await c.env.DB.prepare(
    `SELECT path,substr(datetime((created+19800000)/1000,'unixepoch'),1,10) date,visit,reader,max(event='view') views,max(CASE WHEN event='time' THEN value ELSE 0 END) seconds,max(CASE WHEN event='depth' THEN value ELSE 0 END) depth,sum(event='wa') wa FROM events WHERE created>=? AND (path IN ('/','/menu','/blog') OR path LIKE '/blog/%') GROUP BY visit,path`,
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
  return savePost(db, p, action, confirm);
});
api.post("/admin/preview", async (c) => {
  const { post } = await c.req.json<{ post: Post }>();
  const issue = validatePost(post);
  if (issue) return c.json({ error: issue }, 400);
  return c.html(article(post, [], await config(c.env.DB), "", true));
});
api.post("/admin/inbox", async (c) => {
  const d = await c.req.json<any>();
  return d?.action === "delete"
    ? deleteLead(c.env.DB, d)
    : updateLead(c.env.DB, d);
});
api.post("/admin/settings", async (c) =>
  saveSettings(c.env.DB, await c.req.json()),
);
api.post("/admin/media", async (c) =>
  storeMedia(c.env, await c.req.formData()),
);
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
    typeof id !== "string" ||
    !keys(id).every(mime) ||
    !(await DB.prepare("SELECT id FROM media WHERE id=?").bind(id).first())
  )
    return c.json({ error: "Unknown media file." }, 404);
  const settings = await config(DB);
  if (
    settings.featuredReel === "/media/" + id ||
    settings.featuredReelPoster === "/media/" + id + "-480.webp"
  )
    return c.json(
      { error: "Remove the featured reel in Settings first." },
      409,
    );
  if (
    !force &&
    (await DB.prepare("SELECT post FROM translations WHERE instr(blocks,?)>0")
      .bind(id)
      .first())
  )
    return c.json({ error: "This file is in use." }, 409);
  if (
    !(await blobDelete(
      token,
      keys(id).map((key) => `${base}/media/${key}`),
    ))
  )
    return c.json({ error: "Failed to remove file from storage." }, 502);
  await DB.prepare("DELETE FROM media WHERE id=?").bind(id).run();
  return c.json({ ok: true });
});
