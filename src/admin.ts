import { compose } from "./composer";
import {
  downloadUrl,
  videoKey,
  pdfKey,
  posterKey,
  VIDEO_LIMIT,
  PDF_LIMIT,
} from "./media";
import { $, all } from "./base";
import {
  languages,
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
  media: Row[];
  audit: Row[];
  settings: Site;
  missing: string[];
  mcp: { endpoint: string; bearer: boolean; oauth: boolean };
};
let db: Dashboard,
  stats: Row[] = [],
  range = 30,
  active = "Posts",
  timer: number,
  leave: (() => Promise<boolean>) | null = null;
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
const pages = ["Posts", "New post", "Media", "Enquiries", "Settings"];

function say(msg: string) {
  notice.textContent = msg;
}
async function request(path: string, data?: unknown): Promise<any> {
  const form = data instanceof FormData;
  const res = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: form ? {} : { "Content-Type": "application/json" },
          body: form ? data : JSON.stringify(data),
        }
      : {},
  );
  const value = res.headers.get("content-type")?.includes("json")
    ? await res.json()
    : await res.text();
  if (res.status === 401 && path !== "login") {
    login();
    throw Error("Sign in again.");
  }
  if (res.ok && path.startsWith("admin/")) resetIdleTimer();
  if (!res.ok) throw Error(value.error || "Request failed. Please retry.");
  return value;
}
const api = (p: string, d?: unknown) => request("admin/" + p, d);
window.onunhandledrejection = (e) => {
  e.preventDefault();
  say(e.reason?.message || "Unable to complete this action.");
};
function login() {
  disposeEditor?.();
  clearTimeout(timer);
  leave = null;
  out.hidden = true;
  root.innerHTML = `<form class="card pad login"><h1>Owner sign in</h1><label>Email<input autocomplete="username" type="email" name="email" required></label><label>Password<input type="password" autocomplete="current-password" name="password" required></label><label>Authenticator code<input inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" name="code" required></label><button class="btn">Sign in</button></form>`;
  const f = $<HTMLFormElement>("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    await request("login", Object.fromEntries(new FormData(f)));
    await show("Posts");
  };
}
out.onclick = async () => {
  if (leave && !(await leave())) return;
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
async function show(name: string) {
  const requestId = ++navigation;
  if (leave && !(await leave())) return;
  leave = null;
  clearTimeout(timer);
  say("");
  active = name;
  const result = await Promise.all([api("state"), api("stats?days=" + range)]);
  if (requestId !== navigation) return;
  [db, stats] = result;
  out.hidden = false;
  root.innerHTML = `<nav class="dashboardNav" aria-label="Dashboard">${pages.map((v) => `<button aria-pressed="${name === v}">${v}</button>`).join("")}</nav>
  <div id="panel"><h1>${esc(name)}</h1><div id="view"></div></div>`;
  all(".dashboardNav button").forEach(
    (b) => (b.onclick = () => show(b.innerText)),
  );
  if (name === "Settings" && db.missing.length)
    $("#panel").insertAdjacentHTML(
      "afterbegin",
      '<p class="warning">Missing configuration · ' +
        esc(db.missing.join(", ")) +
        "</p>",
    );
  const routes: Record<string, () => void> = {
    Posts: posts,
    "New post": () => editor(),
    Media: media,
    Enquiries: inbox,
    Settings: settings,
    Overview: overview,
    Audit: audit,
  };
  routes[name]();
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
      stats = await api("stats?days=" + n);
      if (active === "Overview") overview();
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
              : b.updated - a.updated,
    );
    $("#bulk").hidden = true;
    $("#rows").innerHTML =
      filtered
        .map(
          (p) => `<div class="postRow">
      <input type="checkbox" aria-label="Select ${esc(p.slug)}" value="${p.id}">
      <div>${p.trash ? esc(p.translations.en.title) : `<button id="e${p.id}">${esc(p.translations.en.title) || "Untitled"}</button>`}
      <small>${esc(p.category)} · ${date(p.publish || p.updated)} IST · ${Object.keys(
        p.translations,
      )
        .map((l) => esc(l))
        .join(" / ")}</small></div>
      <span class="postStatus">${status(p)}${p.featured ? " · Featured" : ""}</span>
      ${p.trash ? btn("r" + p.id, "Restore") + btn("d" + p.id, "Delete forever") : btn("t" + p.id, "Share & stats")}
      </div>`,
        )
        .join("") || "<p>No posts found.</p>";
    filtered.forEach((p) => {
      if (p.trash) {
        $("#r" + p.id).onclick = async () => {
          await api("post", { post: p, action: "restore" });
          await show(active);
        };
        $("#d" + p.id).onclick = async () => {
          const confirm = prompt(
            "Permanently delete this guide? Type " + p.slug,
          );
          if (confirm !== null) {
            await api("post", { post: p, action: "delete", confirm });
            await show(active);
          }
        };
      } else {
        $("#e" + p.id).onclick = () => editor(p);
        $("#t" + p.id).onclick = () => tools(p);
      }
    });
  }
  input.oninput = filter.onchange = sort.onchange = list;
  list();
  $("#metrics").onclick = () => show("Overview");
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
        await show(active);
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
  modal.innerHTML = `<h3>${esc(title)}</h3><p>${values[0]} views · ${values[3]} completion</p>${[25, 50, 75, 100].map((d) => `<p>${d}% depth · ${rows.filter((v) => v.depth >= d).length} visits</p>`).join("")}<div class="actions"><a class="btn" download="${p.slug}.csv" href="data:text/csv,${encodeURIComponent(csv)}">Export CSV</a><button class="btn light" data-copy="${esc(url)}copy">Copy link</button><a target="_blank" rel="noopener" class="btn" href="https://wa.me/?text=${link("whatsapp")}">WhatsApp</a><a class="btn" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=${link("linkedin")}">LinkedIn</a><a class="btn" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?url=${link("x")}">X</a></div><p>Instagram caption</p><textarea readonly>${esc(title + "\n\n" + p.translations.en.excerpt + "\n\nRead the setup on the Blog → " + url + "instagram")}</textarea><div class="actions"><button class="btn" data-copy="">Copy caption</button>${btn("close", "Close")}</div>`;
  $('[data-copy=""]', modal).dataset.copy = $<HTMLTextAreaElement>(
    "textarea",
    modal,
  ).value;
  $("#close").onclick = () => modal.close();
  modal.showModal();
}
function editor(original?: Post) {
  window.scrollTo({ top: 0, behavior: "instant" });
  const empty = () => ({
    title: "",
    excerpt: "",
    status: "Draft",
    blocks: [] as Block[],
  });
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
        translations: { en: { ...empty(), status: "Ready" } },
      };
  let lang = "en",
    dirty = false,
    customSlug = !!original && !post.slug.startsWith("draft-"),
    writer: ReturnType<typeof compose> | undefined;
  let target = status(post),
    schedule =
      target === "Scheduled"
        ? new Date(post.publish! + 19800000).toISOString().slice(0, 16)
        : "";
  let pending: Promise<boolean> | undefined;
  function changed() {
    dirty = true;
    clearTimeout(timer);
    $("#saving").textContent = "Unsaved changes";
    if (target === "Draft" && !post.publish)
      timer = window.setTimeout(() => save(false), 1500);
  }
  async function persist(explicit: boolean) {
    const publishing = explicit && target !== "Draft";
    const when =
      target === "Scheduled" ? Date.parse(schedule + "+05:30") : null;
    if (
      publishing &&
      (!post.translations.en.title.trim() ||
        !post.slug ||
        post.slug.startsWith("draft-"))
    ) {
      say("Enter an English title and slug.");
      return false;
    }
    if (publishing && target === "Scheduled" && (!when || when <= Date.now())) {
      say("Choose a future date and time in IST.");
      return false;
    }
    const saving = $("#saving");
    saving.textContent = "Saving…";
    dirty = false;
    say("");
    try {
      const result = await api("post", {
        post: { ...post, publish: when },
        action: publishing ? "publish" : "draft",
      });
      post.id = result.id;
      post.updated = result.updated;
      post.publish = result.publish;
      if (!dirty) post.slug = result.slug;
      if (result.publish) customSlug = true;
      saving.textContent = dirty
        ? "Unsaved changes"
        : "Saved · " + status(post);
      return !dirty;
    } catch (error) {
      dirty = true;
      saving.textContent = "Save failed";
      say((error as Error).message);
      return false;
    }
  }
  async function save(explicit: boolean) {
    while (pending) await pending;
    clearTimeout(timer);
    if (!explicit && (!dirty || post.publish || target !== "Draft"))
      return !dirty;
    pending = persist(explicit);
    const ok = await pending;
    pending = undefined;
    return ok;
  }
  const warn = (e: BeforeUnloadEvent) => {
    if (dirty || pending) e.preventDefault();
  };
  window.addEventListener("beforeunload", warn);
  disposeEditor = () => {
    window.removeEventListener("beforeunload", warn);
    writer?.destroy();
    disposeEditor = undefined;
  };
  leave = async () => {
    if (!(await save(false)) && !confirm("Discard unsaved changes?"))
      return false;
    disposeEditor?.();
    return true;
  };
  function render() {
    writer?.destroy();
    const t = post.translations[lang] || empty();
    const update = () => {
      post.translations[lang] = t;
      changed();
    };
    $("#panel").innerHTML = `<div class="composer">
      <div class="composeBar">
        <select aria-label="Language" id="locale">${Object.entries(languages)
          .map(
            ([l, name]) =>
              `<option value="${l}" ${l === lang ? "selected" : ""}>${name}</option>`,
          )
          .join("")}</select>
        <span id="saving" role="status">${dirty ? "Unsaved changes" : status(post)}</span>
        ${btn("previewPost", "Preview")}${btn("publish", "Save", false)}
      </div>
      <textarea rows="1" id="title" aria-label="Title" placeholder="Post title">${esc(t.title)}</textarea>
      <div class="controls">
      <label>URL slug<input id="slug" value="${post.slug.startsWith("draft-") ? "" : esc(post.slug)}" placeholder="post-title"></label>
      <label>Category<select id="category">${options(categories, post.category)}</select></label>
      <label>Status<select id="status">${options(["Draft", "Published", "Scheduled"], target)}</select></label>
      <label id="dateField">Publish at (IST)<input type="datetime-local" id="when" value="${esc(schedule)}"></label>
      </div>
      ${lang === "en" ? "" : `<div class="actions">${btn("duplicate", "Copy English")}<select id="state" aria-label="Translation status">${options(["Draft", "Ready"], t.status)}</select></div>`}
      <details><summary>Summary &amp; level</summary><label>Introduction<textarea id="excerpt">${esc(t.excerpt)}</textarea></label><label>Level<input id="level" value="${esc(post.level)}"></label></details>
      <label class="feature"><input type="checkbox" id="featured" ${post.featured ? "checked" : ""}> Feature on Landing Page (#guides)</label>
      <small>Choose up to three. Published guides appear newest first. Leave all unchecked to show the latest three.</small>
      <div id="helpers"></div>
      <div class="toolbar" role="toolbar" aria-label="Formatting">
      ${[
        ["undo", "Undo", "↶"],
        ["redo", "Redo", "↷"],
        ["bold", "Bold", "B"],
        ["italic", "Italic", "I"],
        ["heading", "Heading"],
        ["bullet", "Bullet list", "• List"],
        ["link", "Link"],
        ["image", "Insert image", "Image"],
        ["download", "Attach downloadable guide / PDF", "Guide / PDF"],
        ["video", "Insert short video reel", "Reel"],
      ]
        .map(
          ([id, label, short]) =>
            `<button id="${id}" aria-label="${label}" title="${label}">${short || label}</button>`,
        )
        .join("")}
      <select id="extra" aria-label="More tools"><option value="">More</option>${options(["step", "prompt", "checklist", "callout", "faq", "divider", "cta", "cover"])}</select>
      </div><div id="canvas"></div>
      <dialog id="pick"></dialog>
      <dialog id="preview">${btn("desktop", "Desktop")}${btn("mobile", "Mobile")}${btn("close", "Close")}<iframe title="Guide preview" sandbox="allow-same-origin"></iframe></dialog>
    </div>`;
    const input = (id: string) => $<HTMLInputElement>("#" + id);
    const bind = (id: string, fn: (v: string) => void) => {
      const el = input(id);
      if (el)
        el.oninput = () => {
          fn(el.value);
          update();
        };
    };
    const slugify = (v: string) =>
      v
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    bind("title", (v) => {
      t.title = v;
      if (lang === "en" && !customSlug)
        post.slug = input("slug").value = slugify(v);
    });
    bind("slug", (v) => {
      customSlug = !!v;
      post.slug = input("slug").value = v
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-");
    });
    input("featured").onchange = () => {
      if (
        input("featured").checked &&
        db.posts.filter((p) => p.id !== post.id && p.featured).length >= 3
      ) {
        input("featured").checked = false;
        return say(
          "Unfeature another guide first. Only three can be featured.",
        );
      }
      post.featured = Number(input("featured").checked);
      changed();
    };
    bind("category", (v) => (post.category = v));
    bind("level", (v) => (post.level = v));
    bind("excerpt", (v) => (t.excerpt = v));
    bind("when", (v) => (schedule = v));
    bind("state", (v) => (t.status = v));
    const refresh = () => {
      $("#dateField").hidden = target !== "Scheduled";
      $("#publish").textContent =
        target === "Draft"
          ? "Save draft"
          : target === "Scheduled"
            ? "Schedule"
            : status(post) === "Published"
              ? "Update"
              : "Publish";
    };
    refresh();
    bind("status", (v) => {
      target = v;
      refresh();
    });
    $("#publish").onclick = async () => {
      if (await save(true)) refresh();
    };
    $("#locale").onchange = () => {
      lang = input("locale").value;
      render();
    };
    if (lang !== "en")
      $("#duplicate").onclick = () => {
        if (
          (t.title || t.blocks.length) &&
          !confirm("Replace this translation?")
        )
          return;
        post.translations[lang] = {
          ...structuredClone(post.translations.en),
          status: "Draft",
        };
        changed();
        render();
      };
    const preview = $<HTMLDialogElement>("#preview"),
      frame = $<HTMLIFrameElement>("iframe", preview);
    $("#previewPost").onclick = async () => {
      if (!post.translations[lang]) return say("Write this translation first.");
      frame.width = "1280";
      frame.srcdoc =
        '<!doctype html><html lang="' +
        lang +
        '"><head><link rel="stylesheet" href="/theme.css"></head><body>' +
        (await api("preview", { post, lang })) +
        "</body></html>";
      preview.showModal();
    };
    $("#mobile").onclick = () => (frame.width = "390");
    $("#desktop").onclick = () => (frame.width = "1280");
    $("#close").onclick = () => preview.close();

    const canvas = (writer = compose(
      $("#canvas"),
      t.blocks,
      (blocks) => {
        t.blocks = blocks;
        helpers();
        update();
      },
      (block, pos) => pick(canvas, block, pos),
    ));
    // Resolve positions from the current ProseMirror document, including after undo.
    function helpers() {
      const cover = canvas.embeds("cover")[0]?.block;
      const pdf = canvas.embeds("download")[0]?.block;
      const steps = canvas.embeds("step");
      const prompt = canvas.embeds("prompt")[0]?.block;
      $("#helpers").innerHTML = `<div class="guideTools">
        <div>${btn("thumbnail", "9:16 Reel Thumbnail")}${cover?.image ? `<img class="thumbPreview" src="${esc(cover.image)}-480.webp" alt="${esc(cover.alt)}"/>` : ""}</div>
        <div>${btn("pdfGuide", "PDF Guide")}<small>${esc(pdf?.text || "Upload, choose from Media or paste an HTTPS link")}</small></div>
        <div>${btn("setupStep", "Brief Setup Steps · Add")}${steps.map(({ block }, idx) => btn("step" + idx, idx + 1 + ". " + block.text.slice(0, 45))).join("")}</div>
        <div>${btn("copyPrompt", "Copyable Prompt")}<small>${esc(prompt?.text.slice(0, 90))}</small></div>
      </div>`;
      for (const [id, type] of [
        ["thumbnail", "cover"],
        ["pdfGuide", "download"],
        ["copyPrompt", "prompt"],
      ]) {
        $("#" + id).onclick = () => {
          const found = canvas.embeds(type)[0];
          pick(
            canvas,
            found?.block || {
              type,
              text: type === "download" ? "Open / Download PDF Guide" : "",
            },
            found?.pos,
            true,
          );
        };
      }
      $("#setupStep").onclick = () =>
        pick(canvas, { type: "step", text: "" }, undefined, true);
      steps.forEach(
        ({ block, pos }, idx) =>
          ($("#step" + idx).onclick = () => pick(canvas, block, pos)),
      );
    }
    helpers();
    for (const [id, command] of Object.entries(canvas.commands))
      $("#" + id).onclick = command;
    for (const type of ["image", "download", "video"])
      $("#" + type).onclick = () =>
        pick(canvas, {
          type,
          text: type === "download" ? "Download guide" : "",
        });
    $("#extra").onchange = () => {
      const type = input("extra").value;
      input("extra").value = "";
      if (type === "divider") canvas.insert({ type, text: "" });
      else if (type) pick(canvas, { type, text: "" });
    };
  }
  render();
}
function inbox() {
  $("#view").innerHTML =
    db.inbox
      .map(
        (r) =>
          `<article class="card pad"><strong>${date(r.created)} · ${esc(r.source)}</strong>${Object.entries(
            JSON.parse(r.data),
          )
            .map(([k, v]) => `<p><b>${esc(k)}</b>　${esc(v)}</p>`)
            .join(
              "",
            )}<label>Status<select id="s${r.id}">${options(["New", "Contacted", "Proposal sent", "Won", "Closed"], r.status)}</select></label><label>Notes<textarea id="n${r.id}">${esc(r.notes)}</textarea></label>${btn("save" + r.id, "Save")}</article>`,
      )
      .join("") || "<p>No enquiries yet.</p>";
  db.inbox.forEach(
    (r) =>
      ($("#save" + r.id).onclick = async () => {
        await api("inbox", {
          id: r.id,
          status: $<HTMLSelectElement>("#s" + r.id).value,
          notes: $<HTMLTextAreaElement>("#n" + r.id).value,
        });
        say("Enquiry saved.");
      }),
  );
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
type Kind = "image" | "download" | "video";
const accept = {
  image: "image/png,image/jpeg,image/webp",
  video: "video/mp4,video/webm",
  download: "application/pdf",
};
const kindOf = (id: string): Kind =>
  videoKey.test(id) ? "video" : pdfKey.test(id) ? "download" : "image";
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
  const item = await api("media", data);
  db.media.unshift(item);
  return item;
}
function pick(
  writer: ReturnType<typeof compose>,
  block: Block,
  pos?: number,
  append = false,
) {
  const modal = $<HTMLDialogElement>("#pick"),
    b = { ...block },
    type = b.type;
  const kind: Kind | undefined = ["image", "cover", "step"].includes(type)
    ? "image"
    : type === "download" || type === "video"
      ? type
      : undefined;
  const existing = kind === "image" ? b.image : b.url;
  const label =
    kind === "download"
      ? "Button label"
      : kind === "video"
        ? "Reel description"
        : type === "image" || type === "cover"
          ? "Caption"
          : "Text";
  const items = db.media.filter((m) => kindOf(m.id) === kind);
  modal.innerHTML = `<form><h3>${pos === undefined ? "Insert" : "Edit"} ${esc(type === "download" ? "guide / PDF" : type === "video" ? "reel" : type)}</h3>
  ${
    kind
      ? `<label>Choose from Media<select name="media"><option value="">Select a file</option>
    ${existing?.startsWith("/examples/") ? `<option value="${esc(existing)}" selected>Worked example</option>` : ""}
    ${items.map((m) => `<option value="/media/${esc(m.id)}" ${existing === "/media/" + m.id ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select></label>
    <label>Or upload ${kind === "image" ? "an image" : kind === "download" ? "a PDF (up to 5 MB)" : "H.264 faststart MP4 or WebM (up to 2.5 MB)"}<input type="file" accept="${accept[kind]}"></label>
    ${kind === "download" ? `<label>Or paste an HTTPS download link<input name="url" type="url" value="${esc(existing?.startsWith("https:") ? existing : "")}"></label>` : ""}
    ${kind === "image" ? `<label>Alternative text<input name="alt" value="${esc(b.alt)}"></label>` : ""}`
      : ""
  }
  <label>${label}${kind && type !== "step" ? `<input name="text" value="${esc(b.text)}">` : `<textarea name="text">${esc(b.text)}</textarea>`}</label>
  ${["step", "faq", "callout"].includes(type) ? `<label>Details<textarea name="detail">${esc(b.detail)}</textarea></label>` : ""}
  <p role="alert"></p><div class="actions"><button class="btn">${pos === undefined ? "Insert" : "Apply"}</button>${btn("cancel", "Cancel")}${pos === undefined ? "" : btn("remove", "Remove")}</div></form>`;
  const form = $<HTMLFormElement>("form", modal),
    file = $<HTMLInputElement>("[type=file]", modal),
    field = (name: string) => $<HTMLInputElement>("[name=" + name + "]", form);
  $("#cancel").onclick = () => modal.close();
  if (pos !== undefined)
    $("#remove").onclick = () => {
      modal.close();
      writer.remove(pos);
    };
  if (kind) {
    field("media").onchange = () => {
      file.value = "";
      if (field("url")) field("url").value = "";
      if (field("alt"))
        field("alt").value =
          items.find((m) => "/media/" + m.id === field("media").value)?.alt ||
          b.alt ||
          "";
    };
    file.onchange = () => {
      field("media").value = "";
      if (field("url")) field("url").value = "";
    };
    if (field("url"))
      field("url").oninput = () => {
        field("media").value = "";
        file.value = "";
      };
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    const submit = $<HTMLButtonElement>("button", form);
    submit.disabled = true;
    try {
      b.text = field("text").value;
      if (field("detail")) b.detail = field("detail").value;
      if (kind) {
        if (kind === "download" && !b.text.trim())
          throw Error("Add a button label.");
        const alt = field("alt")?.value.trim() || "";
        let src = field("media").value || field("url")?.value.trim() || "";
        if (file.files?.length) {
          if (!accept[kind].split(",").includes(file.files[0].type))
            throw Error("Choose a supported file type.");
          src = "/media/" + (await upload(file.files[0], alt)).id;
        }
        if (type !== "step" && !src)
          throw Error("Choose a file or upload one.");
        if (kind === "image") {
          if (src && !alt) throw Error("Enter alternative text.");
          b.image = src;
          b.alt = alt;
        } else {
          if (kind === "download" && !downloadUrl(src))
            throw Error("Use a valid HTTPS link.");
          b.url = src;
          if (kind === "video" && !b.text) b.text = "Guide preview";
        }
      }
      if (!modal.open || !form.isConnected) return;
      modal.close();
      writer.insert(b, pos, append);
    } catch (e) {
      $("[role=alert]", form).textContent = (e as Error).message;
    } finally {
      submit.disabled = false;
    }
  };
  modal.showModal();
}
function media() {
  const used = (id: string) =>
    [db.settings.featuredReel, db.settings.featuredReelPoster].some((value) =>
      value.includes(id),
    )
      ? ["Landing reel"]
      : db.posts
          .filter((p) => JSON.stringify(p.translations).includes(id))
          .map((p) => p.translations.en.title);
  $("#view").innerHTML =
    `<form class="controls"><label>Image, PDF or reel<input type="file" accept="${Object.values(accept).join(",")}" required></label><label>Alternative text for images<input name="alt"></label><button class="btn">Upload</button></form>
  <p>WebP images up to 250 KB per size · PDF up to 5 MB · H.264 faststart MP4 or WebM up to 2.5 MB</p>
  <div class="grid">${db.media
    .map(
      (m) => `<article class="card pad">
    ${kindOf(m.id) === "download" ? "" : `<img class="mediaThumb" src="/media/${esc(kindOf(m.id) === "video" ? posterKey(m.id) : m.id + "-480.webp")}" alt="${esc(m.alt)}">`}
    <a href="/media/${esc(m.id + (kindOf(m.id) === "image" ? "-1200.webp" : ""))}" target="_blank" rel="noopener"><strong>${esc(m.name)}</strong> ↗</a>
    <p>Used in ${esc(used(m.id).join(", ") || "no posts")}</p>${btn("delete" + m.id, "Delete")}</article>`,
    )
    .join("")}</div>`;
  const form = $<HTMLFormElement>("form");
  form.onsubmit = async (e) => {
    e.preventDefault();
    const submit = $<HTMLButtonElement>("button", form);
    submit.disabled = true;
    try {
      await upload(
        $<HTMLInputElement>("[type=file]").files![0],
        $<HTMLInputElement>("[name=alt]").value,
      );
      if (active === "Media") await show(active);
    } finally {
      submit.disabled = false;
    }
  };
  for (const m of db.media)
    document.getElementById("delete" + m.id)!.onclick = async () => {
      if (used(m.id).length)
        return say(
          "Remove this file from Settings and all guides first, including trash.",
        );
      if (confirm("Delete " + m.name + "?")) {
        await api("remove", { id: m.id });
        await show(active);
      }
    };
}
function settings() {
  $("#view").innerHTML =
    btn("audit", "Audit history") +
    `<aside class="card pad"><h3>MCP Access Info</h3><p>${esc(db.mcp.endpoint)}</p>
      MCP_API_TOKEN · ${db.mcp.bearer ? "Configured" : "Not set"}<br>OAuth · ${db.mcp.oauth ? "Configured" : "Unavailable"}</aside>
      <form class="card pad">
      <h3>Featured Landing Reel Video</h3>
      <label>Choose from Media<select name="featuredReel"><option value="">Use default artwork or bundled reel</option>
      ${db.media
        .filter((m) => videoKey.test(m.id))
        .map(
          (m) =>
            `<option value="/media/${esc(m.id)}" ${db.settings.featuredReel === "/media/" + m.id ? "selected" : ""}>${esc(m.name)}</option>`,
        )
        .join("")}</select></label>
      <label>Or upload MP4 or WebM<input type="file" id="featuredFile" accept="${accept.video}"></label>
      <label>Poster<select name="featuredReelPoster"><option value="">Use video poster</option>
      ${db.media
        .filter((m) => kindOf(m.id) === "image")
        .map(
          (m) =>
            `<option value="${esc(m.id)}" ${db.settings.featuredReelPoster === "/media/" + m.id + "-480.webp" ? "selected" : ""}>${esc(m.name)}</option>`,
        )
        .join("")}</select></label>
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
  $("#audit").onclick = () => show("Audit");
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
      }
      await api("settings", data);
    } finally {
      submit.disabled = false;
    }
    await show(active);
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
    if (v.signed) return show("Posts");
    login();
    say(v.warning || "");
  })
  .catch(() => {
    login();
    say("Dashboard unavailable. Check the D1 binding and migrations.");
  });
