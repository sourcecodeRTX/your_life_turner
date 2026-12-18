import { $, all, reduced } from "./base";
const lang = $<HTMLSelectElement>("#language");
if (lang) {
  const url = new URL(location.href);
  lang.onchange = () => {
    localStorage.setItem("language", lang.value);
    url.searchParams.set("lang", lang.value);
    location.assign(url.href);
  };
  const last = localStorage.getItem("language");
  if (
    !url.searchParams.has("lang") &&
    last &&
    last !== lang.value &&
    ["en", "hi", "en-IN"].includes(last)
  ) {
    url.searchParams.set("lang", last);
    location.replace(url.href);
  } else localStorage.setItem("language", lang.value);
}
const input = $<HTMLInputElement>("#search");
if (input) {
  const pills = all("#categories button"),
    rows = all(".journalRow");
  let cat = "All";
  function search() {
    let count = 0;
    for (const r of rows) {
      r.hidden =
        !(
          cat === "All" ||
          cat === r.dataset.category ||
          cat === r.dataset.level
        ) ||
        !r
          .textContent!.toLowerCase()
          .includes(input.value.trim().toLowerCase());
      if (!r.hidden) count++;
    }
    $("#end").textContent = count
      ? "End of guides"
      : "No guides match this search.";
  }
  input.oninput = search;
  pills.forEach(
    (p) =>
      (p.onclick = () => {
        cat = p.innerText;
        pills.forEach((b) => b.setAttribute("aria-pressed", String(b === p)));
        search();
      }),
  );
}
const prose = $(".prose");
if (prose) {
  const progress = () =>
    ($("#progress").style.width =
      Math.max(
        0,
        Math.min(
          100,
          (100 * (innerHeight - prose.getBoundingClientRect().top)) /
            prose.offsetHeight,
        ),
      ) + "%");
  document.addEventListener("scroll", progress, { passive: true });
  progress();
  if (innerWidth < 850) $<HTMLDetailsElement>(".toc").open = false;
  let size = Number(localStorage.getItem("size")) || 0;
  function update(n: number) {
    size = Math.max(-1, Math.min(6, size + n));
    localStorage.setItem("size", String(size));
    prose.style.setProperty("--size", size + "px");
    progress();
  }
  $("#smaller").onclick = () => update(-1);
  $("#bigger").onclick = () => update(1);
  update(0);
  const observer = new IntersectionObserver((entries) =>
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add("shown");
        observer.unobserve(e.target);
      }
    }),
  );
  all<HTMLImageElement>("figure img").forEach((img) => {
    observer.observe(img.closest("figure")!);
    if (!img.complete && !reduced.matches) {
      img.classList.add("blur");
      img.onload = () => img.classList.remove("blur");
    }
  });
}
