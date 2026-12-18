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
};
let db: Dashboard,
  stats: Row[] = [],
  range = 30,
  active = "Overview",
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
const pages = ["Overview", "Posts", "Enquiries", "Media", "Settings", "Audit"];
const langs = Object.keys(languages);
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
  if (res.ok) resetIdleTimer();
  if (!res.ok) throw Error(value.error || "Request failed. Please retry.");
  return value;
}
const api = (p: string, d?: unknown) => request("admin/" + p, d);
window.onunhandledrejection = (e) => {
  e.preventDefault();
  say(e.reason?.message || "Unable to complete this action.");
};
function login() {
  leave = null;
  out.hidden = true;
  root.innerHTML = `<form class="card pad login"><h1>Owner sign in</h1><label>Email<input autocomplete="username" type="email" name="email" required></label><label>Password<input type="password" autocomplete="current-password" name="password" required></label><label>Authenticator code<input inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" name="code" required></label><button class="btn">Sign in</button></form>`;
  const f = $<HTMLFormElement>("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    await request("login", Object.fromEntries(new FormData(f)));
    await show("Overview");
  };
}
out.onclick = async () => {
  if (leave && !(await leave())) return;
  await api("logout", {});
  location.reload();
};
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
  root.innerHTML = `<div class="pills">${pages.map((v) => `<button aria-pressed="${v === name}">${v}</button>`).join("")}</div>${db.missing.length ? '<p class="warning">Missing configuration · ' + esc(db.missing.join(", ")) + "</p>" : ""}<div id="panel"><h1>${name}</h1><div id="view"></div></div>`;
  all(".pills button").forEach((b) => (b.onclick = () => show(b.innerText)));
  [overview, posts, inbox, media, settings, audit][pages.indexOf(name)]();
}
const sum = (rows: Row[], key: string) =>
  rows.reduce((a, v) => a + Number(v[key]), 0);
function numbers(rows: Row[]) {
  const views = sum(rows, "views"),
    reads = rows.filter((r) => r.path.startsWith("/journal/")),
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
    `<div class="controls"><input placeholder="Search posts" id="find"><select aria-label="Filter by status" id="filter">${options(["All", "Published", "Scheduled", "Draft", "Trash"])}</select><select aria-label="Sort" id="sort">${options(["Newest", "Title", "Views", "Completion", "Status"])}</select>${btn("new", "New guide", false)}</div><div class="actions">${["Publish", "Draft", "Trash", "Restore"].map((a) => btn(a, a + " selected")).join("")}</div><p>Last ${range} days · Times in IST · Language order EN / Hinglish / हिन्दी</p><div id="rows"></div><dialog id="tools"></dialog>`;
  const input = $<HTMLInputElement>("#find"),
    filter = $<HTMLSelectElement>("#filter"),
    sort = $<HTMLSelectElement>("#sort");
  const metrics = (p: Post) =>
    numbers(stats.filter((v) => v.path === "/journal/" + p.slug));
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
    $("#rows").innerHTML =
      `<table><thead><tr>${["Select", "Title", "Status", "Languages", "Publish date", "Views", "Completion", "Actions"].map((v) => "<th>" + v + "</th>").join("")}</tr></thead><tbody>${filtered.map((p) => `<tr><td><input type="checkbox" aria-label="Select ${esc(p.slug)}" value="${p.id}"></td><td>${esc(p.translations.en.title) || "Untitled"}<br><small>${esc(p.slug)}</small></td><td>${status(p)}</td><td>${langs.map((l) => '<span title="' + l + " " + esc(p.translations[l]?.status || "Missing") + '">' + (p.translations[l]?.status === "Ready" ? "●" : "○") + "</span>").join(" ")}</td><td>${date(p.publish)}</td><td>${metrics(p)[0]}</td><td>${metrics(p)[3]}</td><td>${p.trash ? btn("r" + p.id, "Restore") + btn("d" + p.id, "Delete forever") : btn("e" + p.id, "Edit") + btn("t" + p.id, "Share & stats")}</td></tr>`).join("")}</tbody></table>`;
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
  $("#new").onclick = () => editor();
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
      "/journal/" +
      p.slug +
      "?utm_source=",
    title = p.translations.en.title;
  const rows = stats.filter((v) => v.path === "/journal/" + p.slug),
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
  modal.innerHTML = `<h3>${esc(title)}</h3><p>${values[0]} views · ${values[3]} completion</p>${[25, 50, 75, 100].map((d) => `<p>${d}% depth · ${rows.filter((v) => v.depth >= d).length} visits</p>`).join("")}<div class="actions"><a class="btn" download="${p.slug}.csv" href="data:text/csv,${encodeURIComponent(csv)}">Export CSV</a><button class="btn light" data-copy="${esc(url)}copy">Copy link</button><a target="_blank" rel="noopener" class="btn" href="https://wa.me/?text=${link("whatsapp")}">WhatsApp</a><a class="btn" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=${link("linkedin")}">LinkedIn</a><a class="btn" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?url=${link("x")}">X</a></div><p>Instagram caption</p><textarea readonly>${esc(title + "\n\n" + p.translations.en.excerpt + "\n\nRead the free guide → " + url + "instagram")}</textarea><div class="actions"><button class="btn" data-copy="">Copy caption</button>${btn("close", "Close")}</div>`;
  $('[data-copy=""]', modal).dataset.copy = $<HTMLTextAreaElement>(
    "textarea",
    modal,
  ).value;
  $("#close").onclick = () => modal.close();
  modal.showModal();
}
function editor(original?: Post) {
  const empty = () => ({
    title: "",
    excerpt: "",
    status: "Draft",
    blocks: [] as Block[],
  });
  let post: Post = original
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
    busy = false,
    schedule = "",
    undo: string[] = [],
    redo: string[] = [];
  const update = () => {
    dirty = true;
    clearTimeout(timer);
    $("#saving").textContent = "Unsaved changes";
    timer = window.setTimeout(() => save(), 1400);
  };
  function remember() {
    undo.push(JSON.stringify(post));
    if (undo.length > 75) undo.shift();
    redo = [];
  }
  async function save(action = "save") {
    if (busy) {
      say("Saving. Please wait.");
      return false;
    }
    if (!dirty && action === "save") return true;
    clearTimeout(timer);
    if (
      action === "publish" &&
      (!post.translations.en.title.trim() ||
        !post.slug ||
        post.slug.startsWith("draft-"))
    ) {
      say("Enter an English title and slug.");
      return false;
    }
    busy = true;
    dirty = false;
    say("");
    $("#saving").textContent = "Saving…";
    try {
      const result = await api("post", {
        post: {
          ...post,
          publish: schedule ? Date.parse(schedule + "+05:30") : null,
        },
        action,
      });
      Object.assign(post, result);
      $("#saving").textContent = dirty
        ? "Unsaved changes"
        : "Saved · " + status(post);
      if (action !== "save") say(status(post));
      return !dirty;
    } catch (e) {
      dirty = true;
      say((e as Error).message);
      $("#saving").textContent = "Save failed";
      return false;
    } finally {
      busy = false;
      if (dirty && $("#saving").textContent !== "Save failed") update();
    }
  }
  leave = () => save();
  function render() {
    const t = post.translations[lang] || empty(),
      b = t.blocks;
    const input = (id: string, label: string, v: string, area = false) =>
      `<label>${label}${area ? `<textarea id="${id}">${esc(v)}</textarea>` : `<input id="${id}" value="${esc(v)}">`}</label>`;
    $("#panel").innerHTML =
      `<h1>Guide editor</h1><div class="actions">${btn("undo", "Undo")}${btn("redo", "Redo")}${btn("desktop", "Desktop preview")}${btn("mobile", "Mobile preview")}<b id="saving">${dirty ? "Unsaved changes" : status(post)}</b></div>
 <div class="controls">${input("slug", "Slug", post.slug.startsWith("draft-") ? "" : post.slug)}<label>Category<select id="category">${options(categories, post.category)}</select></label>${input("level", "Level", post.level)}</div>
 <div class="actions">${Object.entries(languages)
   .map(([l, v]) =>
     btn(
       "l" + l,
       v + " · " + (post.translations[l]?.status || "Missing"),
       l !== lang,
     ),
   )
   .join(
     "",
   )}${lang === "en" ? "" : btn("duplicate", "Copy English to " + (lang === "hi" ? "Hindi" : "Hinglish")) + '<select id="state" aria-label="Translation status">' + options(["Draft", "Ready"], t.status) + "</select>"}</div>
 ${input("title", "Title", t.title)}${input("excerpt", "What you will build", t.excerpt, true)}
 ${b.map((v, k) => `<div class="block"><div class="actions"><strong>${k + 1} · ${esc(v.type)}</strong>${btn("up" + k, "↑")}${btn("down" + k, "↓")}${btn("remove" + k, "Remove")}</div>${v.type !== "divider" ? input("text" + k, v.type === "reel" ? "Reel URL" : v.type === "checklist" ? "One item per line" : v.type === "image" || v.type === "cover" ? "Caption" : "Text", v.text, true) : ""}${["step", "callout", "faq"].includes(v.type) ? input("detail" + k, "Details", v.detail || "", true) : ""}${["cover", "step", "image"].includes(v.type) ? `<label>Image<select id="image${k}"><option value="">No image</option>${v.image?.startsWith("/examples/") ? '<option selected value="' + esc(v.image) + '">Worked example</option>' : ""}${db.media.map((m) => `<option value="/media/${m.id}" ${v.image === "/media/" + m.id ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select></label>${input("alt" + k, "Alternative text", v.alt || "")}` : ""}</div>`).join("")}
 <div class="controls"><select aria-label="Block type" id="block">${options(["heading", "paragraph", "cover", "image", "step", "prompt", "callout", "checklist", "reel", "divider", "faq", "cta"])}</select>${btn("add", "Add block")}</div>
 <p id="warnings"></p><label>Schedule in IST (leave empty to publish now)<input type="datetime-local" id="when" value="${schedule}"></label><div class="actions">${btn("draft", "Save as draft")}${btn("publish", "Publish / schedule", false)}</div>
 <dialog id="preview">${btn("close", "Close")}<iframe title="Guide preview" sandbox="allow-same-origin"></iframe></dialog>`;
    function warnings() {
      $("#warnings").textContent = [
        !t.title && "Missing title",
        !post.slug && "Missing slug",
        !t.excerpt && "Add an introduction",
        !b.some((v) => v.type === "step") && "No steps",
        b.some((v) => v.type === "step" && !v.image) && "Step image missing",
        !b.some((v) => v.type === "reel") && "No reel link",
      ]
        .filter(Boolean)
        .join(" · ");
    }
    warnings();
    const bind = (id: string, callback: (v: string) => void) => {
      const el = $<HTMLInputElement>("#" + id);
      if (el)
        el.oninput = () => {
          remember();
          post.translations[lang] = t;
          callback(el.value);
          update();
          warnings();
        };
    };
    bind(
      "slug",
      (v) => (post.slug = v.toLowerCase().replace(/[^a-z0-9-]/g, "-")),
    );
    bind("category", (v) => (post.category = v));
    bind("level", (v) => (post.level = v));
    bind("state", (v) => (t.status = v));
    bind("title", (v) => (t.title = v));
    bind("excerpt", (v) => (t.excerpt = v));
    $("#when").oninput = () => (schedule = $<HTMLInputElement>("#when").value);
    langs.forEach(
      (l) =>
        ($("#l" + l).onclick = () => {
          lang = l;
          render();
        }),
    );
    if (lang !== "en")
      $("#duplicate").onclick = () => {
        if (t.title && !confirm("Replace this translation?")) return;
        remember();
        post.translations[lang] = {
          ...structuredClone(post.translations.en),
          status: "Draft",
        };
        update();
        render();
      };
    function change(fn: () => void) {
      remember();
      post.translations[lang] = t;
      fn();
      update();
      render();
    }
    b.forEach((v, k) => {
      for (const field of ["text", "detail", "alt", "image"] as const)
        bind(field + k, (value) => {
          v[field] = value;
          if (field === "image") {
            v.alt = db.media.find((m) => "/media/" + m.id === value)?.alt || "";
            $<HTMLInputElement>("#alt" + k).value = v.alt!;
          }
        });
      $("#up" + k).onclick = () => {
        if (k) change(() => b.splice(k - 1, 0, ...b.splice(k, 1)));
      };
      $("#down" + k).onclick = () => {
        if (k < b.length - 1)
          change(() => b.splice(k + 1, 0, ...b.splice(k, 1)));
      };
      $("#remove" + k).onclick = () => change(() => b.splice(k, 1));
    });
    $("#add").onclick = () => {
      const type = $<HTMLSelectElement>("#block").value;
      change(() =>
        b.push({
          type,
          text:
            type === "cta"
              ? "Want this built for you?"
              : type === "callout"
                ? "Good to know"
                : "",
        }),
      );
      $("#text" + (b.length - 1))?.focus();
    };
    for (const [id, src, dst] of [
      ["undo", undo, redo],
      ["redo", redo, undo],
    ] as const)
      $("#" + id).onclick = () => {
        if (!src.length) return;
        dst.push(JSON.stringify(post));
        post = {
          ...JSON.parse(src.pop()!),
          id: post.id,
          updated: post.updated,
          publish: post.publish,
        };
        update();
        render();
      };
    $("#publish").onclick = () => save("publish");
    $("#draft").onclick = () => save("draft");
    const modal = $<HTMLDialogElement>("#preview");
    $("#close").onclick = () => modal.close();
    for (const mode of ["mobile", "desktop"])
      $("#" + mode).onclick = async () => {
        const frame = $<HTMLIFrameElement>("iframe");
        frame.width = mode === "mobile" ? "390" : "1280";
        frame.srcdoc =
          '<html lang="' +
          lang +
          '"><link rel="stylesheet" href="/theme.css">' +
          (await api("preview", { post, lang })) +
          "</html>";
        modal.showModal();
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
async function toWebp(bitmap: ImageBitmap, maxWidth: number) {
  const width = Math.min(maxWidth, bitmap.width),
    height = Math.max(1, Math.round((width * bitmap.height) / bitmap.width));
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
  throw Error("Image exceeds 250 KB after WebP compression. Choose a smaller image.");
}
function media() {
  const used = (id: string) =>
    db.posts
      .filter((p) => JSON.stringify(p.translations).includes(id))
      .map((p) => p.translations.en.title);
  $("#view").innerHTML =
    `<form class="controls"><label>Image (saved as WebP &lt; 250 KB)<input type="file" accept="image/png,image/jpeg,image/webp" required></label><label>Alternative text<input name="alt" required></label><button class="btn">Upload image</button></form><div class="grid">${db.media.map((m) => `<article class="card pad"><img width="100%" src="/media/${m.id}-480.webp" alt="${esc(m.alt)}"><b>${esc(m.name)}</b><p>${esc(m.alt)}</p><p>Used in ${esc(used(m.id).join(", ") || "no posts")}</p>${btn("delete" + m.id, "Delete")}</article>`).join("")}</div>`;
  const f = $<HTMLFormElement>("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const file = $<HTMLInputElement>("[type=file]").files![0],
      form = new FormData(f);
    form.set("name", file.name);
    const bitmap = await createImageBitmap(file);
    try {
      for (const w of [480, 1200])
        form.set("-" + w + ".webp", await toWebp(bitmap, w));
    } finally {
      bitmap.close();
    }
    await api("media", form);
    if (active === "Media") await show(active);
  };
  db.media.forEach(
    (m) =>
      ($("#delete" + m.id).onclick = async () => {
        if (
          confirm(
            (used(m.id).length
              ? "This image is in use. Deleting it will break these guides: " +
                used(m.id).join(", ")
              : "Delete image") + "?",
          )
        ) {
          await api("remove", { id: m.id, force: true });
          await show(active);
        }
      }),
  );
}
function settings() {
  $("#view").innerHTML = `<form class="card pad">${Object.entries(db.settings)
    .filter(([k]) => !["name", "owner", "role"].includes(k))
    .map(
      ([k, v]) =>
        `<label>${esc(k === "analytics" ? "Analytics (consent asks readers first)" : k === "whatsapp" ? "WhatsApp with country code, digits only" : k)}${k === "analytics" ? '<select name="analytics">' + options(["off", "consent"], v) + "</select>" : '<input name="' + k + '" value="' + esc(v) + '">'}</label>`,
    )
    .join("")}<button class="btn">Save settings</button></form>`;
  const f = $<HTMLFormElement>("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    await api("settings", Object.fromEntries(new FormData(f)));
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
request("session")
  .then((v) => {
    if (v.signed) return show("Overview");
    login();
    say(v.warning || "");
  })
  .catch(() => {
    login();
    say("Dashboard unavailable. Check the D1 binding and migrations.");
  });
