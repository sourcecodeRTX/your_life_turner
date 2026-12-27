import { compose } from "./composer";
import { coverUrl, https, VIDEO_LIMIT, PDF_LIMIT } from "./media";
import { $, all } from "./base";
import {
  introduction,
  summary,
  categories,
  MAX_MEDIA_BYTES,
  type Post,
  type Block,
} from "./data";
import type { Site } from "../site.config";
const root = $("#adminApp"),
  notice = $("#notice"),
  out = $("#logout");
type Row = Record<string, any>;
type Dashboard = {
  posts: Post[];
  inbox: Row[];
  audit: Row[];
  settings: Site;
  missing: string[];
  mcp: { endpoint: string; bearer: boolean; oauth: boolean };
  alerts?: { email: boolean; telegram: boolean; webhook: boolean };
};
let db: Dashboard,
  stats: Row[] = [],
  range = 30,
  leave: (() => Promise<boolean>) | null = null,
  inboxTimer: number | undefined,
  knownLatestId = 0,
  knownUnread = 0;
const esc = (v: unknown = "") =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const options = (a: string[], v = "") =>
  a
    .map((t) => `<option ${v === t ? "selected" : ""}>${esc(t)}</option>`)
    .join("");
const btn = (id: string, name: string, light = true) =>
  `<button class="btn ${light ? "light" : ""}" type="button" id="${id}">${esc(name)}</button>`;
const date = (n: number | null) =>
  n ? new Date(n).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "—";
const status = (p: Post) =>
  p.trash
    ? "Trash"
    : !p.publish
      ? "Draft"
      : p.publish > Date.now()
        ? "Scheduled"
        : "Published";
const views = {
  posts: ["Posts", posts],
  new: ["New post", editor],
  enquiries: ["Enquiries", inbox],
  settings: ["Settings", settings],
  overview: ["Overview", overview],
  audit: ["Audit", audit],
} as const;
const pages = ["posts", "new", "enquiries", "settings"] as const;

function say(msg: string) {
  notice.textContent = msg;
}
async function request(path: string, data?: unknown): Promise<any> {
  const form = data instanceof FormData;
  const init: RequestInit = data
    ? {
        method: "POST",
        headers: form ? {} : { "Content-Type": "application/json" },
        body: form ? data : JSON.stringify(data),
      }
    : {};
  let res: Response;
  try {
    res = await fetch("/api/" + path, init);
  } catch (err) {
    // Retry once on transient connection drops for safe GET requests.
    if (!data) {
      await new Promise((r) => setTimeout(r, 350));
      try {
        res = await fetch("/api/" + path, init);
      } catch {
        throw Error(
          "Connection lost while reaching the server. Check your internet and try again.",
        );
      }
    } else {
      throw Error(
        err instanceof TypeError
          ? "Connection lost while reaching the server. Check your internet and try again."
          : (err as Error).message || "Network request failed.",
      );
    }
  }
  const value = res.headers.get("content-type")?.includes("json")
    ? await res.json()
    : await res.text();
  if (res.status === 401 && path !== "login") {
    stopInboxWatch();
    login();
    throw Error("Sign in again.");
  }
  if (res.ok && path.startsWith("admin/") && path !== "admin/inbox-check")
    resetIdleTimer();
  if (!res.ok) throw Error(value.error || "Request failed. Please retry.");
  return value;
}
const api = (p: string, d?: unknown) => request("admin/" + p, d);
window.onunhandledrejection = (e) => {
  e.preventDefault();
  say(e.reason?.message || "Unable to complete this action.");
};
function stopInboxWatch() {
  clearInterval(inboxTimer);
  inboxTimer = undefined;
}
function syncEnquiryIndicators(unreadCount?: number) {
  const count =
    unreadCount ??
    (db?.inbox || []).filter((r) => (r.status || "New") === "New").length;
  const enqBtn = all(".dashboardNav button")[2];
  if (enqBtn) {
    if (count > 0) enqBtn.setAttribute("data-badge", String(count));
    else enqBtn.removeAttribute("data-badge");
  }
  document.title =
    !out.hidden && count > 0
      ? `(${count}) Owner dashboard | Your Life Turner`
      : "Owner dashboard | Your Life Turner";
  const banner = $("#enqBanner");
  if (banner) {
    banner.hidden = count === 0 || current.view === "enquiries";
    if (!banner.hidden) {
      $("strong", banner).textContent =
        `${count} new ${count === 1 ? "enquiry" : "enquiries"} waiting`;
    }
  }
}
function startInboxWatch() {
  if (inboxTimer) return;
  inboxTimer = window.setInterval(async () => {
    if (out.hidden || document.hidden) return;
    try {
      const res = await fetch("/api/admin/inbox-check");
      if (res.status === 401) {
        stopInboxWatch();
        login();
        say("Session expired. Sign in again.");
        return;
      }
      if (!res.ok) return;
      const check = (await res.json()) as {
        total: number;
        unread: number;
        latestId: number;
      };
      const arrived = check.latestId > knownLatestId;
      knownLatestId = Math.max(knownLatestId, check.latestId);
      knownUnread = check.unread;
      syncEnquiryIndicators(check.unread);
      if (arrived) {
        say(
          "New enquiry received! Open Enquiries to review the customer details.",
        );
        if (
          "Notification" in window &&
          Notification.permission === "granted" &&
          localStorage.getItem("ylt_alerts") === "1"
        ) {
          new Notification("New Website Enquiry — Your Life Turner", {
            body: `${check.unread} new ${check.unread === 1 ? "enquiry" : "enquiries"} in your Owner dashboard.`,
          });
        }
        if (current.view === "enquiries") {
          const editingNotes = document.activeElement?.closest(".enqBody");
          if (!editingNotes) {
            db = await api("state");
            inbox();
          }
        }
      }
    } catch {}
  }, 30000);
}
function login() {
  stopInboxWatch();
  document.title = "Owner dashboard | Your Life Turner";
  navigation++;
  disposeEditor?.();
  leave = null;
  out.hidden = true;
  root.innerHTML = `<form class="card pad login"><h1>Owner sign in</h1><label>Email<input autocomplete="username" type="email" name="email" required></label><label>Password<input type="password" autocomplete="current-password" name="password" required></label><label>Authenticator code<input inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" name="code" required></label><button class="btn">Sign in</button></form>`;
  const f = $<HTMLFormElement>("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    await request("login", Object.fromEntries(new FormData(f)));
    await restoreView();
  };
}
out.onclick = async () => {
  if (leave && !(await leave())) return;
  stopInboxWatch();
  document.title = "Owner dashboard | Your Life Turner";
  await api("logout", {});
  location.reload();
};
let disposeEditor: (() => void) | undefined;
let navigation = 0;
let idleTimer: number;
function resetIdleTimer() {
  clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => {
    if (!out.hidden) {
      login();
      say("Session expired. Sign in again.");
    }
  }, 1800000);
}
type AdminEntry = { view: string; index: number };
let current: AdminEntry = { view: "", index: 0 };

function recordView(view: string, index?: number) {
  const push = index === undefined && view !== current.view;
  current = { view, index: index ?? current.index + Number(push) };
  if (push) history.pushState(current, "", "#" + view);
  else history.replaceState(current, "", "#" + view);
}

function restoreView() {
  const view = location.hash.slice(1) || "posts";
  // Give a direct editor link a Posts entry, but don't add entries on reload.
  if (!history.state && view !== "posts") {
    recordView("posts", 0);
    return show(view);
  }
  return show(view, history.state?.index ?? 0);
}

window.addEventListener("popstate", (event) => {
  if (out.hidden) return;
  const view = location.hash.slice(1) || "posts";
  const index = event.state?.index ?? current.index + 1;
  if (view === current.view && index === current.index) {
    navigation++;
    return;
  }
  void show(view, index);
});

async function show(view: string, index?: number) {
  const requestId = ++navigation;
  if (leave && !(await leave())) {
    // A Back/Forward traversal has already moved the browser pointer.
    if (index !== undefined && index !== current.index)
      history.go(current.index - index);
    return;
  }
  if (requestId !== navigation) return;
  const editing = /^post-[1-9]\d*$/.test(view);
  if (!editing && !Object.hasOwn(views, view)) view = "posts";
  const fromList = editing && index === undefined && $("#rows");
  const panel = $("#panel");
  if (panel) panel.inert = true;
  const [data, metrics]: [Dashboard, Row[]] = await Promise.all([
    fromList ? db : api("state"),
    view === "posts" || view === "overview" ? api("stats?days=" + range) : [],
  ]).finally(() => {
    if (panel) panel.inert = false;
  });
  if (requestId !== navigation) return;
  const post = editing
    ? data.posts.find((p) => !p.trash && p.id === Number(view.slice(5)))
    : undefined;
  if (editing && !post) view = "posts";
  disposeEditor?.();
  leave = null;
  db = data;
  stats = metrics;
  knownLatestId = Math.max(
    knownLatestId,
    ...db.inbox.map((r) => Number(r.id) || 0),
    0,
  );
  knownUnread = db.inbox.filter((r) => (r.status || "New") === "New").length;
  recordView(view, index);
  say(editing && !post ? "This post is no longer available." : "");
  const page = post ? "posts" : (view as keyof typeof views);
  const [name, render] = views[page];
  out.hidden = false;
  root.innerHTML = `<nav class="dashboardNav" aria-label="Dashboard">${pages.map((key) => `<button aria-pressed="${page === key}">${views[key][0]}</button>`).join("")}</nav>
  <div id="enqBanner" class="enqNotice" hidden><strong></strong><button type="button" class="btn" id="openEnqBanner">Open Enquiries →</button></div>
  <div id="panel"><h1>${name}</h1><div id="view"></div></div>`;
  all(".dashboardNav button").forEach(
    (b, i) => (b.onclick = () => show(pages[i])),
  );
  $("#openEnqBanner").onclick = () => show("enquiries");
  syncEnquiryIndicators(knownUnread);
  startInboxWatch();
  if (view === "settings" && db.missing.length)
    $("#panel").insertAdjacentHTML(
      "afterbegin",
      '<p class="warning">Missing configuration · ' +
        esc(db.missing.join(", ")) +
        "</p>",
    );
  if (page === "enquiries") {
    enqOpenId = null;
    enqFilter = "All";
    enqQuery = "";
  }
  if (post) editor(post);
  else render();
}
const sum = (rows: Row[], key: string) =>
  rows.reduce((a, v) => a + Number(v[key]), 0);
function numbers(rows: Row[]) {
  const views = sum(rows, "views"),
    reads = rows.filter((r) => r.path.startsWith("/blog/")),
    n = sum(reads, "views");
  return [
    views,
    new Set(rows.map((v) => v.reader)).size,
    n ? Math.round(sum(reads, "seconds") / n) + "s" : "—",
    n
      ? Math.round((100 * reads.filter((r) => r.depth >= 75).length) / n) + "%"
      : "—",
    sum(rows, "wa"),
  ];
}
function overview() {
  const values = numbers(stats);
  const days = Array.from({ length: range }, (_, k) =>
    new Date(Date.now() + 19800000 - (range - 1 - k) * 86400000)
      .toISOString()
      .slice(0, 10),
  );
  const enquiries = db.inbox.filter(
    (r) => r.created > Date.now() - range * 86400000,
  );
  values.push(enquiries.length);
  $("#view").innerHTML =
    `<div class="actions">${[7, 30, 90].map((n) => btn("days" + n, n + " days", range !== n)).join("")}</div><p>Completion counts readers who reached 75% of a guide. Analytics ${esc(db.settings.analytics === "off" ? "are off." : "require consent.")}</p>
 <div class="grid">${[
   "Views",
   "Unique readers",
   "Average read time",
   "Completion",
   "WhatsApp clicks",
   "Enquiries",
 ]
   .map((label, k) => {
     const series = days.map((d) =>
       k === 5
         ? enquiries.filter((r) =>
             new Date(r.created + 19800000).toISOString().startsWith(d),
           ).length
         : parseInt(String(numbers(stats.filter((v) => v.date === d))[k])) || 0,
     );
     return `<div class="card pad">${label}<h2>${values[k]}</h2><svg width="100%" height="65" viewBox="0 0 300 64" preserveAspectRatio="none" aria-label="Daily trend"><polyline stroke="#111" stroke-width="3" fill="none" points="${series.map((n, i) => (i * 300) / (range - 1) + "," + (60 - (56 * n) / Math.max(...series, 1))).join(" ")}"/></svg></div>`;
   })
   .join("")}</div>`;
  for (const n of [7, 30, 90])
    $("#days" + n).onclick = async () => {
      range = n;
      const result = await api("stats?days=" + n);
      if (current.view !== "overview" || range !== n) return;
      stats = result;
      overview();
    };
}
function posts() {
  $("#view").innerHTML =
    `<div class="controls"><input placeholder="Search posts" id="find"><select aria-label="Filter by status" id="filter">${options(["All", "Published", "Scheduled", "Draft", "Trash"])}</select><select aria-label="Sort" id="sort">${options(["Newest", "Title", "Views", "Completion", "Status"])}</select>${btn("metrics", "Overview")}</div><div id="bulk" class="actions" hidden>${["Publish", "Draft", "Trash", "Restore"].map((a) => btn(a, a + " selected")).join("")}</div><div id="rows"></div><dialog id="tools"></dialog>`;
  const input = $<HTMLInputElement>("#find"),
    filter = $<HTMLSelectElement>("#filter"),
    sort = $<HTMLSelectElement>("#sort");
  const metrics = (p: Post) =>
    numbers(stats.filter((v) => v.path === "/blog/" + p.slug));
  function list() {
    const filtered = db.posts.filter(
      (p) =>
        (filter.value === "All" || status(p) === filter.value) &&
        (p.translations.en.title + " " + p.slug)
          .toLowerCase()
          .includes(input.value.toLowerCase()),
    );
    filtered.sort((a, b) =>
      sort.value === "Title"
        ? a.translations.en.title.localeCompare(b.translations.en.title)
        : sort.value === "Views"
          ? Number(metrics(b)[0]) - Number(metrics(a)[0])
          : sort.value === "Completion"
            ? (parseInt(String(metrics(b)[3])) || 0) -
              (parseInt(String(metrics(a)[3])) || 0)
            : sort.value === "Status"
              ? status(a).localeCompare(status(b))
              : (b.publish || b.updated) - (a.publish || a.updated) ||
                b.id - a.id,
    );
    const now = Date.now();
    const guideRank = new Map(
      db.posts
        .filter((p) => !p.trash && p.publish && p.publish <= now)
        .sort((a, b) => b.publish! - a.publish! || b.id - a.id)
        .slice(0, 6)
        .map((p, k) => [p.id, k + 1]),
    );
    $("#bulk").hidden = true;
    $("#rows").innerHTML =
      filtered
        .map(
          (p) => `<div class="postRow">
      <input type="checkbox" aria-label="Select ${esc(p.slug)}" value="${p.id}">
      <div>${p.trash ? esc(p.translations.en.title) : `<button id="e${p.id}">${esc(p.translations.en.title) || "Untitled"}</button>`}
      <small>${esc(p.category)} · ${date(p.publish || p.updated)} IST</small></div>
      <span class="postStatus">${status(p)}${guideRank.has(p.id) ? " · Guide #" + guideRank.get(p.id) : !p.trash && p.publish && p.publish <= now ? " · Blog" : ""}</span>
      ${p.trash ? btn("r" + p.id, "Restore") + btn("d" + p.id, "Delete forever") : btn("t" + p.id, "Share & stats")}
      </div>`,
        )
        .join("") || "<p>No posts found.</p>";
    filtered.forEach((p) => {
      if (p.trash) {
        $("#r" + p.id).onclick = async () => {
          await api("post", { post: p, action: "restore" });
          await show(current.view);
        };
        $("#d" + p.id).onclick = async () => {
          const confirm = prompt(
            "Permanently delete this guide? Type " + p.slug,
          );
          if (confirm !== null) {
            await api("post", { post: p, action: "delete", confirm });
            await show(current.view);
          }
        };
      } else {
        $("#e" + p.id).onclick = () => show("post-" + p.id);
        $("#t" + p.id).onclick = () => tools(p);
      }
    });
  }
  input.oninput = filter.onchange = sort.onchange = list;
  list();
  $("#metrics").onclick = () => show("overview");
  $("#rows").onchange = () => ($("#bulk").hidden = !$("#rows input:checked"));
  for (const a of ["Publish", "Draft", "Trash", "Restore"])
    $("#" + a).onclick = async () => {
      const selected = all<HTMLInputElement>("#rows input:checked")
        .map((b) => db.posts.find((p) => p.id === Number(b.value))!)
        .filter((p) => !!p.trash === (a === "Restore"));
      if (!selected.length) return say("Select eligible guides first.");
      if (confirm(a + " " + selected.length + " guides?")) {
        for (const post of selected)
          await api("post", { post, action: a.toLowerCase() });
        await show(current.view);
      }
    };
}
function tools(p: Post) {
  const modal = $<HTMLDialogElement>("#tools"),
    url =
      (db.settings.domain || location.origin) +
      "/blog/" +
      p.slug +
      "?utm_source=",
    title = p.translations.en.title;
  const rows = stats.filter((v) => v.path === "/blog/" + p.slug),
    values = numbers(rows);
  const csv = [
    "Guide,Views,Completion,25%,50%,75%,100%",
    [
      p.slug,
      values[0],
      values[3],
      ...[25, 50, 75, 100].map((d) => rows.filter((v) => v.depth >= d).length),
    ].join(","),
  ].join("\n");
  const link = (source: string) => encodeURIComponent(url + source);
  modal.innerHTML = `<h3>${esc(title)}</h3><p>${values[0]} views · ${values[3]} completion</p>${[25, 50, 75, 100].map((d) => `<p>${d}% depth · ${rows.filter((v) => v.depth >= d).length} visits</p>`).join("")}<div class="actions"><a class="btn" download="${p.slug}.csv" href="data:text/csv,${encodeURIComponent(csv)}">Export CSV</a><button class="btn light" data-copy="${esc(url)}copy">Copy link</button><a target="_blank" rel="noopener" class="btn" href="https://wa.me/?text=${link("whatsapp")}">WhatsApp</a><a class="btn" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=${link("linkedin")}">LinkedIn</a><a class="btn" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?url=${link("x")}">X</a></div><p>Instagram caption</p><textarea readonly>${esc(title + "\n\n" + (p.translations.en.meta_description?.trim() || p.translations.en.excerpt) + "\n\nRead the setup on the Blog → " + url + "instagram")}</textarea><div class="actions"><button class="btn" data-copy="">Copy caption</button>${btn("close", "Close")}</div>`;
  $('[data-copy=""]', modal).dataset.copy = $<HTMLTextAreaElement>(
    "textarea",
    modal,
  ).value;
  $("#close").onclick = () => modal.close();
  modal.showModal();
}
function editor(original?: Post) {
  window.scrollTo({ top: 0, behavior: "instant" });
  const post: Post = original
    ? structuredClone(original)
    : {
        id: 0,
        slug: "",
        category: "Beginner",
        level: "Beginner",
        publish: null,
        updated: 0,
        trash: null,
        translations: {
          en: { title: "", excerpt: "", blocks: [], status: "Ready" },
        },
      };
  const t = post.translations.en;
  t.seo_title = t.seo_title || "";
  t.meta_description = t.meta_description || "";
  t.focus_keywords = t.focus_keywords || "";
  let cover = t.blocks.find((b) => b.type === "cover"),
    pdf = t.blocks.find((b) => b.type === "download"),
    body = t.blocks.filter((b) => b.type !== "cover" && b.type !== "download");
  // Bring legacy introductions into the same editable document.
  const intro = introduction(t);
  if (intro) body.unshift({ type: "paragraph", text: intro });
  t.excerpt = "";
  let dirty = false,
    busy = false,
    timer: number;
  const scheduled = status(post) === "Scheduled";
  const cleanSlug = (v: string) =>
    v
      .trim()
      .replace(/^https?:\/\/[^/]+/i, "")
      .replace(/^\/?(?:blog\/)?/, "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 160)
      .replace(/^-|-$/g, "");
  const slugLocked = post.publish !== null;
  $("#panel").innerHTML = `<div class="composer">
    <div class="composeBar">
      <span id="saving" role="status">${status(post)}</span>
      <select aria-label="Category" id="category">${options([...new Set([...categories, post.category])], post.category)}</select>
      <select aria-label="Status" id="status">${options(scheduled ? ["Draft", "Published", "Scheduled"] : ["Draft", "Published"], status(post))}</select>
      ${btn("previewPost", "Preview")}${btn("publish", "Save", false)}
    </div>
    <textarea rows="1" id="title" aria-label="Title" placeholder="Post title">${esc(t.title)}</textarea>
    <details class="seoPanel" open>
      <summary>SEO &amp; GEO Metadata <small>Meta description, URL slug &amp; search keywords</small></summary>
      <div class="seoBody">
        <div class="seoField">
          <div class="seoLabel">
            <label for="metaDescription">Meta Description</label>
            <small id="metaCount">0 / 160</small>
          </div>
          <textarea rows="2" id="metaDescription" maxlength="320" placeholder="140–160 chars for Google &amp; AI search (auto-uses opening paragraph if blank)">${esc(t.meta_description)}</textarea>
        </div>
        <div class="seoGrid">
          <div class="seoField">
            <div class="seoLabel">
              <label for="urlSlug">URL Slug</label>
              <small>${slugLocked ? "Locked after publish" : "Lowercase &amp; hyphens"}</small>
            </div>
            <div class="slugInput">
              <span>/blog/</span>
              <input type="text" id="urlSlug" maxlength="160" value="${esc(post.slug)}" placeholder="auto-generated-from-title"${slugLocked ? " disabled" : ""}>
            </div>
          </div>
          <div class="seoField">
            <div class="seoLabel">
              <label for="seoTitle">SEO Title (optional)</label>
              <small id="seoTitleCount">0 / 60</small>
            </div>
            <input type="text" id="seoTitle" maxlength="160" value="${esc(t.seo_title)}" placeholder="Defaults to Post title">
          </div>
        </div>
        <div class="seoField">
          <div class="seoLabel">
            <label for="focusKeywords">Focus Keywords (GEO &amp; SEO)</label>
            <small>Comma-separated</small>
          </div>
          <input type="text" id="focusKeywords" maxlength="500" value="${esc(t.focus_keywords)}" placeholder="e.g. PG management system without coding, local business automation India">
        </div>
        <div class="seoPreview" aria-label="Search result preview">
          <small id="seoPreviewUrl"></small>
          <strong id="seoPreviewTitle"></strong>
          <p id="seoPreviewDesc"></p>
        </div>
      </div>
    </details>
    <div class="attachments">
      <div><strong>9:16 Thumbnail</strong>
        <div class="attachment"><img class="thumbPreview" hidden alt="">
        <div>${btn("thumbnail", "Choose image")} ${btn("removeCover", "Remove")}
        <small>JPG, PNG or WebP</small></div></div>
        <input hidden type="file" id="coverFile" accept="${accept.image}">
      </div>
      <div><strong>Guide PDF</strong>
        <div class="attachment">${btn("pdfGuide", "Upload PDF")} ${btn("removePdf", "Remove")}</div>
        <input hidden type="file" id="pdfFile" accept="${accept.download}">
        <small id="pdfName"></small>
        <input type="url" id="pdfLink" aria-label="HTTPS PDF link" placeholder="Or paste an HTTPS PDF link">
      </div>
    </div>
    <strong>Post Content</strong>
    <div class="toolbar" role="toolbar" aria-label="Formatting">
      ${[
        ["bold", "Bold", "B"],
        ["italic", "Italic", "I"],
        ["heading", "Heading"],
        ["bullet", "Bullet list", "• List"],
        ["prompt", "Copyable prompt box", "Prompt"],
        ["justify", "Justify paragraph", "Justify"],
        ["justifyAll", "Justify entire article", "Justify all"],
        ["link", "Link"],
        ["image", "Insert image", "Image"],
      ]
        .map(
          ([id, label, short]) =>
            `<button type="button" id="${id}" aria-label="${label}" title="${label}">${short || label}</button>`,
        )
        .join("")}
      <input hidden type="file" id="inlineFile" accept="${accept.image}">
    </div><div id="canvas"></div>
    <dialog id="preview">${btn("desktop", "Desktop")}${btn("mobile", "Mobile")}${btn("close", "Close")}<div id="previewHost"></div></dialog>
  </div>`;
  const input = (id: string) => $<HTMLInputElement>("#" + id);
  const saving = $("#saving"),
    statusField = $<HTMLSelectElement>("#status"),
    metaInput = $<HTMLTextAreaElement>("#metaDescription"),
    slugInput = input("urlSlug"),
    seoTitleInput = input("seoTitle"),
    keywordsInput = input("focusKeywords");
  const refreshSeo = () => {
    const metaVal = (t.meta_description || "").trim();
    const seoTitleVal = (t.seo_title || "").trim();
    const titleVal = t.title.trim();
    const metaLen = metaVal.length;
    const seoLen = (seoTitleVal || titleVal).length;
    const metaCount = $("#metaCount");
    metaCount.textContent = `${metaLen} / 160`;
    metaCount.className =
      metaLen >= 120 && metaLen <= 165 ? "good" : metaLen > 165 ? "warn" : "";
    const seoCount = $("#seoTitleCount");
    seoCount.textContent = `${seoLen} / 60`;
    seoCount.className =
      seoLen > 0 && seoLen <= 65 ? "good" : seoLen > 65 ? "warn" : "";
    const domain = (db?.settings?.domain || location.origin).replace(/\/$/, "");
    const activeSlug =
      cleanSlug(slugInput.value) || cleanSlug(titleVal) || "guide";
    $("#seoPreviewUrl").textContent = `${domain}/blog/${activeSlug}`;
    $("#seoPreviewTitle").textContent =
      seoTitleVal || titleVal || "Post title";
    $("#seoPreviewDesc").textContent =
      metaVal ||
      summary(body) ||
      "Write a meta description or opening paragraph to preview how Google and AI search show this guide.";
  };
  const refresh = () => {
    $("#publish").textContent =
      statusField.value === "Draft"
        ? "Save draft"
        : statusField.value === "Scheduled"
          ? "Save scheduled"
          : status(post) === "Published"
            ? "Update"
            : "Publish";
    slugInput.disabled = busy || post.publish !== null;
    refreshSeo();
  };
  refresh();
  function changed() {
    dirty = true;
    clearTimeout(timer);
    saving.textContent = "Unsaved changes";
    refreshSeo();
    if (!post.publish && statusField.value === "Draft" && t.title.trim())
      timer = window.setTimeout(() => save(false), 1800);
  }
  function lock(value: boolean) {
    busy = value;
    for (const el of all<HTMLButtonElement>(
      ".composer button, .composer input, .composer select, .composer textarea",
    ))
      el.disabled = value;
    if (!value) slugInput.disabled = post.publish !== null;
  }
  const link = input("pdfLink");
  let updateCoverAlt = !cover?.alt || cover.alt === t.title;
  function sync() {
    if (link.value && !https(link.value.trim())) {
      link.setCustomValidity("Use a valid HTTPS link.");
      link.reportValidity();
      return false;
    }
    if (!slugInput.disabled) {
      const normalized = cleanSlug(slugInput.value);
      if (slugInput.value.trim() && !normalized) {
        slugInput.setCustomValidity(
          "Use lowercase letters, numbers, and hyphens only.",
        );
        slugInput.reportValidity();
        return false;
      }
      slugInput.setCustomValidity("");
      post.slug = normalized;
      slugInput.value = normalized;
    }
    t.seo_title = seoTitleInput.value.trim();
    t.meta_description = metaInput.value.trim();
    t.focus_keywords = keywordsInput.value.trim();
    if (cover && (updateCoverAlt || !cover.alt?.trim()))
      cover.alt = t.title.trim() || "Guide thumbnail";
    t.blocks = [...(cover ? [cover] : []), ...(pdf ? [pdf] : []), ...body];
    return true;
  }
  async function save(explicit: boolean) {
    clearTimeout(timer);
    if (busy) return false;
    if (!explicit && (!dirty || post.publish || statusField.value !== "Draft"))
      return !dirty;
    if (!t.title.trim()) {
      if (explicit) {
        say("Enter a title.");
        input("title").focus();
      }
      return false;
    }
    if (!sync()) return false;
    const action =
      statusField.value === "Draft"
        ? "draft"
        : statusField.value === "Scheduled"
          ? "save"
          : "publish";
    lock(true);
    saving.textContent = "Saving…";
    dirty = false;
    if (notice.textContent !== previewError) say("");
    try {
      const result = await api("post", {
        post: { ...post, publish: action === "publish" ? null : post.publish },
        action,
      });
      Object.assign(post, result);
      slugInput.value = post.slug;
      if (
        current.view === "new" &&
        location.hash === "#new" &&
        saving.isConnected
      )
        recordView("post-" + post.id, current.index);
      refresh();
      saving.textContent = dirty
        ? "Unsaved changes"
        : "Saved · " + status(post);
      return !dirty;
    } catch (error) {
      dirty = true;
      saving.textContent = "Save failed";
      say((error as Error).message);
      return false;
    } finally {
      lock(false);
    }
  }
  $("#publish").onclick = () => save(true);
  input("title").oninput = () => {
    if (cover && updateCoverAlt) cover.alt = input("title").value.trim();
    t.title = input("title").value;
    changed();
  };
  metaInput.oninput = () => {
    t.meta_description = metaInput.value;
    changed();
  };
  seoTitleInput.oninput = () => {
    t.seo_title = seoTitleInput.value;
    changed();
  };
  keywordsInput.oninput = () => {
    t.focus_keywords = keywordsInput.value;
    changed();
  };
  slugInput.oninput = () => {
    slugInput.setCustomValidity("");
    post.slug = cleanSlug(slugInput.value);
    changed();
  };
  slugInput.onblur = () => {
    if (!slugInput.disabled && slugInput.value.trim())
      slugInput.value = cleanSlug(slugInput.value);
  };
  statusField.onchange = () => {
    refresh();
    changed();
  };
  input("category").onchange = () => {
    post.category = input("category").value;
    changed();
  };
  const previewError =
    "Thumbnail preview couldn’t load. Try replacing the image.";
  function attachments() {
    const img = $<HTMLImageElement>(".thumbPreview");
    img.hidden = $("#removeCover").hidden = !cover;
    if (notice.textContent === previewError) say("");
    if (cover?.image) {
      img.onerror = () => {
        if (!img.isConnected || !cover) return;
        img.hidden = true;
        say(previewError);
      };
      img.alt = cover.alt || t.title;
      img.src = coverUrl(cover.image);
    } else {
      img.onerror = null;
      img.removeAttribute("src");
      img.alt = "";
    }
    $("#thumbnail").textContent = cover ? "Replace" : "Choose image";
    $("#pdfGuide").textContent = pdf ? "Replace" : "Upload PDF";
    $("#removePdf").hidden = !pdf;
    link.hidden = !!pdf && !https(pdf.url || "");
    link.value = link.hidden ? "" : pdf?.url || "";
    link.setCustomValidity("");
    $("#pdfName").textContent = link.hidden ? pdf?.text || "" : "Up to 5 MB";
  }
  attachments();
  $("#removeCover").onclick = () => {
    cover = undefined;
    attachments();
    changed();
  };
  $("#removePdf").onclick = () => {
    pdf = undefined;
    attachments();
    changed();
  };
  link.oninput = () => {
    link.setCustomValidity("");
    pdf = link.value.trim()
      ? { type: "download", url: link.value.trim(), text: "Guide PDF" }
      : undefined;
    $("#removePdf").hidden = !pdf;
    changed();
  };
  const canvas = compose($("#canvas"), body, (blocks) => {
    body = blocks;
    changed();
  });
  for (const [id, command] of Object.entries(canvas.commands))
    $("#" + id).onclick = command;
  for (const [button, field] of [
    ["thumbnail", "coverFile"],
    ["pdfGuide", "pdfFile"],
    ["image", "inlineFile"],
  ]) {
    const picker = input(field);
    $("#" + button).onclick = () => picker.click();
    picker.onchange = async () => {
      const file = picker.files?.[0];
      if (!file || busy) return;
      picker.value = "";
      if (!picker.accept.split(",").includes(file.type))
        return say("Choose a supported file type.");
      lock(true);
      say("");
      saving.textContent = "Uploading…";
      try {
        const alt = t.title.trim() || file.name;
        const { id } = await upload(file, alt);
        const path = "/media/" + id;
        if (field === "pdfFile")
          pdf = { type: "download", url: path, text: file.name };
        else if (field === "coverFile") {
          updateCoverAlt = true;
          cover = {
            type: "cover",
            image: path,
            text: "",
            alt: t.title.trim() || alt,
          };
        } else
          canvas.insert({
            type: "image",
            image: path,
            text: "",
            alt: file.name,
          });
        attachments();
        changed();
      } catch (error) {
        saving.textContent = "Upload failed";
        say((error as Error).message);
      } finally {
        lock(false);
      }
    };
  }
  const preview = $<HTMLDialogElement>("#preview"),
    previewHost = $("#previewHost");
  let previewWidth = "1280";
  const closePreview = () => {
    previewHost.innerHTML = "";
    if (preview.open) preview.close();
  };
  $("#previewPost").onclick = async () => {
    if (!sync()) return;
    const markup = await api("preview", { post });
    previewWidth = "1280";
    previewHost.innerHTML =
      '<iframe title="Guide preview" sandbox="allow-same-origin" width="1280"></iframe>';
    const frame = $<HTMLIFrameElement>("iframe", previewHost);
    frame.srcdoc =
      `<!doctype html><html lang="en"><head>${$('link[rel="stylesheet"]').outerHTML}</head><body>` +
      markup +
      "</body></html>";
    preview.showModal();
  };
  $("#mobile").onclick = () => {
    previewWidth = "390";
    const frame = previewHost.querySelector("iframe");
    if (frame) frame.width = previewWidth;
  };
  $("#desktop").onclick = () => {
    previewWidth = "1280";
    const frame = previewHost.querySelector("iframe");
    if (frame) frame.width = previewWidth;
  };
  $("#close").onclick = closePreview;
  preview.addEventListener("close", () => {
    previewHost.innerHTML = "";
  });
  const warn = (e: BeforeUnloadEvent) => {
    if (dirty || busy) e.preventDefault();
  };
  window.addEventListener("beforeunload", warn);
  disposeEditor = () => {
    clearTimeout(timer);
    window.removeEventListener("beforeunload", warn);
    canvas.destroy();
    disposeEditor = undefined;
  };
  leave = async () => {
    if (busy) {
      say("Wait for the current save or upload to finish.");
      return false;
    }
    if (!(await save(false)) && !confirm("Discard unsaved changes?"))
      return false;
    return true;
  };
}
const leadStatuses = ["New", "Contacted", "Proposal sent", "Won", "Closed"] as const;
let enqFilter = "All",
  enqQuery = "",
  enqOpenId: number | null = null;

function parseLead(raw: string) {
  try {
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}
function replyAction(contact: string) {
  const clean = contact.trim();
  if (!clean) return "";
  if (clean.includes("@"))
    return `<a class="btn light enqReply" href="mailto:${esc(clean)}">Reply by Email</a>`;
  const digits = clean.replace(/\D/g, "");
  if (digits.length < 7) return "";
  const waNum =
    digits.length === 10 && db.settings.whatsapp.startsWith("91")
      ? "91" + digits
      : digits;
  return `<a class="btn light enqReply" target="_blank" rel="noopener" href="https://wa.me/${esc(waNum)}">Reply on WhatsApp</a>`;
}
function inbox() {
  const alerts = db.alerts || { email: false, telegram: false, webhook: false };
  const browserAllowed =
    "Notification" in window &&
    Notification.permission === "granted" &&
    localStorage.getItem("ylt_alerts") === "1";
  const counts = Object.fromEntries(
    leadStatuses.map((s) => [
      s,
      db.inbox.filter((r) => (r.status || "New") === s).length,
    ]),
  );
  const arrowSvg = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;
  $("#view").innerHTML = `
    <div class="enqAlertBar">
      <div class="enqChannels">
        <strong>Instant alerts</strong>
        <span class="enqChip ${alerts.email ? "on" : ""}">Email · ${alerts.email ? "Active" : "Not set"}</span>
        <span class="enqChip ${alerts.telegram ? "on" : ""}">Telegram · ${alerts.telegram ? "Active" : "Not set"}</span>
        <span class="enqChip ${alerts.webhook ? "on" : ""}">Webhook · ${alerts.webhook ? "Active" : "Not set"}</span>
      </div>
      <div class="enqAlertActions">
        ${"Notification" in window ? `<button type="button" class="btn light" id="enqBrowserAlert">${browserAllowed ? "Desktop alerts: On" : "Enable desktop alerts"}</button>` : ""}
        <button type="button" class="btn light" id="enqRefresh">Refresh</button>
      </div>
    </div>
    <div class="enqBar">
      <div class="enqFilters" role="group" aria-label="Filter enquiries by status">
        <button type="button" class="enqPill" data-filter="All" aria-pressed="${enqFilter === "All"}">All <b>${db.inbox.length}</b></button>
        ${leadStatuses
          .map(
            (s) =>
              `<button type="button" class="enqPill" data-filter="${esc(s)}" data-status="${esc(s)}" aria-pressed="${enqFilter === s}">${esc(s)} <b>${counts[s]}</b></button>`,
          )
          .join("")}
      </div>
      <input type="search" id="enqFind" placeholder="Search name, business, contact…" value="${esc(enqQuery)}" aria-label="Search enquiries">
    </div>
    <div id="enqList" class="enqList"></div>`;

  const listEl = $("#enqList");
  const findEl = $<HTMLInputElement>("#enqFind");

  function renderCards() {
    const q = enqQuery.trim().toLowerCase();
    const rows = db.inbox.filter((r) => {
      const statusVal = r.status || "New";
      if (enqFilter !== "All" && statusVal !== enqFilter) return false;
      if (!q) return true;
      const d = parseLead(r.data);
      return [
        d.name,
        d.business,
        d.contact,
        d.type,
        d.need,
        d.message,
        r.notes,
        statusVal,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    if (!rows.length) {
      listEl.innerHTML = `<p class="enqEmpty">${db.inbox.length ? "No enquiries match this filter." : "No enquiries yet."}</p>`;
      return;
    }

    listEl.innerHTML = rows
      .map((r) => {
        const d = parseLead(r.data);
        const statusVal = r.status || "New";
        const isOpen = enqOpenId === r.id;
        const tiles = [
          ["Phone / Contact", d.contact || "—"],
          ...(d.email ? [["Email", d.email]] : []),
          ["Business", d.business || "—"],
          ["Business Type", d.type || "—"],
          ["Interested In", d.need || "—"],
          ["Budget", d.budget || "Not specified"],
          ["Timeline", d.timeline || "Not specified"],
          ["Submitted", date(r.created) + " IST"],
          ["Source", r.source || "/"],
        ];
        return `<article class="card enqCard${isOpen ? " open" : ""}" data-id="${r.id}" data-status="${esc(statusVal)}">
          <button type="button" class="enqHead" aria-expanded="${isOpen}" aria-controls="enqBody-${r.id}">
            <span class="enqCol enqWho">
              <strong>${esc(d.name || "Enquiry #" + r.id)}</strong>
              <small>${esc(d.business || "—")}${d.type ? " · " + esc(d.type) : ""}</small>
            </span>
            <span class="enqCol enqInfo">
              <span>${esc(d.contact || "—")}</span>
              <small>${esc(d.need || "—")}</small>
            </span>
            <span class="enqCol enqMeta">
              <span>${esc(date(r.created))}</span>
              <small>IST</small>
            </span>
            <span class="enqStatus" data-status="${esc(statusVal)}">${esc(statusVal)}</span>
            <span class="enqArrow" aria-hidden="true">${arrowSvg}</span>
          </button>
          <div class="enqBody" id="enqBody-${r.id}"${isOpen ? "" : " hidden"}>
            <div class="enqGrid">
              ${tiles
                .map(
                  ([k, v]) =>
                    `<div class="enqTile"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`,
                )
                .join("")}
            </div>
            ${d.message ? `<div class="enqMessage"><small>Message</small><p>${esc(d.message)}</p></div>` : ""}
            <div class="enqActions">
              <label>Status<select id="s${r.id}">${options([...leadStatuses], statusVal)}</select></label>
              <label class="enqNotes">Notes<textarea id="n${r.id}" rows="2" placeholder="Add follow-up notes…">${esc(r.notes)}</textarea></label>
              <div class="enqBtns">
                ${replyAction(d.email || d.contact || "")}
                <button type="button" class="btn light enqDel" id="del${r.id}">Delete</button>
                ${btn("save" + r.id, "Save", false)}
              </div>
            </div>
          </div>
        </article>`;
      })
      .join("");

    all<HTMLButtonElement>(".enqHead", listEl).forEach((headBtn) => {
      headBtn.onclick = () => {
        const card = headBtn.closest<HTMLElement>(".enqCard")!;
        const id = Number(card.dataset.id);
        const willOpen = enqOpenId !== id;
        enqOpenId = willOpen ? id : null;
        all<HTMLElement>(".enqCard", listEl).forEach((c) => {
          const open = Number(c.dataset.id) === enqOpenId;
          c.classList.toggle("open", open);
          $(".enqHead", c).setAttribute("aria-expanded", String(open));
          $<HTMLElement>(".enqBody", c).hidden = !open;
        });
      };
    });

    rows.forEach((r) => {
      const saveBtn = $<HTMLButtonElement>("#save" + r.id, listEl);
      const delBtn = $<HTMLButtonElement>("#del" + r.id, listEl);
      saveBtn.onclick = async () => {
        const nextStatus = $<HTMLSelectElement>("#s" + r.id, listEl).value;
        const nextNotes = $<HTMLTextAreaElement>("#n" + r.id, listEl).value;
        saveBtn.disabled = delBtn.disabled = true;
        try {
          await api("inbox", {
            id: r.id,
            status: nextStatus,
            notes: nextNotes,
          });
          r.status = nextStatus;
          r.notes = nextNotes;
          knownUnread = db.inbox.filter(
            (x) => (x.status || "New") === "New",
          ).length;
          syncEnquiryIndicators(knownUnread);
          inbox();
          say("Enquiry saved.");
        } finally {
          saveBtn.disabled = delBtn.disabled = false;
        }
      };
      delBtn.onclick = async () => {
        const d = parseLead(r.data);
        if (
          !confirm(
            `Delete enquiry from ${d.name || "#" + r.id}? This cannot be undone.`,
          )
        )
          return;
        saveBtn.disabled = delBtn.disabled = true;
        try {
          await api("inbox", { id: r.id, action: "delete" });
          db.inbox = db.inbox.filter((x) => x.id !== r.id);
          if (enqOpenId === r.id) enqOpenId = null;
          knownUnread = db.inbox.filter(
            (x) => (x.status || "New") === "New",
          ).length;
          syncEnquiryIndicators(knownUnread);
          inbox();
          say("Enquiry deleted.");
        } finally {
          saveBtn.disabled = delBtn.disabled = false;
        }
      };
    });
  }

  renderCards();

  all<HTMLButtonElement>(".enqPill", $("#view")).forEach((pill) => {
    pill.onclick = () => {
      enqFilter = pill.dataset.filter || "All";
      all<HTMLButtonElement>(".enqPill", $("#view")).forEach((p) =>
        p.setAttribute("aria-pressed", String(p === pill)),
      );
      renderCards();
    };
  });

  findEl.oninput = () => {
    enqQuery = findEl.value;
    renderCards();
  };

  $("#enqRefresh").onclick = async () => {
    enqOpenId = null;
    db = await api("state");
    knownLatestId = Math.max(
      knownLatestId,
      ...db.inbox.map((r) => Number(r.id) || 0),
      0,
    );
    knownUnread = db.inbox.filter(
      (r) => (r.status || "New") === "New",
    ).length;
    syncEnquiryIndicators(knownUnread);
    inbox();
    say("Enquiries refreshed.");
  };

  const alertBtn = $("#enqBrowserAlert") as HTMLButtonElement | undefined;
  if (alertBtn) {
    alertBtn.onclick = async () => {
      if (localStorage.getItem("ylt_alerts") === "1") {
        localStorage.removeItem("ylt_alerts");
        alertBtn.textContent = "Enable desktop alerts";
        say("Desktop alerts paused.");
        return;
      }
      const perm =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      if (perm === "granted") {
        localStorage.setItem("ylt_alerts", "1");
        alertBtn.textContent = "Desktop alerts: On";
        say("Desktop alerts enabled while the dashboard is open.");
      } else {
        say("Allow notifications in your browser settings to enable alerts.");
      }
    };
  }
}
async function toWebp(
  bitmap: ImageBitmap | HTMLVideoElement,
  maxWidth: number,
) {
  const w =
    bitmap instanceof HTMLVideoElement ? bitmap.videoWidth : bitmap.width;
  const h =
    bitmap instanceof HTMLVideoElement ? bitmap.videoHeight : bitmap.height;
  const width = Math.min(maxWidth, w),
    height = Math.max(1, Math.round((width * h) / w));
  if (height > 6000) throw Error("Please crop the image to a shorter height.");
  const canvas = document.createElement("canvas");
  for (const scale of [1, 0.8, 0.64, 0.5]) {
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.84, 0.72, 0.6, 0.48, 0.36]) {
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(Error("Image conversion failed."))),
          "image/webp",
          quality,
        ),
      );
      if (blob.type !== "image/webp")
        throw Error("This browser cannot encode WebP images.");
      if (blob.size <= MAX_MEDIA_BYTES) return blob;
    }
  }
  throw Error(
    "Image exceeds 250 KB after WebP compression. Choose a smaller image.",
  );
}
const accept = {
  image: "image/png,image/jpeg,image/webp",
  video: "video/mp4,video/webm",
  download: "application/pdf",
};
async function upload(file: File, alt: string) {
  const data = new FormData();
  data.set("alt", alt);
  data.set("name", file.name);
  if (file.type === "application/pdf") {
    if (file.size > PDF_LIMIT) throw Error("Choose a PDF up to 5 MB.");
    data.set("file", file);
  } else if (file.type.startsWith("video/")) {
    if (file.size > VIDEO_LIMIT) throw Error("Choose a reel up to 2.5 MB.");
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    try {
      video.muted = true;
      video.playsInline = true;
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(
          () =>
            reject(Error("Cannot load the reel. Try a shorter H.264 clip.")),
          15000,
        );
        video.onloadedmetadata = () => {
          video.currentTime = Number.isFinite(video.duration)
            ? video.duration * 0.55
            : 0;
        };
        video.onseeked = () => {
          clearTimeout(timeout);
          resolve();
        };
        video.onerror = () => {
          clearTimeout(timeout);
          reject(Error("Cannot read the reel. Try H.264 MP4 with faststart."));
        };
        video.src = url;
      });
      data.set("-480.webp", await toWebp(video, 480));
      data.set("file", file);
    } finally {
      URL.revokeObjectURL(url);
    }
  } else {
    if (!alt.trim()) throw Error("Enter alternative text for the image.");
    const bitmap = await createImageBitmap(file);
    try {
      for (const w of [480, 1200])
        data.set("-" + w + ".webp", await toWebp(bitmap, w));
    } finally {
      bitmap.close();
    }
  }
  return api("media", data);
}
function settings() {
  $("#view").innerHTML =
    btn("audit", "Audit history") +
    `<aside class="card pad"><h3>MCP Access Info</h3><p>${esc(db.mcp.endpoint)}</p>
      MCP_API_TOKEN · ${db.mcp.bearer ? "Configured" : "Not set"}<br>OAuth · ${db.mcp.oauth ? "Configured" : "Unavailable"}</aside>
      <form class="card pad">
      <h3>Featured Landing Reel Video</h3>
      <label>Upload MP4 or WebM (up to 2.5 MB)<input type="file" id="featuredFile" accept="${accept.video}"></label>
      ${db.settings.featuredReel ? '<label class="feature"><input type="checkbox" id="removeReel"> Use the default reel instead</label>' : ""}
      <label>Reel caption<input name="featuredReelCaption" maxlength="150" value="${esc(db.settings.featuredReelCaption)}"></label>
      ${Object.entries(db.settings)
        .filter(
          ([k]) =>
            !["name", "owner", "role"].includes(k) &&
            !k.startsWith("featuredReel"),
        )
        .map(
          ([k, v]) =>
            `<label>${esc(k === "analytics" ? "Analytics (consent asks readers first)" : k === "whatsapp" ? "WhatsApp with country code, digits only" : k)}${k === "analytics" ? '<select name="analytics">' + options(["off", "consent"], v) + "</select>" : '<input name="' + k + '" value="' + esc(v) + '">'}</label>`,
        )
        .join("")}<button class="btn">Save settings</button></form>`;
  $("#audit").onclick = () => show("audit");
  const f = $<HTMLFormElement>("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(f));
    const file = $<HTMLInputElement>("#featuredFile").files?.[0];
    const submit = $<HTMLButtonElement>("button", f);
    submit.disabled = true;
    try {
      if (file) {
        if (!accept.video.split(",").includes(file.type))
          throw Error("Choose MP4 or WebM.");
        data.featuredReel = "/media/" + (await upload(file, "")).id;
      } else if ($<HTMLInputElement>("#removeReel")?.checked)
        data.featuredReel = "";
      await api("settings", data);
    } finally {
      submit.disabled = false;
    }
    await show(current.view);
    say("Settings saved.");
  };
}
function audit() {
  $("#view").innerHTML =
    db.audit
      .map(
        (v) => `<p>${date(v.created)} · ${esc(v.action)} · ${esc(v.slug)}</p>`,
      )
      .join("") || "<p>No actions recorded.</p>";
}
request("admin/session")
  .then((v) => {
    if (v.signed) return restoreView();
    login();
    say(v.warning || "");
  })
  .catch(() => {
    login();
    say("Dashboard unavailable. Check the D1 binding and migrations.");
  });
