import { html } from "hono/html";
import { i, copy, faq, talk } from "./common";
import {
  type Run,
  languages,
  recipes,
  type Post,
  type Block,
  type Translation,
} from "./data";
import type { Site } from "../site.config";
import { downloadUrl, https, posterKey, videoUrl } from "./media";
export const langSelect = (lang: string) =>
  html`<select id="language" aria-label="Language">
    ${Object.entries(languages).map(([v, l]) => html`<option value="${v}" ${v === lang ? "selected" : ""}>${l}</option>`)}
  </select>`;
const time = (t: Translation) =>
  Math.max(
    1,
    Math.ceil(
      t.blocks
        .map((b) => [b.text, b.detail].join(" "))
        .join(" ")
        .split(/\s+/).length / 180,
    ),
  ) + " min read";
const date = (p: Post) =>
  new Date(p.publish || Date.now()).toLocaleDateString("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const path = (p: Post, l: string) =>
  "/blog/" + p.slug + (l === "en" ? "" : "?lang=" + l);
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
export function guideAssets(p: Post, t: Translation = p.translations.en) {
  const blocks =
    t === p.translations.en
      ? t.blocks
      : [...t.blocks, ...p.translations.en.blocks];
  const cover = blocks.find((b) => b.type === "cover" && b.image);
  const pdf = blocks.find((b) => b.type === "download" && downloadUrl(b.url));
  const recipe = recipes.find((r) => r[0] === p.slug);
  const image = cover;
  const thumbnail = image
    ? image.image + "-480.webp"
    : recipe
      ? "/art/" + p.slug + ".webp"
      : "/art/studio.webp";
  return { pdf, thumbnail, image, recipe };
}
function thumbnail(p: Post, t: Translation) {
  const { image, thumbnail, recipe } = guideAssets(p, t);
  return html`<div class="portrait">
    ${
      image
        ? html`<img
            class="guideArt"
            src="${thumbnail}"
            alt="${image.alt}"
            loading="lazy"
            width="480"
            height="853"
          />`
        : html`<div class="guideArt illustrated" aria-hidden="true">
            <span>YOUR LIFE TURNER</span>
            <img src="${thumbnail}" alt="" loading="lazy" />
            <b>${recipe?.[2] || p.category}</b>
            <span>${i("BookOpen", 15)} FREE GUIDE</span>
          </div>`
    }
  </div>`;
}
const setup = (p: Post, l: string) =>
  "/blog/" + p.slug + "/setup.txt" + (l === "en" ? "" : "?lang=" + l);
function tags(p: Post, t: Translation) {
  return [
    ...new Set(
      [
        p.category,
        recipes.find((r) => r[0] === p.slug)?.[1],
        t.blocks.some((b) => b.type === "cover" || b.type === "video") &&
          "Reels",
        t.blocks.some((b) => b.type === "download") && "Downloads",
      ].filter(Boolean),
    ),
  ];
}
function card(p: Post, l: string) {
  const t = p.translations[l] || p.translations.en;
  const { pdf } = guideAssets(p, t);
  return html`<article
    class="card guideCard"
    lang="${p.translations[l] ? l : "en"}"
    data-tags="${JSON.stringify(tags(p, t))}"
  >
    <div class="guideStage">${thumbnail(p, t)}</div>
    <div class="pad">
      <div class="guideMeta">
        <span class="chip">${p.category}</span><small>${date(p)}</small>
      </div>
      <h3>${t.title}</h3>
      <p>${t.excerpt}</p>
      <div class="guideMeta">
        <a
          class="btn"
          href="${downloadUrl(pdf?.url) || setup(p, l)}"
          target="_blank"
          rel="noopener"
          >Open Guide ${i("ArrowUpRight", 16)}</a
        >
        <a class="btn light" href="${p.slug ? path(p, l) : "/blog"}"
          >How to Setup</a
        >
      </div>
    </div>
  </article>`;
}
export function previews(posts: Post[], l = "en") {
  return html`<div class="grid">
    ${posts.slice(0, 3).map((p) => card(p, l))}
  </div>`;
}
export function catalog(posts: Post[], l = "en") {
  const filters = new Set(
    posts.flatMap((p) => tags(p, p.translations[l] || p.translations.en)),
  );
  return html`<div class="pills" id="categories" aria-label="Guide topics">
      ${["All", ...filters].map((name, k) => html`<button data-filter="${name}" aria-pressed="${String(!k)}">${name}</button>`)}
    </div>
    <div class="grid" id="cards">${posts.map((p) => card(p, l))}</div>
    <p role="status" id="end">${posts.length ? "" : "No guides yet."}</p>`;
}
export function indexPage(posts: Post[], l: string) {
  return html`<div class="wrap page">
    <div class="meta">YLT / Blog</div>
    <h1 class="title">
      ${l === "hi" ? "खुद बनाना सीखें।" : l === "en-IN" ? "Khud banana seekhein." : "Free, step-by-step guides."}
    </h1>
    <div class="actions">
      <input
        id="search"
        type="search"
        aria-label="Search guides"
        placeholder="Search guides"
      />
    </div>
    ${catalog(posts, l)}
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
function download(url: string, label: string) {
  return html`<a
    class="btn download"
    href="${url}"
    download
    rel="noopener noreferrer"
    >${i("FileText")} ${label}</a
  >`;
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
    <figcaption>${caption}</figcaption>
  </figure>`;
export function article(
  p: Post,
  posts: Post[],
  l: string,
  s: Site,
  origin: string,
  preview = false,
) {
  const t = p.translations[l] || p.translations.en,
    b = t.blocks;
  const link = origin + path(p, l) + (l === "en" ? "?" : "&") + "utm_source=";
  const { pdf } = guideAssets(p, t);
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
        return html`<h3 id="b${j}">${++count}. ${text}</h3>
          <p>${detail}</p>
          ${src ? image(src, alt || text, src.startsWith("/examples/") ? "Example · " + text : text) : ""}`;
      case "image":
        return src ? image(src, alt || text, text) : "";
      case "prompt":
        return html`<div class="prompt card pad">
          <b>Prompt</b>
          <pre>${text}</pre>
          ${copy(text, "Copy")}
        </div>`;
      case "checklist":
        return html`<div class="checklist">
          ${text.split("\n").map((v) => html`<label><input type="checkbox" />${v}</label>`)}
        </div>`;
      case "callout":
        return html`<aside><strong>${text}</strong> ${detail}</aside>`;
      case "divider":
        return html`<hr />`;
      case "bullet": {
        if (b[j - 1]?.type === "bullet") return "";
        const items = [];
        for (let k = j; b[k]?.type === "bullet"; k++)
          items.push(html`<li>${rich(b[k])}</li>`);
        return html`<ul>
          ${items}
        </ul>`;
      }
      case "video":
        return videoUrl(b[j].url) ? loop(b[j].url!, text) : "";
      case "download": {
        const href = downloadUrl(b[j].url);
        return href ? download(href, text) : "";
      }
      case "reel":
        return https(text)
          ? html`<a class="card reel pad" href="${text}"
              >${i("Play")} Watch the reel ${i("ArrowUpRight")}</a
            >`
          : "";
      case "faq":
        return faq(text, detail);
      case "cta":
        return html`<aside>
          <h3>${text}</h3>
          ${talk(s, "Message on WhatsApp", "Hi, could you help me with " + t.title + "?")}
        </aside>`;
      default:
        return html`<p>${value}</p>`;
    }
  };
  return html`<div id="progress"></div>
    <div class="wrap page">
      <a href="/blog${l === "en" ? "" : "?lang=" + l}" class="meta"
        >← All blog posts</a
      >
      <h1 class="title">${t.title}</h1>
      <div class="actions">
        <span class="meta"
          >${p.category} · ${p.level} · ${date(p)} · ${time(t)}</span
        ><button class="btn light" id="smaller" aria-label="Decrease text size">
          A−</button
        ><button class="btn light" id="bigger" aria-label="Increase text size">
          A+
        </button>
      </div>
      ${!p.translations[l] ? html`<p role="status" lang="en">This guide is available in English.</p>` : ""}
      <div class="reading">
        ${thumbnail(p, t)}
        <article class="prose" lang="${p.translations[l] ? l : "en"}">
          <p>${t.excerpt}</p>
          ${
            href
              ? html`<div class="actions guideFiles">
                  <a
                    class="btn download"
                    href="${href}"
                    target="_blank"
                    rel="noopener"
                    >${i("FileText")}
                    ${pdf?.text || "Open / Download PDF Guide"}</a
                  >
                  ${href.startsWith("/media/") ? download(href + "?download=1", "Download PDF") : ""}
                </div>`
              : !preview
                ? download(setup(p, l), "Download setup (.txt)")
                : ""
          }
          ${b.map((v, j) => (v.type === "cover" || v === pdf ? "" : render(v, j)))}
        </article>
      </div>
      ${
        preview
          ? ""
          : html`<div class="actions share">
                ${copy(link + "copy", "Copy link")}<a
                  class="btn"
                  href="https://wa.me/?text=${encodeURIComponent(t.title + " " + link + "whatsapp")}"
                  >Share on WhatsApp</a
                >
              </div>
              <h2>Related posts</h2>
              ${previews(
                posts
                  .filter((o) => p.id !== o.id)
                  .sort(
                    (a, b) =>
                      Number(b.category === p.category) -
                      Number(a.category === p.category),
                  ),
                l,
              )}`
      }
    </div>`;
}
