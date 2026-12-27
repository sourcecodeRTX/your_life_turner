import { html } from "hono/html";
import { i, copy, talk } from "./common";
import {
  introduction,
  type Run,
  type Post,
  type Block,
  type Translation,
} from "./data";
import type { Site } from "../site.config";
import { coverUrl, downloadUrl, https, posterKey, videoUrl } from "./media";
const date = (p: Post) =>
  new Date(p.publish || Date.now()).toLocaleDateString("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const path = (p: Post) => "/blog/" + p.slug;
function loop(src: string, label: string) {
  const poster = posterKey(src);
  return html`<video
    class="loop"
    aria-label="${label}"
    autoplay
    muted
    loop
    playsinline
    preload="metadata"
    disablepictureinpicture
    poster="${poster}"
    data-src="${src}"
  ></video>`;
}
export function guideAssets(p: Post) {
  const { blocks } = p.translations.en;
  const image = blocks.find((b) => b.type === "cover" && b.image);
  const pdf = blocks.find((b) => b.type === "download" && downloadUrl(b.url));
  const illustration =
    p.slug === "table" || p.slug === "menu" ? p.slug : "studio";
  const thumbnail = image
    ? coverUrl(image.image!)
    : "/art/" + illustration + ".webp";
  return { pdf, thumbnail, image };
}
function thumbnail(p: Post) {
  const { image, thumbnail } = guideAssets(p);
  const isArt2 = /^\/art2\/\d+\.jpg$/.test(thumbnail);
  const base = isArt2 ? thumbnail.slice(0, -4) : "";
  return html`<div class="portrait">
    ${
      image
        ? isArt2
          ? html`<picture>
              <source
                type="image/webp"
                srcset="${base}-480.webp 480w, ${base}.webp 960w"
                sizes="(max-width:740px) 90vw, 320px"
              />
              <img
                class="guideArt"
                src="${thumbnail}"
                alt="${image.alt || p.translations.en.title}"
                loading="lazy"
                decoding="async"
                width="480"
                height="853"
              />
            </picture>`
          : html`<img
              class="guideArt"
              src="${thumbnail}"
              alt="${image.alt || p.translations.en.title}"
              loading="lazy"
              decoding="async"
              width="480"
              height="853"
            />`
        : html`<div class="guideArt illustrated" aria-hidden="true">
            <span>YOUR LIFE TURNER</span>
            <img
              src="${thumbnail}"
              alt=""
              loading="lazy"
              decoding="async"
              width="320"
              height="220"
            />
            <b
              >${p.slug === "table" ? "Table reservations" : p.slug === "menu" ? "QR menu" : p.category}</b
            >
            <span>${i("BookOpen", 15)} FREE GUIDE</span>
          </div>`
    }
  </div>`;
}
function tags(p: Post, t: Translation) {
  return [
    ...new Set(
      [
        p.category,
        t.blocks.some((b) => b.type === "cover" || b.type === "video") &&
          "Reels",
        t.blocks.some((b) => b.type === "download") && "Downloads",
      ].filter(Boolean),
    ),
  ];
}
function card(p: Post) {
  const t = p.translations.en;
  const { pdf } = guideAssets(p);
  return html`<article
    class="card guideCard"
    data-tags="${JSON.stringify(tags(p, t))}"
  >
    <div class="guideStage">${thumbnail(p)}</div>
    <div class="pad">
      <div class="guideMeta">
        <span class="chip">${p.category}</span><small>${date(p)}</small>
      </div>
      <h3>${t.title}</h3>
      <p>${t.meta_description?.trim() || t.excerpt}</p>
      <div class="guideMeta">
        <a
          class="btn"
          href="${downloadUrl(pdf?.url) || path(p) + "/setup.txt"}"
          target="_blank"
          rel="noopener"
          >Open Guide ${i("ArrowUpRight", 16)}</a
        >
        <a class="btn light" href="${p.slug ? path(p) : "/blog"}"
          >How to Setup</a
        >
      </div>
    </div>
  </article>`;
}
export function previews(posts: Post[], limit: number) {
  return html`<div class="grid">${posts.slice(0, limit).map(card)}</div>`;
}
export function catalog(posts: Post[]) {
  const filters = new Set(posts.flatMap((p) => tags(p, p.translations.en)));
  return html`<div class="pills" id="categories" aria-label="Guide topics">
      ${["All", ...filters].map((name, k) => html`<button data-filter="${name}" aria-pressed="${String(!k)}">${name}</button>`)}
    </div>
    <div class="grid" id="cards">${posts.map(card)}</div>
    <p role="status" id="end">${posts.length ? "" : "No guides yet."}</p>`;
}
export function indexPage(posts: Post[]) {
  return html`<div class="wrap page">
    <div class="meta">YLT / Blog</div>
    <h1 class="title">Free, step-by-step guides.</h1>
    <div class="actions">
      <input
        id="search"
        type="search"
        aria-label="Search guides"
        placeholder="Search guides"
      />
    </div>
    ${catalog(posts)}
  </div>`;
}
function rich(b: Block) {
  if (!b.runs) return b.text;
  return b.runs.map((r: Run) => {
    const value = r.bold ? html`<strong>${r.text}</strong>` : html`${r.text}`;
    const label = r.italic ? html`<em>${value}</em>` : value;
    const href = r.href && https(r.href);
    return href
      ? html`<a href="${href}" rel="noopener noreferrer">${label}</a>`
      : label;
  });
}
const image = (src: string, alt: string, caption: string) =>
  html`<figure>
    <picture
      ><source
        type="image/webp"
        srcset="${src}-480.webp 480w, ${src}-1200.webp 1200w"
        sizes="(max-width:760px) 90vw, 680px" />
      <img
        loading="lazy"
        src="${src.startsWith("/media/") ? src + "-1200.webp" : src + ".jpg"}"
        alt="${alt || caption}"
        width="1200"
        height="630"
    /></picture>
    ${caption ? html`<figcaption>${caption}</figcaption>` : ""}
  </figure>`;
export function article(
  p: Post,
  posts: Post[],
  s: Site,
  origin: string,
  preview = false,
) {
  const t = p.translations.en,
    b = t.blocks;
  const link = origin + path(p) + "?utm_source=";
  const { pdf } = guideAssets(p);
  const href = downloadUrl(pdf?.url);
  let count = 0;
  const render = (
    { type, text, detail = "", image: src, alt }: Block,
    j: number,
  ) => {
    const value = rich(b[j]);
    switch (type) {
      case "heading":
        return html`<h2 id="b${j}">${value}</h2>`;
      case "step":
        return html`<h3>${++count}. ${text}</h3>
          <p>${detail}</p>`;
      case "image":
        return src ? image(src, alt || text, text) : "";
      case "prompt":
        return html`<div class="prompt">
          <div class="promptBox">
            <div class="promptHead">${i("Sparkle", 14)}<span>Prompt</span></div>
            <pre>${text}</pre>
          </div>
          ${copy(text, "Copy prompt")}
        </div>`;
      case "checklist":
        return html`<ul>
          ${text.split("\n").map((v) => html`<li>${v}</li>`)}
        </ul>`;
      case "faq":
        return html`<div class="faqBlock">
          <h3>${text}</h3>
          <p>${detail}</p>
        </div>`;
      case "callout":
        return html`<div class="calloutBlock">
          <strong>${text}</strong>${detail ? html`<p>${detail}</p>` : ""}
        </div>`;
      case "divider":
        return html`<hr />`;
      case "bullet": {
        if (b[j - 1]?.type === "bullet") return "";
        const items = [];
        for (let k = j; b[k]?.type === "bullet"; k++)
          items.push(
            b[k].align === "justify"
              ? html`<li class="justify">${rich(b[k])}</li>`
              : html`<li>${rich(b[k])}</li>`,
          );
        return html`<ul>
          ${items}
        </ul>`;
      }
      case "video":
        return videoUrl(b[j].url) ? loop(b[j].url!, text) : "";
      case "cover":
      case "download":
        return "";
      case "reel":
        return https(text)
          ? html`<a class="reel" href="${text}"
              >${i("Play")} Watch the reel ${i("ArrowUpRight")}</a
            >`
          : "";
      case "cta":
        return html`<p>${text}</p>
          ${talk(s, "Message on WhatsApp", "Hi, could you help me with " + t.title + "?")}`;
      default:
        return b[j].align === "justify"
          ? html`<p class="justify">${value}</p>`
          : html`<p>${value}</p>`;
    }
  };
  const intro = introduction(t);
  const related = posts
    .filter((o) => p.id !== o.id)
    .sort(
      (a, b) =>
        Number(b.category === p.category) - Number(a.category === p.category),
    );
  return html`<div class="wrap page articlePage">
    <div class="postBody">
      <div class="postHero">
        <div class="postHeroInfo">
          <a href="/blog" class="meta">← All blog posts</a>
          <div class="postMeta">
            <span class="chip">${p.category}</span><small>${date(p)}</small>
          </div>
          <h1 class="title">${t.title}</h1>
          ${intro ? html`<p>${intro}</p>` : ""}
          ${href ? html`<div class="guideFiles"><a class="btn download" href="${href}" target="_blank" rel="noopener noreferrer">${i("FileText")} Open Guide (PDF)</a></div>` : ""}
        </div>
        <div class="postHeroMedia gridpaper">${thumbnail(p)}</div>
      </div>
      <article class="prose">${b.map(render)}</article>
      ${
        preview
          ? ""
          : html`<div class="actions share">
              ${copy(link + "copy", "Copy link")}<a
                class="btn"
                href="https://wa.me/?text=${encodeURIComponent(t.title + " " + link + "whatsapp")}"
                >Share on WhatsApp</a
              >
            </div>`
      }
    </div>
    ${
      preview
        ? ""
        : html` <h2>Related posts</h2>
            ${previews(related, 3)}`
    }
  </div>`;
}
