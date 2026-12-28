import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { code } from "./admin-check.mjs";

const origin = "http://localhost:3000",
  endpoint = origin + "/mcp";
const { MCP_API_TOKEN, OWNER_EMAIL, OWNER_PASSWORD, OWNER_TOTP } = process.env;
let seq = 0;
async function rpc(method, params = {}, token = MCP_API_TOKEN) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++seq, method, params }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert(!body.error, JSON.stringify(body.error));
  return body.result;
}
async function call(name, args = {}, fail = false, token) {
  const result = await rpc("tools/call", { name, arguments: args }, token);
  assert.equal(
    !!result.isError,
    fail,
    name + " " + (result.isError ? result.content[0].text : ""),
  );
  if (!fail) return JSON.parse(result.content[0].text);
}
for (const path of [
  "/mcp",
  "/.well-known/oauth-protected-resource",
  "/.well-known/oauth-authorization-server",
]) {
  const res = await fetch(origin + path, {
    method: "OPTIONS",
    headers: {
      Origin: "https://chatgpt.com",
      "Access-Control-Request-Method": "POST",
    },
  });
  assert(res.ok);
  assert.match(
    res.headers.get("access-control-allow-headers"),
    /authorization/i,
  );
}
for (const headers of [{}, { Authorization: "Bearer invalid" }]) {
  const res = await fetch(endpoint, { method: "POST", headers });
  assert.equal(res.status, 401);
  assert.match(
    res.headers.get("www-authenticate"),
    /resource_metadata="http:\/\/localhost:3000\/.well-known\/oauth-protected-resource"/,
  );
}
const metadata = await (
  await fetch(origin + "/.well-known/oauth-protected-resource")
).json();
assert.equal(metadata.resource, endpoint);
assert.equal(metadata.authorization_servers[0], origin);
if (!MCP_API_TOKEN) {
  console.log(
    "MCP rejection and discovery passed. Export the local MCP_API_TOKEN to exercise management tools.",
  );
  process.exit(0);
}
const init = await rpc("initialize", {
  protocolVersion: "2025-06-18",
  capabilities: {},
  clientInfo: { name: "local-check", version: "1" },
});
assert(init.capabilities.tools);
const tools = (await rpc("tools/list")).tools.map((t) => t.name);
assert.equal(new Set(tools).size, 17);
for (const name of [
  "get_post",
  "upload_media",
  "list_media",
  "update_enquiry",
  "list_enquiries",
  "send_email",
  "update_site_settings",
  "get_analytics_summary",
])
  assert(tools.includes(name));
const guide = await call("get_post", { slug: "claude-video" });
assert(!("translations" in guide));
assert(guide.blocks.some((b) => b.type === "paragraph"));
assert.equal(guide.pdf_url, "/guides/claude-video.pdf");
assert.equal((await call("get_analytics_summary")).views >= 0, true);
assert(Array.isArray(await call("list_media")));
assert(Array.isArray(await call("list_enquiries")));
assert(
  !JSON.stringify(await call("get_site_settings")).includes(MCP_API_TOKEN),
);
await call("update_site_settings", { domain: "javascript:alert(1)" }, true);
await call(
  "send_email",
  { to: "invalid-email", subject: "Hi", text: "Test" },
  true,
);
const slug = "mcp-" + crypto.randomUUID();
const previous = (await call("list_posts", { featured_only: true })).map(
  (p) => p.id,
);
try {
  await call("create_or_update_post", {
    slug,
    title: "<b>Test</b>",
    seo_title: "SEO Test Guide",
    meta_description: "Custom meta description for SEO & GEO verification.",
    focus_keywords: "automation, google sheets, india",
    steps: ["Step A", "Step B"],
    prompt: "Try <script>",
    pdf_url_or_media_id: "https://example.org/demo.pdf",
  });
  assert.equal(
    (await call("list_posts", { query: slug, status: "draft" })).length,
    1,
  );
  await call("create_or_update_post", { slug, lang: "hi" }, true);
  assert.equal(previous.length, 6);
  await call(
    "create_or_update_post",
    {
      slug,
      blocks: [{ type: "download", url: "javascript:bad", text: "bad" }],
    },
    true,
  );
  await call("schedule_post", { slug, when: "2099-02-30 00:00" }, true);
  await call("schedule_post", { slug, when: "2099-02-28 11:00" });
  assert.equal(
    (await call("get_post", { slug })).publish,
    Date.parse("2099-02-28T05:30:00Z"),
  );
  await call("publish_post", { slug });
  const rotated = (await call("list_posts", { featured_only: true })).map(
    (p) => p.id,
  );
  assert.equal(rotated.length, 6);
  assert.equal(
    (await call("list_posts", { featured_only: true }))[0].slug,
    slug,
  );
  assert(!rotated.includes(previous.at(-1)));
  assert.equal(
    (await call("get_post", { id: previous.at(-1) })).featured_on_home,
    false,
  );
  const home = await (await fetch(origin)).text();
  assert.match(home, /href="https:\/\/example.org\/demo.pdf"/);
  assert.equal((home.match(/class="card guideCard"/g) || []).length, 6);
  const html = await (await fetch(origin + "/blog/" + slug)).text();
  assert(
    html.includes("1. Step A") &&
      html.includes("&lt;script&gt;") &&
      !html.includes("<b>Test</b>") &&
      html.includes("<title>SEO Test Guide |") &&
      html.includes(
        "Custom meta description for SEO &amp; GEO verification.",
      ) &&
      html.includes(
        'name="keywords" content="automation, google sheets, india"',
      ),
  );
  await call("unpublish_post", { slug });
  assert.deepEqual(
    (await call("list_posts", { featured_only: true })).map((p) => p.id),
    previous,
  );
  assert.equal(
    (await call("get_post", { id: previous.at(-1) })).featured_on_home,
    true,
  );
  await call("trash_post", { slug });
  await call("delete_post", { slug, confirm_slug: "wrong" }, true);
  await call("restore_post", { slug });
  await call("delete_post", { slug, confirm_slug: slug }, true);
} finally {
  if ((await call("list_posts", { query: slug })).length) {
    await call("trash_post", { slug });
    await call("delete_post", { slug, confirm_slug: slug });
  }
}
console.log(
  "MCP authentication, initialization, 17 tools, D1 lifecycle, analytics, validation and escaping",
);
if (!OWNER_TOTP || !OWNER_PASSWORD || !OWNER_EMAIL) process.exit(0);
const endpoints = await (
  await fetch(origin + "/.well-known/oauth-authorization-server")
).json();
const redirect_uri = "https://example.invalid/callback";
const register = (uri) =>
  fetch(endpoints.registration_endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_name: "Test client",
      token_endpoint_auth_method: "none",
      redirect_uris: [uri],
    }),
  });
assert.equal((await register("javascript:bad")).status, 400);
const registration = await register(redirect_uri);
assert.equal(registration.status, 201);
const { client_id } = await registration.json();
const verifier = randomBytes(32).toString("base64url");
const query = new URLSearchParams({
  client_id,
  redirect_uri,
  resource: endpoint,
  response_type: "code",
  state: "fixture",
  code_challenge_method: "S256",
  code_challenge: createHash("sha256").update(verifier).digest("base64url"),
});
const url = endpoints.authorization_endpoint + "?" + query;
assert.equal((await fetch(url.replace("S256", "plain"))).status, 400);
const login = await fetch(url);
const cookie = login.headers.get("set-cookie").split(";")[0];
const csrf = (await login.text()).match(/name="csrf" value="([^"]+)"/)[1];
const authorize = (from) =>
  fetch(url, {
    method: "POST",
    redirect: "manual",
    headers: { Origin: from, Cookie: cookie },
    body: new URLSearchParams({
      email: OWNER_EMAIL,
      password: OWNER_PASSWORD,
      code: code(OWNER_TOTP),
      csrf,
      consent: "allow",
    }),
  });
assert.equal((await authorize("https://evil.invalid")).status, 403);
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
let redirect;
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  page.setDefaultTimeout(30000);
  await page.route(redirect_uri + "**", (route) =>
    route.fulfill({ body: "Authorized" }),
  );
  await page.goto(url);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.fill("[name=email]", OWNER_EMAIL);
  await page.fill("[name=password]", OWNER_PASSWORD);
  await page.fill("[name=code]", code(OWNER_TOTP));
  await page.click('button[value="allow"]');
  await page.waitForURL(redirect_uri + "**");
  redirect = new URL(page.url());
} finally {
  await browser.close();
}
assert.equal(redirect.searchParams.get("state"), "fixture");
const token = (body) =>
  fetch(endpoints.token_endpoint, {
    method: "POST",
    body: new URLSearchParams({ client_id, resource: endpoint, ...body }),
  });
const grant = {
  grant_type: "authorization_code",
  redirect_uri,
  code: redirect.searchParams.get("code"),
  code_verifier: verifier,
};
assert.equal(
  (await token({ ...grant, code_verifier: "x".repeat(43) })).status,
  400,
);
const exchanged = await token(grant);
assert.equal(exchanged.status, 200);
assert.equal((await token(grant)).status, 400);
const pair = await exchanged.json();
assert((await call("list_posts", {}, false, pair.access_token)).length >= 6);
const refresh = {
  grant_type: "refresh_token",
  refresh_token: pair.refresh_token,
};
const rotated = await token(refresh);
assert.equal(rotated.status, 200);
assert.equal((await token(refresh)).status, 400);
assert.equal(
  (
    await fetch(endpoint, {
      headers: { Authorization: "Bearer " + pair.access_token },
    })
  ).status,
  401,
);
await call("get_site_settings", {}, false, (await rotated.json()).access_token);
console.log(
  "OAuth registration, owner consent, CSRF, S256, single-use codes and refresh rotation",
);
