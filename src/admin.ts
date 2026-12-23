import { compose } from "./composer";
import { coverUrl, https, VIDEO_LIMIT, PDF_LIMIT } from "./media";
import { $, all } from "./base";
import {
  introduction,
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
};
let db: Dashboard,
  stats: Row[] = [],
  range = 30,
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
  recordView(view, index);
  say(editing && !post ? "This post is no longer available." : "");
  const page = post ? "posts" : (view as keyof typeof views);
  const [name, render] = views[page];
  out.hidden = false;
  root.innerHTML = `<nav class="dashboardNav" aria-label="Dashboard">${pages.map((key) => `<button aria-pressed="${page === key}">${views[key][0]}</button>`).join("")}</nav>
  <div id="panel"><h1>${name}</h1><div id="view"></div></div>`;
  all(".dashboardNav button").forEach(
    (b, i) => (b.onclick = () => show(pages[i])),
  );
  if (view === "settings" && db.missing.length)
    $("#panel").insertAdjacentHTML(
      "afterbegin",
      '<p class="warning">Missing configuration · ' +
        esc(db.missing.join(", ")) +
        "</p>",
    );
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
    $("#bulk").hidden = true;
    $("#rows").innerHTML =
      filtered
        .map(
          (p) => `<div class="postRow">
      <input type="checkbox" aria-label="Select ${esc(p.slug)}" value="${p.id}">
      <div>${p.trash ? esc(p.translations.en.title) : `<button id="e${p.id}">${esc(p.translations.en.title) || "Untitled"}</button>`}
      <small>${esc(p.category)} · ${date(p.publish || p.updated)} IST</small></div>
      <span class="postStatus">${status(p)}${p.featured ? " · Featured" : ""}</span>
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
  $("#panel").innerHTML = `<div class="composer">
    <div class="composeBar">
      <span id="saving" role="status">${status(post)}</span>
      <select aria-label="Category" id="category">${options([...new Set([...categories, post.category])], post.category)}</select>
      <select aria-label="Status" id="status">${options(scheduled ? ["Draft", "Published", "Scheduled"] : ["Draft", "Published"], status(post))}</select>
      ${btn("previewPost", "Preview")}${btn("publish", "Save", false)}
    </div>
    <label class="feature"><input type="checkbox" id="featured" ${post.featured ? "checked" : ""}>Feature on Landing Page (#guides)</label>
    <textarea rows="1" id="title" aria-label="Title" placeholder="Post title">${esc(t.title)}</textarea>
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
        ["link", "Link"],
        ["image", "Insert image", "Image"],
      ]
        .map(
          ([id, label, short]) =>
            `<button id="${id}" aria-label="${label}" title="${label}">${short || label}</button>`,
        )
        .join("")}
      <input hidden type="file" id="inlineFile" accept="${accept.image}">
    </div><div id="canvas"></div>
    <dialog id="preview">${btn("desktop", "Desktop")}${btn("mobile", "Mobile")}${btn("close", "Close")}<iframe title="Guide preview" sandbox="allow-same-origin"></iframe></dialog>
  </div>`;
  const input = (id: string) => $<HTMLInputElement>("#" + id);
  const saving = $("#saving"),
    statusField = $<HTMLSelectElement>("#status");
  const refresh = () => {
    $("#publish").textContent =
      statusField.value === "Draft"
        ? "Save draft"
        : statusField.value === "Scheduled"
          ? "Save scheduled"
          : status(post) === "Published"
            ? "Update"
            : "Publish";
  };
  refresh();
  function changed() {
    dirty = true;
    clearTimeout(timer);
    saving.textContent = "Unsaved changes";
    if (!post.publish && statusField.value === "Draft" && t.title.trim())
      timer = window.setTimeout(() => save(false), 1800);
  }
  function lock(value: boolean) {
    busy = value;
    for (const el of all<HTMLButtonElement>(
      ".composer button, .composer input, .composer select",
    ))
      el.disabled = value;
  }
  const link = input("pdfLink");
  let updateCoverAlt = !cover?.alt || cover.alt === t.title;
  function sync() {
    if (link.value && !https(link.value.trim())) {
      link.setCustomValidity("Use a valid HTTPS link.");
      link.reportValidity();
      return false;
    }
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
  statusField.onchange = () => {
    refresh();
    changed();
  };
  input("category").onchange = () => {
    post.category = input("category").value;
    changed();
  };
  input("featured").onchange = () => {
    const field = input("featured");
    if (
      field.checked &&
      db.posts.filter((p) => p.id !== post.id && p.featured).length >= 6
    ) {
      field.checked = false;
      return say("Unfeature another guide first. Only six can be featured.");
    }
    post.featured = Number(field.checked);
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
    frame = $<HTMLIFrameElement>("iframe", preview);
  $("#previewPost").onclick = async () => {
    if (!sync()) return;
    frame.width = "1280";
    frame.srcdoc =
      '<!doctype html><html lang="en"><head><link rel="stylesheet" href="/theme.css"></head><body>' +
      (await api("preview", { post })) +
      "</body></html>";
    preview.showModal();
  };
  $("#mobile").onclick = () => (frame.width = "390");
  $("#desktop").onclick = () => (frame.width = "1280");
  $("#close").onclick = () => preview.close();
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
