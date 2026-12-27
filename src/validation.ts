import { type Post, type Block } from "./data";
import { downloadUrl, https, videoUrl } from "./media";

// Rich text is a flat list of text runs. Neither the editor nor the reader
// accepts HTML strings as markup. Old blocks without runs stay unchanged.
function validBlock(b: Block) {
  if (
    !b ||
    typeof b.type !== "string" ||
    typeof b.text !== "string" ||
    [b.alt, b.image, b.detail, b.url].some(
      (v) => v !== undefined && typeof v !== "string",
    ) ||
    (b.align !== undefined && b.align !== "justify")
  )
    return "Invalid guide content.";
  if (
    b.image &&
    (!b.alt?.trim() ||
      (!/^\/(examples|media)\/[a-z0-9-]+$/.test(b.image) &&
        !(b.type === "cover" && /^\/art2\/\d+\.jpg$/.test(b.image))))
  )
    return "Choose an image and enter its alternative text.";
  if (b.type === "download" && (!b.text.trim() || !downloadUrl(b.url)))
    return "Add a download label and a PDF or valid HTTPS link.";
  if (b.type === "video" && !videoUrl(b.url)) return "Choose an uploaded reel.";
  if (b.runs !== undefined) {
    if (
      !Array.isArray(b.runs) ||
      !b.runs.every(
        (r) =>
          r &&
          typeof r.text === "string" &&
          (r.href === undefined ||
            (typeof r.href === "string" && https(r.href))) &&
          [r.bold, r.italic].every(
            (v) => v === undefined || typeof v === "boolean",
          ),
      ) ||
      b.runs.map((r) => r.text).join("") !== b.text
    )
      return "Check formatting and use valid HTTPS links.";
  }
  return "";
}
export function validatePost(p: Post) {
  if (
    !p?.translations?.en ||
    (p.featured !== undefined && p.featured !== 0 && p.featured !== 1) ||
    typeof p.slug !== "string" ||
    typeof p.level !== "string" ||
    typeof p.category !== "string" ||
    (p.publish != null &&
      (!Number.isSafeInteger(p.publish) ||
        !Number.isFinite(new Date(p.publish).getTime())))
  )
    return "Check post details and publication date.";
  const t = p.translations.en;
  if (
    Object.keys(p.translations).length !== 1 ||
    !Array.isArray(t.blocks) ||
    [t.title, t.excerpt, t.status].some((v) => typeof v !== "string") ||
    [t.seo_title, t.meta_description, t.focus_keywords].some(
      (v) => v !== undefined && typeof v !== "string",
    )
  )
    return "Invalid post content.";
  if (
    (t.seo_title && t.seo_title.length > 500) ||
    (t.meta_description && t.meta_description.length > 1000) ||
    (t.focus_keywords && t.focus_keywords.length > 1000)
  )
    return "SEO metadata fields exceed the maximum length.";
  for (const b of t.blocks) {
    const error = validBlock(b);
    if (error) return error;
  }
  return "";
}
