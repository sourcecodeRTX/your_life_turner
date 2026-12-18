export const $ = <T extends HTMLElement = HTMLElement>(
  sel: string,
  root: ParentNode = document,
) => root.querySelector<T>(sel)!;
export const all = <T extends HTMLElement = HTMLElement>(
  sel: string,
  root: ParentNode = document,
) => Array.from(root.querySelectorAll<T>(sel));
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
