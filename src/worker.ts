import { serveMedia } from "./media";
import { Hono } from "hono";
import { html, raw } from "hono/html";
import { head, foot, logo } from "./common";
import { landing } from "./landing";
import { config, posts, blobBase, type App, type Env } from "./db";
import { catalog, indexPage, article, langSelect, resources } from "./reading";
import { languages } from "./data";
import { api } from "./api";
import { og } from "./og";
const app = new Hono<App>();
app.route("/api", api);
app.get("/media/:key", async (c) => {
  const key = c.req.param("key"),
    base = blobBase(c.env.BLOB_READ_WRITE_TOKEN);
  if (!base) return c.notFound();
  return serveMedia(`${base}/media/${key}`, key, c.req.header("range"));
});
app.get("/admin", async (c) => {
  c.header("X-Robots-Tag", "noindex, nofollow");
  c.header("Cache-Control", "no-store");
  c.header("X-Frame-Options", "DENY");
  return c.html(
    html`<!doctype html>
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta name="robots" content="noindex,nofollow" />
          <title>Owner dashboard | Your Life Turner</title>
          <link rel="icon" href="/mark.svg" />
          <link rel="stylesheet" href="/theme.css" />
        </head>
        <body id="admin">
          <header>
            <div class="wrap bar">
              ${logo}<strong>Owner dashboard</strong
              ><button hidden id="logout">Sign out</button>
            </div>
          </header>
          <main class="wrap">
            <div id="notice" role="status"></div>
            <div id="adminApp"></div>
          </main>
          <script type="module" src="/admin.js"></script>
        </body>
      </html>`,
  );
});
app.get("*", async (c) => {
  const url = new URL(c.req.url),
    path = url.pathname,
    db = c.env.DB;
  const s = await config(db),
    origin = s.domain || url.origin;
  if (path === "/robots.txt")
    return c.text(
      "User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: " +
        origin +
        "/sitemap.xml",
    );
  const list = await posts(db);
  const setup = list.find((p) => path === "/journal/" + p.slug + "/setup.txt");
  if (setup) {
    const lang = url.searchParams.get("lang") || "en";
    const t =
      (Object.hasOwn(languages, lang) && setup.translations[lang]) ||
      setup.translations.en;
    c.header(
      "Content-Disposition",
      `attachment; filename="${setup.slug}-setup.txt"`,
    );
    c.header("X-Content-Type-Options", "nosniff");
    return c.text(
      [
        t.title,
        t.excerpt,
        ...t.blocks.map((b) =>
          [b.text, b.detail, b.url, ...(b.runs || []).map((r) => r.href)]
            .filter(Boolean)
            .join("\n"),
        ),
      ]
        .filter(Boolean)
        .join("\n\n"),
    );
  }
  const found = list.find(
    (p) => path === "/journal/" + p.slug || path === "/og/" + p.slug + ".png",
  );
  const xml = (body: unknown, format = "application/xml") =>
    new Response('<?xml version="1.0" encoding="UTF-8"?>' + body, {
      headers: { "Content-Type": format + "; charset=utf-8" },
    });
  if (path === "/sitemap.xml")
    return xml(
      html`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        >${["/", "/journal", "/resources", ...list.map((p) => "/journal/" + p.slug)].map((p) => html`<url><loc>${origin + p}</loc></url>`)}</urlset
      >`,
    );
  if (path === "/journal/feed.xml")
    return xml(
      html`<rss version="2.0"><channel><title>${s.name}</title><link>${origin}/journal</link><description>Practical business guides</description>${list.map((p) => html`<item><title>${p.translations.en.title}</title><link>${origin}/journal/${p.slug}</link><guid>${origin}/journal/${p.slug}</guid><pubDate>${new Date(p.publish!).toUTCString()}</pubDate><description>${p.translations.en.excerpt}</description></item>`)}</channel></rss>`,
      "application/rss+xml",
    );
  if (path.startsWith("/og/"))
    return found
      ? og(found.translations.en.title, found.category)
      : path === "/og/home.png"
        ? og(s.name, "Websites & Automation")
        : c.notFound();
  const journal = path === "/journal" || !!found,
    l =
      journal && Object.hasOwn(languages, url.searchParams.get("lang") || "")
        ? url.searchParams.get("lang")!
        : "en";
  const t = found?.translations[l] || found?.translations.en;
  let title = "Websites, AI automation and business software",
    description =
      "Websites and tools for local businesses, plus free step-by-step guides for beginners.",
    body,
    script = "base";
  if (path === "/") {
    body = landing(s, origin, c.env.TURNSTILE_SITE_KEY || "", catalog(list));
    script = "home";
  } else if (path === "/journal") {
    title = "Journal · Free business guides";
    description =
      "Follow practical guides to build a website, write replies and automate daily tasks.";
    body = indexPage(list, l);
    script = "journal";
  } else if (found && t) {
    title = t.title;
    description = t.excerpt || "A practical guide to " + title;
    body = article(found, list, l, s, origin);
    script = "journal";
  } else if (path === "/resources") {
    title = "Free prompts for small businesses";
    description =
      "Copy practical AI prompts for business setup, replies, software and testing.";
    const r = await db
      .prepare("SELECT content FROM prompts")
      .all<{ content: string }>();
    body = resources(
      r.results.map((p) => JSON.parse(p.content)),
      list,
    );
  } else if (path === "/menu") {
    title = "Example QR menu";
    description = "An example of a mobile menu guests can scan.";
    body = html`<div class="wrap page">
      <h1 class="title">Example menu</h1>
      <div class="card pad">
        <h3>Breakfast</h3>
        <p>Chai · ₹40</p>
        <p>Dosa · ₹120</p>
        <p>Idli · ₹80</p>
        <a class="btn" href="/journal/menu">Make a QR menu →</a>
      </div>
    </div>`;
  } else return c.notFound();
  const canonical = origin + path + (l === "en" ? "" : "?lang=" + l),
    image = found
      ? origin + "/og/" + found.slug + ".png"
      : s.shareImage || origin + "/og/home.png";
  const graph = [
    {
      "@type": "Organization",
      name: s.name,
      url: origin,
      logo: origin + "/mark.svg",
      telephone: "+" + s.whatsapp,
    },
    ...(found
      ? [
          {
            "@type": "Article",
            headline: title,
            image,
            description,
            datePublished: new Date(found.publish!).toISOString(),
            dateModified: new Date(found.updated).toISOString(),
            author: { "@type": "Person", name: s.owner },
          },
        ]
      : []),
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Home", origin],
        ...(found ? [["Journal", origin + "/journal"]] : []),
        ...(path === "/" ? [] : [[title, canonical]]),
      ].map(([name, item], k) => ({
        "@type": "ListItem",
        position: k + 1,
        name,
        item,
      })),
    },
  ];
  return c.html(
    html`<!doctype html>
      <html lang="${l}">
        <head>
          <meta charset="utf-8" />
          <meta
            name="viewport"
            content="width=device-width, initial-scale=1, viewport-fit=cover"
          />
          <title>${title} | ${s.name}</title>
          <meta name="description" content="${description}" />
          <link rel="canonical" href="${canonical}" />
          <link rel="icon" href="/mark.svg" />
          <link
            rel="preload"
            as="font"
            href="/bricolage-grotesque-latin-wght-normal.woff2"
            crossorigin
          />
          <link rel="stylesheet" href="/theme.css" />
          <meta property="og:title" content="${title}" />
          <meta property="og:image" content="${image}" />
          <meta property="og:description" content="${description}" />
          <meta property="og:type" content="${found ? "article" : "website"}" />
          <meta property="og:url" content="${canonical}" />
          <meta name="twitter:card" content="summary_large_image" />
          <link
            rel="alternate"
            type="application/rss+xml"
            href="/journal/feed.xml"
          />
          ${journal ? Object.keys(languages).map((v) => html`<link rel="alternate" hreflang="${v}" href="${origin + path}?lang=${v}" />`) : ""}
          <script type="application/ld+json">
            ${raw(JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c"))}
          </script>
        </head>
        <body data-analytics="${s.analytics}">
          ${head(journal ? langSelect(l) : "")}
          <main>${body}</main>
          ${foot(s)}
          <script type="module" src="/${script}.js"></script>
          <noscript
            ><style>
              .blur {
                filter: none;
              }
              #play,
              .toggle,
              form,
              [data-copy] {
                display: none;
              }
              header nav {
                display: flex;
                flex-wrap: wrap;
                position: static;
              }
              .bar {
                flex-wrap: wrap;
              }
              [role="tabpanel"][hidden] {
                display: block !important;
              }
            </style></noscript
          >
        </body>
      </html>`,
  );
});
export default {
  fetch: app.fetch,
  async scheduled(_event: unknown, env: Env) {
    const db = env.DB,
      now = Date.now();
    await db.batch(
      [
        "DELETE FROM posts WHERE trash<?",
        "DELETE FROM sessions WHERE seen<?",
        "DELETE FROM attempts WHERE created<?",
        "DELETE FROM events WHERE created<?",
      ].map((sql, k) =>
        db
          .prepare(sql)
          .bind(now - [30 * 86400000, 1800000, 600000, 91 * 86400000][k]),
      ),
    );
  },
};
