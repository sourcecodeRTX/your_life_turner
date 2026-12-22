export const $ = <T extends HTMLElement = HTMLElement>(
  sel: string,
  root: ParentNode = document,
) => root.querySelector<T>(sel)!;
export const all = <T extends HTMLElement = HTMLElement>(
  sel: string,
  root: ParentNode = document,
) => Array.from(root.querySelectorAll<T>(sel));
const header = $("#top");
if (header) {
  let previous = window.scrollY;
  const reveal = () => header.classList.remove("nav-hidden");
  header.addEventListener("focusin", reveal);
  window.addEventListener(
    "scroll",
    () => {
      const y = Math.max(0, window.scrollY);
      if (
        y <= 16 ||
        y < previous ||
        $("#nav.open") ||
        header.contains(document.activeElement)
      )
        reveal();
      else if (y > previous && y > header.offsetHeight)
        header.classList.add("nav-hidden");
      previous = y;
    },
    { passive: true },
  );
}
const menu = $(".toggle");
if (menu)
  menu.onclick = () =>
    menu.setAttribute(
      "aria-expanded",
      String($("#nav").classList.toggle("open")),
    );
if ($("#nav"))
  $("#nav").onclick = () => {
    menu.setAttribute("aria-expanded", "false");
    $("#nav").classList.remove("open");
  };
document.addEventListener("click", async (e) => {
  const b = (e.target as Element).closest<HTMLElement>("[data-copy]");
  if (!b) return;
  const label = $("span", b) || b,
    old = label.innerText;
  try {
    await navigator.clipboard.writeText(b.dataset.copy!);
    label.innerText = "Copied";
    setTimeout(() => (label.innerText = old), 1600);
  } catch {
    prompt("Copy this text", b.dataset.copy);
  }
});
export const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function track() {
  const reader = (localStorage.reader ??= crypto.randomUUID()),
    visit = crypto.randomUUID(),
    path = location.pathname;
  const event = (event: string, value = 0) =>
    fetch("/api/event", {
      method: "POST",
      body: JSON.stringify({ reader, visit, path, event, value }),
      headers: { "Content-Type": "application/json" },
      keepalive: true,
    }).catch(() => {});
  event("view");
  const article = $(".prose");
  let depth = 0,
    start = Date.now(),
    seconds = 0;
  function scroll() {
    if (!article) return;
    const percent =
      ((innerHeight - article.getBoundingClientRect().top) /
        article.offsetHeight) *
      100;
    while (depth < 100 && percent >= depth + 25) event("depth", (depth += 25));
  }
  function record() {
    if (start) {
      seconds += (Date.now() - start) / 1000;
      event("time", Math.floor(seconds));
      start = 0;
    }
  }
  window.addEventListener("pagehide", record);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) record();
    else start = Date.now();
  });
  window.addEventListener("scroll", scroll, { passive: true });
  scroll();
  document.addEventListener("click", (e) => {
    if ((e.target as Element).closest('a[href^="https://wa.me/"]')) event("wa");
  });
}
if (document.body.dataset.analytics === "consent") {
  if (localStorage.analytics === "yes") track();
  else if (!localStorage.analytics) {
    const ask = document.createElement("aside");
    ask.className = "consent card pad";
    ask.innerHTML =
      'Allow anonymous reading and click analytics? <button class="btn">Allow</button> <button class="btn light">Decline</button>';
    all("button", ask).forEach(
      (b, k) =>
        (b.onclick = () => {
          localStorage.analytics = k ? "no" : "yes";
          ask.remove();
          if (!k) track();
        }),
    );
    document.body.append(ask);
  }
}

const filters = all("[data-filter]"),
  cards = all("#cards .guideCard"),
  search = $<HTMLInputElement>("#search");
function filterCards() {
  const topic = filters.find((b) => b.getAttribute("aria-pressed") === "true")
    ?.dataset.filter;
  const query = search?.value.trim().toLowerCase() || "";
  for (const card of cards) {
    card.hidden =
      (topic !== "All" && !JSON.parse(card.dataset.tags!).includes(topic)) ||
      !card.textContent!.toLowerCase().includes(query);
  }
  $("#end").textContent = cards.some((c) => !c.hidden)
    ? ""
    : "No guides match this search.";
}
if (search) search.oninput = filterCards;
for (const button of filters)
  button.onclick = () => {
    for (const item of filters)
      item.setAttribute("aria-pressed", String(button === item));
    filterCards();
  };

const videos = all<HTMLVideoElement>("video.loop");
if (videos.length) {
  const visible = new Set<HTMLVideoElement>();
  function sync() {
    for (const v of videos) {
      if (reduced.matches || document.hidden || !visible.has(v)) {
        v.pause();
        if (reduced.matches && v.hasAttribute("src")) {
          v.removeAttribute("src");
          v.load();
        }
      } else {
        if (!v.hasAttribute("src")) v.src = v.dataset.src!;
        v.muted = true;
        void v.play().catch(() => {});
      }
    }
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const video = entry.target as HTMLVideoElement;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.1)
          visible.add(video);
        else visible.delete(video);
      }
      sync();
    },
    { threshold: [0, 0.1] },
  );
  videos.forEach((v) => {
    v.onplay = () => {
      if (reduced.matches || document.hidden || !visible.has(v)) v.pause();
    };
    observer.observe(v);
  });
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
}

function press(e: Event) {
  if (reduced.matches) return;
  const el = (e.target as Element).closest<HTMLElement>(
    "a,button,summary,select,[role=slider],input[type=checkbox]",
  );
  el?.animate(
    [{ scale: "1" }, { scale: ".95", offset: 0.35 }, { scale: "1" }],
    { duration: 150, easing: "ease-out" },
  );
}
document.addEventListener("pointerdown", press);
document.addEventListener("click", (e) => {
  if (e.detail === 0) press(e);
});
reduced.addEventListener("change", () => {
  if (reduced.matches)
    for (const animation of document.getAnimations()) animation.cancel();
});

if ($("#hero")) {
  let arrival: IntersectionObserver | undefined;
  function jump(hash: string) {
    const id = hash === "#library" ? "guides" : hash.slice(1);
    const section = document.getElementById(id);
    if (!section?.matches("main>section")) return;
    if (hash === "#library") history.replaceState(null, "", "#guides");
    arrival?.disconnect();
    if (!reduced.matches) {
      const title = $("h2,h1", section);
      arrival = new IntersectionObserver(([entry], watcher) => {
        if (!entry.isIntersecting) return;
        watcher.disconnect();
        if (!reduced.matches)
          title.animate(
            [
              { backgroundColor: "#ffdb2977", translate: "0 7px" },
              { backgroundColor: "transparent", translate: "none" },
            ],
            { duration: 340, easing: "ease-out" },
          );
      });
      arrival.observe(title);
    }
    section.scrollIntoView({
      behavior: reduced.matches ? "instant" : "smooth",
    });
  }
  document.addEventListener("click", (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (
      !link ||
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      link.origin !== location.origin ||
      link.pathname !== "/" ||
      !document.getElementById(link.hash.slice(1))?.matches("main>section")
    )
      return;
    e.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    jump(link.hash);
  });
  window.addEventListener("hashchange", () => jump(location.hash));
  if (location.hash) jump(location.hash);
}
