import type {
  ExecutionContext,
  ForwardableEmailMessage,
} from "@cloudflare/workers-types";
import { theme, scriptUrl, preloadFonts } from "./assets";
import { mcp } from "./mcp";
import { serveMedia } from "./media";
import { Hono } from "hono";
import { html, raw } from "hono/html";
import { head, foot, logo, progress } from "./common";
import { landing, enquiryForm, questions } from "./landing";
import { aboutPage, contactPage, privacyPage, termsPage } from "./pages";
import { config, posts, blobBase, type App, type Env } from "./db";
import { previews, indexPage, article } from "./reading";
import { introduction } from "./data";
import { api } from "./api";
import { og } from "./og";
import { ingestEmail } from "./management";
const app = new Hono<App>();
// Canonical redirect: www -> apex & short legal URLs
app.use("*", async (c, next) => {
  const url = new URL(c.req.url);
  if (url.hostname === "www.yourlifeturner.in") {
    url.hostname = "yourlifeturner.in";
    url.protocol = "https:";
    return c.redirect(url.toString(), 301);
  }
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (url.protocol === "https:") {
    c.header(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  }
  if (
    url.pathname === "/admin" ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/oauth/") ||
    url.pathname === "/mcp"
  ) {
    c.header("X-Robots-Tag", "noindex, nofollow");
  }
  await next();
});
app.route("/", mcp);
app.route("/api", api);
app.get("/media/:key", async (c) => {
  const key = c.req.param("key"),
    base = blobBase(c.env.BLOB_READ_WRITE_TOKEN);
  if (!base) return c.notFound();
  return serveMedia(
    `${base}/media/${key}`,
    key,
    c.req.header("range"),
    c.req.query("download") === "1",
  );
});
app.get("/admin", async (c) => {
  c.header("X-Robots-Tag", "noindex, nofollow");
  c.header("Cache-Control", "no-store");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "no-referrer");
  c.header(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' blob: https:; font-src 'self' data:; connect-src 'self' https:; frame-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
  return c.html(
    html`<!doctype html>
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta name="robots" content="noindex,nofollow" />
          <title>Owner dashboard | Your Life Turner</title>
          <link rel="icon" href="/mark.svg" />
          <link rel="stylesheet" href="${theme}" />
        </head>
        <body id="admin">
          ${progress}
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
          <script type="module" src="${scriptUrl("admin")}"></script>
        </body>
      </html>`,
  );
});
app.get("/privacy", (c) => c.redirect("/privacy-policy", 301));
app.get("/terms", (c) => c.redirect("/terms-and-conditions", 301));
app.on(
  "GET",
  ["/journal", "/journal/:slug", "/journal/:slug/setup.txt"],
  (c) => {
    const u = new URL(c.req.url);
    return c.redirect(
      u.pathname.replace(/^\/journal/, "/blog") + u.search,
      301,
    );
  },
);
app.get("*", async (c) => {
  const url = new URL(c.req.url),
    path = url.pathname,
    db = c.env.DB;
  const s = await config(db),
    origin = (s.domain || url.origin).replace(/\/$/, "");
  if (path === "/robots.txt")
    return c.text(
      [
        "User-agent: *",
        "Allow: /",
        "Disallow: /admin",
        "Disallow: /api/",
        "Disallow: /oauth/",
        "Disallow: /mcp",
        "Sitemap: " + origin + "/sitemap.xml",
        "Sitemap: " + origin + "/sitemap-index.xml",
      ].join("\n"),
    );
  const list = await posts(db);
  const setup = list.find((p) => path === "/blog/" + p.slug + "/setup.txt");
  if (setup) {
    const t = setup.translations.en;
    c.header(
      "Content-Disposition",
      `attachment; filename="${setup.slug}-setup.txt"`,
    );
    c.header("X-Content-Type-Options", "nosniff");
    return c.text(
      [
        t.title,
        introduction(t),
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
    (p) => path === "/blog/" + p.slug || path === "/og/" + p.slug + ".png",
  );
  const xml = (body: unknown, format = "application/xml") =>
    new Response('<?xml version="1.0" encoding="UTF-8"?>' + body, {
      headers: {
        "Content-Type": format + "; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  if (path === "/sitemap.xml" || path === "/sitemap-0.xml") {
    const staticPages = [
      ["/", "1.0"],
      ["/about", "0.8"],
      ["/contact", "0.8"],
      ["/blog", "0.9"],
      ["/menu", "0.4"],
      ["/privacy-policy", "0.3"],
      ["/terms-and-conditions", "0.3"],
    ] as const;
    return xml(
      html`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        >${staticPages.map(([p, prio]) => html`<url><loc>${origin + p}</loc><priority>${prio}</priority></url>`)}${list.map((p) => html`<url><loc>${origin + "/blog/" + p.slug}</loc><lastmod>${new Date(p.updated || p.publish || Date.now()).toISOString().slice(0, 10)}</lastmod><priority>0.7</priority></url>`)}</urlset
      >`,
    );
  }
  if (path === "/sitemap-index.xml") {
    const latest = list.reduce(
      (max, p) => Math.max(max, p.updated || p.publish || 0),
      0,
    );
    const lastmod = new Date(latest || Date.now()).toISOString().slice(0, 10);
    return xml(
      html`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        ><sitemap
          ><loc>${origin + "/sitemap-0.xml"}</loc
          ><lastmod>${lastmod}</lastmod></sitemap
        ></sitemapindex
      >`,
    );
  }
  if (path === "/blog/feed.xml")
    return xml(
      html`<rss version="2.0"><channel><title>${s.name}</title><link>${origin}/blog</link><description>Practical business guides</description>${list.map((p) => html`<item><title>${p.translations.en.title}</title><link>${origin}/blog/${p.slug}</link><guid>${origin}/blog/${p.slug}</guid><pubDate>${new Date(p.publish!).toUTCString()}</pubDate><description>${p.translations.en.meta_description?.trim() || p.translations.en.excerpt}</description></item>`)}</channel></rss>`,
      "application/rss+xml",
    );
  if (path.startsWith("/og/"))
    return found
      ? og(
          found.translations.en.seo_title?.trim() ||
            found.translations.en.title,
          found.category,
        )
      : path === "/og/home.png"
        ? og(s.name, "Websites & Automation")
        : c.notFound();
  const t = found?.translations.en;
  let title = "AI Automation & Websites for Businesses",
    description =
      "Fast mobile-first websites, WhatsApp booking & n8n automation, AI assistants, and free step-by-step guides for local businesses in India.",
    keywords = "",
    body,
    script: "base" | "home" | "blog" = "base";
  if (path === "/") {
    if (!s.featuredReel) {
      const exists = async (file: string) => {
        const response = await c.env.ASSETS.fetch(new URL(file, url), {
          method: "HEAD",
        });
        return (
          response.ok &&
          !response.headers.get("content-type")?.includes("text/html")
        );
      };
      if (await exists("/reels/featured.mp4")) {
        s.featuredReel = "/reels/featured.mp4";
        s.featuredReelPoster = (await exists("/reels/featured.webp"))
          ? "/reels/featured.webp"
          : "/art/studio.webp";
      }
    }
    body = landing(
      s,
      origin,
      previews(list, 6),
      list.map((p) => p.slug),
    );
    script = "home";
  } else if (path === "/about") {
    title = "About Us — Web & AI Developer India";
    description =
      "Meet Ratty Ram, founder of Your Life Turner. Building fast websites, WhatsApp & n8n automations, and free guides for local businesses in India.";
    body = aboutPage(s);
  } else if (path === "/contact") {
    title = "Contact Us — Website & Automation Enquiry";
    description =
      "Enquire about custom websites, WhatsApp booking automation, n8n workflows, or AI assistants for your business. Reply within 1–2 business days.";
    body = contactPage(s, enquiryForm(s));
  } else if (path === "/privacy-policy") {
    title = "Privacy Policy";
    description =
      "Read how Your Life Turner collects, protects, and uses enquiry data and optional analytics consent.";
    body = privacyPage(s);
  } else if (path === "/terms-and-conditions") {
    title = "Terms & Conditions";
    description =
      "Terms and conditions for using free guides, AI prompts, workflows, and custom website or automation services from Your Life Turner.";
    body = termsPage(s);
  } else if (path === "/blog") {
    title = "Free AI Automation & Website Guides";
    description =
      "Follow practical step-by-step guides to build a small business website, automate WhatsApp replies, and set up n8n workflows for free.";
    body = indexPage(list);
  } else if (found && t) {
    title = t.seo_title?.trim() || t.title;
    description =
      t.meta_description?.trim() ||
      t.excerpt ||
      "A practical guide to " + title;
    keywords = (t.focus_keywords || "").trim();
    body = article(found, list, s, origin);
    script = "blog";
  } else if (path === "/menu") {
    title = "Example QR Café Menu";
    description =
      "A fast mobile-first QR menu example customers can scan directly from their table.";
    body = html`<div class="wrap page">
      <h1 class="title">Example menu</h1>
      <div class="card pad">
        <h3>Breakfast</h3>
        <p>Chai · ₹40</p>
        <p>Dosa · ₹120</p>
        <p>Idli · ₹80</p>
        <a
          class="btn"
          href="${list.some((p) => p.slug === "menu") ? "/blog/menu" : "/blog"}"
          >Make a QR menu →</a
        >
      </div>
    </div>`;
  } else return c.notFound();
  const canonical = origin + path,
    image = found
      ? origin + "/og/" + found.slug + ".png"
      : s.shareImage || origin + "/og/home.png";
  const sameAs = [s.instagram, s.youtube, s.facebook].filter(Boolean);
  const pageTitleMap: Record<string, string> = {
    "/about": "About Us",
    "/contact": "Contact Us",
    "/privacy-policy": "Privacy Policy",
    "/terms-and-conditions": "Terms & Conditions",
    "/blog": "Blog",
    "/menu": "Example Menu",
  };
  const graph: Record<string, unknown>[] = [
    {
      "@type": "ProfessionalService",
      name: s.name,
      url: origin,
      logo: origin + "/mark.svg",
      image: s.shareImage || origin + "/og/home.png",
      email: s.email || undefined,
      telephone: "+" + s.whatsapp,
      areaServed: s.location || "IN",
      founder: { "@type": "Person", name: s.owner },
      ...(sameAs.length ? { sameAs } : {}),
    },
    {
      "@type": "WebSite",
      name: s.name,
      url: origin,
    },
    ...(path === "/"
      ? [
          {
            "@type": "FAQPage",
            mainEntity: questions.map(([q, a]) => ({
              "@type": "Question",
              name: q,
              acceptedAnswer: { "@type": "Answer", text: a },
            })),
          },
        ]
      : []),
    ...(path === "/about"
      ? [{ "@type": "AboutPage", name: title, url: canonical }]
      : []),
    ...(path === "/contact"
      ? [{ "@type": "ContactPage", name: title, url: canonical }]
      : []),
    ...(path === "/blog"
      ? [{ "@type": "CollectionPage", name: title, url: canonical }]
      : []),
    ...(found && t
      ? [
          {
            "@type": "Article",
            headline: title,
            image,
            description,
            articleSection: found.category,
            inLanguage: "en-IN",
            ...(keywords
              ? {
                  keywords: keywords
                    .split(",")
                    .map((k) => k.trim())
                    .filter(Boolean),
                }
              : {}),
            datePublished: new Date(found.publish!).toISOString(),
            dateModified: new Date(found.updated).toISOString(),
            author: { "@type": "Person", name: s.owner },
            publisher: {
              "@type": "Organization",
              name: s.name,
              logo: { "@type": "ImageObject", url: origin + "/mark.svg" },
            },
            mainEntityOfPage: canonical,
          },
          ...(t.blocks.some(
            (b) => b.type === "faq" && b.text.trim() && b.detail?.trim(),
          )
            ? [
                {
                  "@type": "FAQPage",
                  mainEntity: t.blocks
                    .filter(
                      (b) =>
                        b.type === "faq" && b.text.trim() && b.detail?.trim(),
                    )
                    .map((b) => ({
                      "@type": "Question",
                      name: b.text.trim(),
                      acceptedAnswer: {
                        "@type": "Answer",
                        text: b.detail!.trim(),
                      },
                    })),
                },
              ]
            : []),
        ]
      : []),
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Home", origin],
        ...(found ? [["Blog", origin + "/blog"]] : []),
        ...(path === "/" ? [] : [[pageTitleMap[path] || title, canonical]]),
      ].map(([name, item], k) => ({
        "@type": "ListItem",
        position: k + 1,
        name,
        item,
      })),
    },
  ];
  const gaId = (c.env.GA_MEASUREMENT_ID || s.gaMeasurementId || "").trim();
  const gaAllowed = /^G-[A-Z0-9]+$/.test(gaId);
  c.header("Cache-Control", "no-store");
  const cspNonce = crypto.randomUUID().replaceAll("-", "");
  c.header(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      `script-src 'self' 'nonce-${cspNonce}' https://static.cloudflareinsights.com https://www.googletagmanager.com https://tagmanager.google.com`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "media-src 'self' https:",
      "font-src 'self' data:",
      "connect-src 'self' https://cloudflareinsights.com https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://stats.g.doubleclick.net",
      "frame-src https://www.googletagmanager.com https://tagmanager.google.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  );
  return c.html(
    html`<!doctype html>
      <html lang="en">
        <head>
          <script
            async
            nonce="${cspNonce}"
            src="https://www.googletagmanager.com/gtm.js?id=GTM-PKSV9RGW"
          ></script>
          <script nonce="${cspNonce}">
            window.dataLayer = window.dataLayer || [];
            function gtag() {
              dataLayer.push(arguments);
            }
            gtag("js", new Date());
          </script>
          <meta charset="utf-8" />
          <meta
            name="viewport"
            content="width=device-width, initial-scale=1, viewport-fit=cover"
          />
          <meta name="theme-color" content="#ffda22" />
          <title>${title} | ${s.name}</title>
          <meta name="description" content="${description}" />
          ${keywords ? html`<meta name="keywords" content="${keywords}" />` : ""}
          <link rel="canonical" href="${canonical}" />
          <link rel="icon" href="/mark.svg" />
          ${preloadFonts.map(
            (file) =>
              html`<link
                rel="preload"
                as="font"
                type="font/woff2"
                href="/${file}"
                crossorigin
              />`,
          )}
          ${
            path === "/"
              ? html`<link
                  rel="preload"
                  as="image"
                  href="/art/turner.webp"
                  imagesrcset="/art/turner-sm.webp 550w, /art/turner.webp 1060w"
                  imagesizes="(max-width:740px) 75vw, 37vw"
                  fetchpriority="high"
                />`
              : ""
          }
          <link rel="stylesheet" href="${theme}" />
          <meta property="og:site_name" content="${s.name}" />
          <meta property="og:locale" content="en_IN" />
          <meta property="og:title" content="${title}" />
          <meta property="og:image" content="${image}" />
          <meta property="og:description" content="${description}" />
          <meta property="og:type" content="${found ? "article" : "website"}" />
          <meta property="og:url" content="${canonical}" />
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:title" content="${title}" />
          <meta name="twitter:description" content="${description}" />
          <meta name="twitter:image" content="${image}" />
          <link
            rel="alternate"
            type="application/rss+xml"
            href="/blog/feed.xml"
          />
          <script type="application/ld+json">
            ${raw(JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c"))}
          </script>
        </head>
        <body
          data-analytics="${s.analytics}"
          ${gaAllowed ? html`data-ga-id="${gaId}"` : ""}
        >
          ${progress} ${head()}
          <main>${body}</main>
          ${foot(s)}
          <script type="module" src="${scriptUrl(script)}"></script>
          <noscript
            ><style>
              .blur {
                filter: none;
              }
              #workflows [role="tablist"],
              #workflows .modes,
              #workflows .simulate,
              #workflows .runStatus,
              #categories,
              #search,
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
              #workflows [hidden] {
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
  async email(
    message: ForwardableEmailMessage,
    env: Env,
    ctx: ExecutionContext,
  ) {
    await ingestEmail(message, env, ctx);
  },
  async scheduled(_event: unknown, env: Env) {
    const db = env.DB,
      now = Date.now();
    await db.batch([
      db.prepare("DELETE FROM mcp_codes WHERE expires<=?").bind(now),
      db.prepare("DELETE FROM mcp_tokens WHERE refresh_expires<=?").bind(now),
      db
        .prepare(
          "DELETE FROM mcp_clients WHERE created<? AND id NOT IN (SELECT client FROM mcp_tokens UNION SELECT client FROM mcp_codes)",
        )
        .bind(now - 90 * 86400000),
    ]);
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
