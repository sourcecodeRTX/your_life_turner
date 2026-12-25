// Vite runs before Wrangler, so these paths are bundled with this Worker version.
import manifest from "../dist/.vite/manifest.json";

export const theme = "/" + manifest["src/theme.css"].file;
export function scriptUrl(name: "base" | "home" | "blog" | "admin") {
  return "/" + manifest[`src/${name}.ts` as const].file;
}

const fonts = manifest["src/theme.css"].assets;
export const preloadFonts = fonts.filter((file) =>
  /^assets\/(bricolage-grotesque|dm-sans)-latin-wght-normal-/.test(file),
);
