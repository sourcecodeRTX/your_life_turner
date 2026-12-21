import { html } from "hono/html";
import { i, copy, faq, talk } from "./common";
import {
  type Run,
  groups,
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
  "/journal/" + p.slug + (l === "en" ? "" : "?lang=" + l);
function clip(p: Post, t: Translation) {
  const video = t.blocks.find((b) => b.type === "video" && videoUrl(b.url));
  if (video) return video.url!;
  return ["table", "visit", "bill"].includes(p.slug)
    ? "/reels/" + p.slug + ".mp4"
    : "";
}
function loop(src: string, label: string) {
  const poster = src.startsWith("/reels/")
    ? src.replace(".mp4", ".webp")
    : posterKey(src);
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
function thumbnail(p: Post, t: Translation) {
  const video = clip(p, t);
  if (video) return loop(video, t.title);
  const upload =
    t.blocks.find((b) => b.type === "cover" && b.image) ||
    t.blocks.find((b) => b.type === "image" && b.image);
  const src = upload?.image
    ? upload.image + "-480.webp"
    : recipes.some((r) => r[0] === p.slug)
      ? "/art/" + p.slug + ".webp"
      : "/art/studio.webp";
  return html`<img
    class="guideArt"
    width="760"
    height="500"
    loading="lazy"
    src="${src}"
    alt="${upload?.alt || ""}"
  />`;
}
function tags(p: Post, t: Translation) {
  return [
    ...new Set(
      [
        p.category,
        recipes.find((r) => r[0] === p.slug)?.[1],
        clip(p, t) && "Reels",
        t.blocks.some((b) => b.type === "download") && "Downloads",
      ].filter(Boolean),
    ),
  ];
}
function card(p: Post, l: string) {
  const t = p.translations[l] || p.translations.en;
  return html`<a
    class="card guideCard"
    lang="${p.translations[l] ? l : "en"}"
    data-tags="${JSON.stringify(tags(p, t))}"
    href="${path(p, l)}"
  >
    ${thumbnail(p, t)}
    <div class="pad">
      <div class="guideMeta">
        <span class="chip">${p.category}</span
        ><small>${p.level} · ${time(t)}</small>
      </div>
      <h3>${t.title}</h3>
      <p>${t.excerpt}</p>
      <div class="guideMeta">
        <span>${i("BookOpen", 18)} Read guide</span>${i("ArrowUpRight", 22)}
      </div>
    </div>
  </a>`;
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
    <div class="meta">YLT / Guides</div>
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
      <a class="btn" href="/resources">Free prompts ${i("ArrowUpRight")}</a>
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
  const headings = b
    .map((v, k) => ({ ...v, k }))
    .filter((v) => v.type === "heading" || v.type === "step");
  const prompts = b
    .filter((v) => v.type === "prompt")
    .map((v) => v.text)
    .join("\n\n");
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
          <pre>${text}</pre>
          ${copy(text)}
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
  const cover = b.find((v) => v.type === "cover");
  const example = recipes.findIndex((r) => r[0] === p.slug);
  const demo = clip(p, t);
  const src =
    cover?.image ||
    (!demo && example >= 0 ? "/examples/" + p.slug + "cover" : "");
  return html`<div id="progress"></div>
    <div class="wrap page">
      <a href="/journal?lang=${l}" class="meta">← All guides</a>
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
      <div class="reading ${headings.length ? "" : "plain"}">
        <details class="toc" open ${headings.length ? "" : "hidden"}>
          <summary>On this page ${i("Plus")}</summary>
          ${headings.map((h) => html`<a href="#b${h.k}">${h.text}</a>`)}
        </details>
        <article class="prose" lang="${p.translations[l] ? l : "en"}">
          ${demo.startsWith("/reels/") ? loop(demo, t.title) : ""}
          ${src ? image(src, cover?.alt || t.title, cover?.text || t.title) : ""}
          <p>${t.excerpt}</p>
          ${b.map((v, j) => (v.type === "cover" ? "" : render(v, j)))}
          ${!preview && !b.some((v) => v.type === "download") ? download("/journal/" + p.slug + "/setup.txt?lang=" + l, "Download guide (.txt)") : ""}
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
                >${prompts ? copy(prompts, "Copy prompt") : ""}
              </div>
              <h2>Related guides</h2>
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
export function resources(prompts: any[], posts: Post[]) {
  return html`<div class="wrap page">
    <a class="meta" href="/journal">← All guides</a>
    <h1 class="title">Ready-to-use prompts.</h1>
    <p>
      A prompt is a set of instructions for an AI tool. Replace the brackets
      before you paste it.
    </p>
    ${copy(prompts.map((p) => p.text).join("\n\n"), "Copy all prompts")}
    ${groups.map(
      (g, k) =>
        html`<h2>${g}</h2>
          <div class="grid">
            ${prompts
              .filter((p) => p.group === k)
              .map(
                (p) =>
                  html`<article class="card pad">
                    <span class="chip">${p.who}</span>
                    <h3>${p.title}</h3>
                    <p>${p.use}</p>
                    <pre>${p.text}</pre>
                    <b>How to use this</b>
                    <p>
                      ${p.note} Edit the prompt to match, then check the answer.
                    </p>
                    <div class="actions">
                      ${copy(p.text)}${posts.filter((v) => v.translations.en.blocks.some((b) => b.type === "prompt" && b.text === p.text)).map((v) => html`<a class="btn" href="/journal/${v.slug}">Open the guide ${i("ArrowUpRight")}</a>`)}
                    </div>
                  </article>`,
              )}
          </div>`,
    )}
  </div>`;
}
