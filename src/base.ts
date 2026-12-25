export const $ = <T extends HTMLElement = HTMLElement>(
  sel: string,
  root: ParentNode = document,
) => root.querySelector<T>(sel)!;
export const all = <T extends HTMLElement = HTMLElement>(
  sel: string,
  root: ParentNode = document,
) => Array.from(root.querySelectorAll<T>(sel));
const header = $("#siteHeader");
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
const menu = $(".toggle"),
  nav = $("#nav");
if (menu && nav) {
  const setOpen = (open: boolean) => {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
  };
  menu.onclick = () => setOpen(!nav.classList.contains("open"));
  document.addEventListener("click", (event) => {
    const target = event.target as Element;
    if (
      !menu.contains(target) &&
      (!nav.contains(target) || target.closest("a"))
    )
      setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("open")) {
      setOpen(false);
      menu.focus({ preventScroll: true });
    }
  });
  matchMedia("(max-width: 1020px)").addEventListener("change", () =>
    setOpen(false),
  );
}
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
const progress = $("#progress");
const article = $(".prose");
let recordDepth: ((percent: number) => void) | undefined;
function updateProgress() {
  const doc = document.documentElement;
  const rect = article?.getBoundingClientRect();
  const fraction = rect
    ? (innerHeight - rect.top) / Math.max(1, rect.height)
    : scrollY / Math.max(1, doc.scrollHeight - doc.clientHeight);
  const value = Math.min(1, Math.max(0, fraction));
  progress.style.transform = `scaleX(${value})`;
  if (article) recordDepth?.(value * 100);
}
if (progress) {
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  // Also account for lazy media, filtering, and expanding FAQ answers.
  const resize = new ResizeObserver(updateProgress);
  resize.observe(document.body);
  if (article) resize.observe(article);
  updateProgress();
}
function pulse() {
  if (!progress || reduced.matches) return;
  progress.animate(
    [
      { transform: "scaleX(0.08)" },
      { transform: "scaleX(0.8)", opacity: 1, offset: 0.7 },
      { transform: "scaleX(1)", opacity: 0 },
    ],
    { duration: 380, easing: "ease-out" },
  );
}
// Fast local navigations can finish before the outgoing page paints.
if (document.referrer.startsWith(location.origin + "/")) pulse();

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
  let depth = 0,
    start = Date.now(),
    seconds = 0;
  if (article) {
    recordDepth = (percent) => {
      while (depth < 100 && percent >= depth + 25)
        event("depth", (depth += 25));
    };
    updateProgress();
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
  document.addEventListener("click", (e) => {
    if ((e.target as Element).closest('a[href^="https://wa.me/"]')) event("wa");
  });
}
function loadGA() {
  const gaId = document.body.dataset.gaId;
  if (!gaId || !/^G-[A-Z0-9]+$/.test(gaId)) return;
  if (document.querySelector('script[src*="googletagmanager.com/"]')) return;
  const w = window as any;
  w.dataLayer = w.dataLayer || [];
  function gtag(..._args: unknown[]) {
    w.dataLayer.push(arguments);
  }
  w.gtag = gtag;
  gtag("js", new Date());
  gtag("config", gaId, { anonymize_ip: true });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
  document.head.append(s);
}
function requestAnalytics() {
  if (localStorage.analytics === "yes") {
    track();
    loadGA();
  } else if (!localStorage.analytics) {
    const ask = document.createElement("aside");
    ask.className = "consent card pad";
    ask.innerHTML =
      'Allow anonymous reading and click analytics? <button class="btn">Allow</button> <button class="btn light">Decline</button>';
    all("button", ask).forEach(
      (b, k) =>
        (b.onclick = () => {
          localStorage.analytics = k ? "no" : "yes";
          ask.remove();
          if (!k) {
            track();
            loadGA();
          }
        }),
    );
    document.body.append(ask);
  }
}

if (document.body.dataset.analytics === "consent") {
  try {
    requestAnalytics();
  } catch {
    // Blocked storage must not prevent navigation or other controls loading.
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

if (header) {
  const home = $("#hero");
  const targets = "main > section, .services article[id]";
  let destination: Element | undefined;
  const arrival = new IntersectionObserver(
    (entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const title = entry.target;
        observer.unobserve(title);
        const targeted = title === destination;
        if (targeted) destination = undefined;
        if (reduced.matches || destination) continue;
        title.animate(
          [
            {
              backgroundColor: targeted ? "#ffda2266" : "transparent",
              translate: "0 7px",
            },
            { backgroundColor: "transparent", translate: "0 0" },
          ],
          { duration: 420, easing: "ease-out" },
        );
      }
    },
    { rootMargin: "-86px 0px -40px" },
  );
  if (home && !reduced.matches)
    for (const title of all(":is(#workflows, #services, #about, #faq) h2"))
      arrival.observe(title);

  function jump(hash: string) {
    if (destination) arrival.unobserve(destination);
    destination = undefined;
    const behavior = reduced.matches ? "instant" : "smooth";
    if (hash === "#library" && home) {
      hash = "#guides";
      history.replaceState(null, "", hash);
    }
    const section = document.getElementById(hash.slice(1));
    if (home && section?.matches("main>section") && !reduced.matches) {
      destination = $("h1,h2", section);
      if (destination) arrival.observe(destination);
    }
    if (hash === "#top" || (home && hash === "#hero")) {
      header.classList.remove("nav-hidden");
      window.scrollTo({ top: 0, behavior });
    } else if (home && section?.matches(targets)) {
      if (section.matches(".services article"))
        section.focus({ preventScroll: true });
      section.scrollIntoView({ behavior });
    }
  }
  document.addEventListener("click", (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (
      !link ||
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      link.hasAttribute("download") ||
      (link.target && link.target !== "_self") ||
      link.origin !== location.origin
    )
      return;
    if (
      link.pathname !== location.pathname ||
      (link.search !== location.search && !link.hash)
    ) {
      pulse();
      return;
    }
    if (
      link.hash !== "#top" &&
      !(home && document.getElementById(link.hash.slice(1))?.matches(targets))
    )
      return;
    e.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    jump(link.hash);
  });
  window.addEventListener("hashchange", () => jump(location.hash));
  if (location.hash) {
    // Resolve the initial fragment once the preloaded fonts have settled.
    const initial = location.hash;
    document.fonts.ready.then(() => {
      if (location.hash === initial) jump(initial);
    });
  }
}
import "./enquiry";
