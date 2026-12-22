import { $, all, reduced } from "./base";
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
