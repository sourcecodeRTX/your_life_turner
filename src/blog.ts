import { $, all, reduced } from "./base";
const prose = $(".prose");
if (prose) {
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
