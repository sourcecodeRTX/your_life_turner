import { theme } from "./assets";
import { Buffer } from "node:buffer";
import { Hono, type Context } from "hono";
import { html } from "hono/html";
import { bodyLimit } from "hono/body-limit";
import { getCookie, setCookie } from "hono/cookie";
import { cors } from "hono/cors";
import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
import { authenticateOwner, digest } from "./auth";
import { https } from "./media";
import type { App } from "./db";

const random = () => crypto.randomUUID() + crypto.randomUUID();
const sha = async (value: string) =>
  new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
  );
const scope = "site:manage";
const methods = ["none", "client_secret_basic", "client_secret_post"] as const;
const grants = ["authorization_code", "refresh_token"] as const;
type Client = {
  id: string;
  name: string;
  redirects: string;
  method: string;
  secret: string | null;
};
const origin = (c: Context<App>) => new URL(c.req.url).origin;
const resource = (c: Context<App>) => origin(c) + "/mcp";
const client = (c: Context<App>, id: string) =>
  c.env.DB.prepare("SELECT * FROM mcp_clients WHERE id=?")
    .bind(id)
    .first<Client>();
const ready = (c: Context<App>) => (c.env.SESSION_SECRET?.length ?? 0) >= 32;
const hash = (c: Context<App>, value: string) =>
  digest(c.env.SESSION_SECRET!, "oauth:" + value);

export async function authorized(c: Context<App>) {
  const token = c.req
    .header("Authorization")
    ?.match(/^Bearer ([^\s]{1,2048})$/i)?.[1];
  if (!token) return false;
  const key = c.env.MCP_API_TOKEN;
  if (key && timingSafeEqual(await sha(token), await sha(key))) return true;
  return (
    ready(c) &&
    !!(await c.env.DB.prepare(
      "SELECT 1 FROM mcp_tokens WHERE access_hash=? AND resource=? AND expires>?",
    )
      .bind(await hash(c, token), resource(c), Date.now())
      .first())
  );
}
export const oauth = new Hono<App>();
const crossOrigin = cors({
  origin: "*",
  allowMethods: ["GET", "POST", "OPTIONS"],
  allowHeaders: [
    "Authorization",
    "Content-Type",
    "Mcp-Session-Id",
    "MCP-Protocol-Version",
    "Last-Event-ID",
  ],
  exposeHeaders: ["WWW-Authenticate", "Mcp-Session-Id"],
});
for (const path of [
  "/mcp",
  "/.well-known/*",
  "/oauth/register",
  "/oauth/token",
])
  oauth.use(path, crossOrigin);
oauth.on(
  "GET",
  [
    "/.well-known/oauth-protected-resource",
    "/.well-known/oauth-protected-resource/mcp",
  ],
  (c) =>
    c.json({
      resource: resource(c),
      authorization_servers: [origin(c)],
      scopes_supported: [scope],
      bearer_methods_supported: ["header"],
    }),
);
oauth.get("/.well-known/oauth-authorization-server", (c) =>
  c.json({
    issuer: origin(c),
    authorization_endpoint: origin(c) + "/oauth/authorize",
    registration_endpoint: origin(c) + "/oauth/register",
    token_endpoint: origin(c) + "/oauth/token",
    grant_types_supported: grants,
    token_endpoint_auth_methods_supported: methods,
    response_types_supported: ["code"],
    code_challenge_methods_supported: ["S256"],
    scopes_supported: [scope],
  }),
);
oauth.use("/oauth/*", bodyLimit({ maxSize: 32768 }), async (c, next) => {
  c.header("Cache-Control", "no-store");
  c.header("Referrer-Policy", "same-origin");
  c.header("X-Frame-Options", "DENY");
  c.header(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  if (!ready(c)) return c.json({ error: "temporarily_unavailable" }, 503);
  await next();
});
const registration = z.object({
  client_name: z.string().trim().min(1).max(100).default("Unnamed client"),
  redirect_uris: z
    .array(
      z
        .string()
        .max(2048)
        .refine((v) => {
          if (v.includes("#") || /[\\\s]/.test(v) || !URL.canParse(v))
            return false;
          const u = new URL(v);
          return (
            !!https(v) ||
            (u.protocol === "http:" &&
              !u.username &&
              !u.password &&
              ["127.0.0.1", "[::1]", "localhost"].includes(u.hostname))
          );
        }),
    )
    .min(1)
    .max(10),
  token_endpoint_auth_method: z.enum(methods).default("none"),
  grant_types: z.array(z.enum(grants)).optional(),
  response_types: z.array(z.literal("code")).optional(),
});
oauth.post("/oauth/register", async (c) => {
  if (!c.req.header("Content-Type")?.startsWith("application/json"))
    return c.json({ error: "invalid_client_metadata" }, 400);
  const parsed = registration.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "invalid_client_metadata" }, 400);
  const { DB } = c.env;
  const ip = await hash(
    c,
    "register:" + (c.req.header("cf-connecting-ip") || "local"),
  );
  const now = Date.now();
  if (
    Number(
      await DB.prepare(
        "SELECT COUNT(*) n FROM attempts WHERE ip=? AND created>?",
      )
        .bind(ip, now - 600000)
        .first("n"),
    ) >= 30
  )
    return c.json({ error: "temporarily_unavailable" }, 429);
  const data = parsed.data,
    id = crypto.randomUUID(),
    secret = data.token_endpoint_auth_method === "none" ? null : random();
  await DB.batch([
    DB.prepare("INSERT INTO attempts VALUES(?,?)").bind(ip, now),
    DB.prepare("INSERT INTO mcp_clients VALUES(?,?,?,?,?,?)").bind(
      id,
      data.client_name,
      JSON.stringify(data.redirect_uris),
      data.token_endpoint_auth_method,
      secret ? await hash(c, secret) : null,
      now,
    ),
  ]);
  return c.json(
    {
      ...data,
      client_id: id,
      client_id_issued_at: Math.floor(now / 1000),
      ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
      grant_types: grants,
      response_types: ["code"],
      scope,
    },
    201,
  );
});

oauth.on(["GET", "POST"], "/oauth/authorize", async (c) => {
  const q = new URL(c.req.url).searchParams;
  const app = await client(c, q.get("client_id") || "");
  const redirect = q.get("redirect_uri") || "",
    challenge = q.get("code_challenge") || "";
  if (
    !app ||
    !JSON.parse(app.redirects).includes(redirect) ||
    q.get("response_type") !== "code" ||
    q.get("code_challenge_method") !== "S256" ||
    !/^[\w-]{43}$/.test(challenge) ||
    (q.has("resource") && q.get("resource") !== resource(c)) ||
    (q.get("scope") && q.get("scope") !== scope)
  )
    return c.json({ error: "invalid_request" }, 400);
  const cookie = "mcp_consent";
  const csrf = (nonce: string) => hash(c, nonce + ":" + q.toString());
  const callback = new URL(redirect);
  if (q.has("state")) callback.searchParams.set("state", q.get("state")!);
  if (c.req.method === "POST") {
    const nonce = getCookie(c, cookie);
    if (
      !nonce ||
      c.req.header("origin") !== origin(c) ||
      !c.req
        .header("Content-Type")
        ?.startsWith("application/x-www-form-urlencoded")
    )
      return c.json({ error: "invalid_request" }, 403);
    const form = Object.fromEntries(new URLSearchParams(await c.req.text()));
    if (form.csrf !== (await csrf(nonce)))
      return c.json({ error: "invalid_request" }, 403);
    if (form.consent !== "allow") {
      callback.searchParams.set("error", "access_denied");
      return c.redirect(callback.href, 303);
    }
    const failure = await authenticateOwner(
      c.env,
      c.req.header("cf-connecting-ip") || "local",
      form,
    );
    if (failure) return failure;
    const code = random();
    await c.env.DB.prepare("INSERT INTO mcp_codes VALUES(?,?,?,?,?,?)")
      .bind(
        await hash(c, code),
        app.id,
        redirect,
        challenge,
        resource(c),
        Date.now() + 120000,
      )
      .run();
    callback.searchParams.set("code", code);
    return c.redirect(callback.href, 303);
  }
  const nonce = random();
  setCookie(c, cookie, nonce, {
    httpOnly: true,
    sameSite: "Strict",
    secure: origin(c).startsWith("https:"),
    path: "/oauth/authorize",
    maxAge: 600,
  });
  return c.html(
    html`<!doctype html>
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width,initial-scale=1" />
          <title>Connect Your Life Turner</title>
          <link rel="stylesheet" href="${theme}" />
        </head>
        <body id="admin">
          <main class="wrap">
            <form class="card pad login" method="post">
              <h1>Connect ${app.name}?</h1>
              <p>
                Verify the callback address before granting full access to
                publish and delete posts, read private enquiries, upload files
                and change site settings.
              </p>
              <pre>${redirect}</pre>
              <input type="hidden" name="csrf" value="${await csrf(nonce)}" />
              <label
                >Owner email<input
                  type="email"
                  name="email"
                  autocomplete="username"
                  required
              /></label>
              <label
                >Password<input
                  type="password"
                  name="password"
                  autocomplete="current-password"
                  required
              /></label>
              <label
                >Authenticator code<input
                  name="code"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  pattern="[0-9]{6}"
                  required
              /></label>
              <div class="actions">
                <button class="btn" name="consent" value="allow">
                  Allow access</button
                ><button
                  class="btn light"
                  name="consent"
                  value="deny"
                  formnovalidate
                >
                  Cancel
                </button>
              </div>
            </form>
          </main>
        </body>
      </html>`,
  );
});

oauth.post("/oauth/token", async (c) => {
  if (
    !c.req
      .header("Content-Type")
      ?.startsWith("application/x-www-form-urlencoded")
  )
    return c.json({ error: "invalid_request" }, 400);
  const body = new URLSearchParams(await c.req.text());
  const get = (key: string) => body.get(key) || "";
  if (body.has("resource") && get("resource") !== resource(c))
    return c.json({ error: "invalid_target" }, 400);
  if (get("scope") && get("scope") !== scope)
    return c.json({ error: "invalid_scope" }, 400);
  let id = get("client_id"),
    secret = get("client_secret");
  let method = secret ? "client_secret_post" : "none";
  const basic = c.req.header("Authorization");
  if (basic) {
    try {
      if (!/^Basic /i.test(basic) || secret) throw Error();
      const [user, pass] = atob(basic.slice(6)).split(":");
      if (id && id !== user) throw Error();
      id = user;
      secret = pass;
      method = "client_secret_basic";
    } catch {
      return c.json({ error: "invalid_client" }, 401);
    }
  }
  const app = await client(c, id);
  if (
    !app ||
    app.method !== method ||
    (app.secret && (!secret || app.secret !== (await hash(c, secret))))
  )
    return c.json({ error: "invalid_client" }, 401);
  const db = c.env.DB,
    now = Date.now(),
    access = random(),
    refresh = random();
  const accessHash = await hash(c, access),
    refreshHash = await hash(c, refresh);
  const expires = now + 3600000,
    refreshExpires = now + 30 * 86400000;
  const invalid = () => c.json({ error: "invalid_grant" }, 400);
  if (get("grant_type") === "authorization_code") {
    const verifier = get("code_verifier");
    if (!/^[a-zA-Z0-9._~-]{43,128}$/.test(verifier)) return invalid();
    const challenge = Buffer.from(await sha(verifier)).toString("base64url");
    // Only the transaction that consumes an unexpired, matching code can issue tokens.
    const [issued] = await db.batch([
      db
        .prepare(
          `INSERT INTO mcp_tokens SELECT ?,?,client,resource,?,? FROM mcp_codes
        WHERE hash=? AND client=? AND resource=? AND redirect=? AND challenge=? AND expires>?`,
        )
        .bind(
          accessHash,
          refreshHash,
          expires,
          refreshExpires,
          await hash(c, get("code")),
          id,
          resource(c),
          get("redirect_uri"),
          challenge,
          now,
        ),
      db
        .prepare(
          "DELETE FROM mcp_codes WHERE hash=? AND EXISTS(SELECT 1 FROM mcp_tokens WHERE access_hash=?)",
        )
        .bind(await hash(c, get("code")), accessHash),
    ]);
    if (!issued.meta.changes) return invalid();
  } else if (get("grant_type") === "refresh_token") {
    const rotated = await db
      .prepare(
        `UPDATE mcp_tokens SET access_hash=?,refresh_hash=?,expires=?
      WHERE refresh_hash=? AND client=? AND resource=? AND refresh_expires>?`,
      )
      .bind(
        accessHash,
        refreshHash,
        expires,
        await hash(c, get("refresh_token")),
        id,
        resource(c),
        now,
      )
      .run();
    if (!rotated.meta.changes) return invalid();
  } else return c.json({ error: "unsupported_grant_type" }, 400);
  return c.json({
    access_token: access,
    token_type: "Bearer",
    refresh_token: refresh,
    expires_in: 3600,
    scope,
  });
});
