import { MAX_MEDIA_BYTES } from "./data";

export const VIDEO_LIMIT = 2_500_000;
export const PDF_LIMIT = 5_000_000;
export const variants = ["-480.webp", "-1200.webp"];
const formats = {
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
  pdf: "application/pdf",
};
export const videoKey = /^[a-f0-9-]+\.(mp4|webm)$/;
export const pdfKey = /^[a-f0-9-]+\.pdf$/;
export function mime(key: string) {
  if (!/^[a-f0-9-]+(?:-(?:480|1200)\.webp|\.(?:mp4|webm|pdf))$/.test(key))
    return "";
  return formats[key.split(".")[1] as keyof typeof formats];
}
export const posterKey = (id: string) =>
  id.replace(/\.(mp4|webm)$/, "-480.webp");
export function keys(id: string) {
  if (pdfKey.test(id)) return [id];
  if (videoKey.test(id)) return [id, posterKey(id)];
  return variants.map((s) => id + s);
}

export function https(value: string) {
  if (!/^https:\/\/[^/\s]/i.test(value) || /[\s\\]/.test(value)) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}
export const coverUrl = (path: string) =>
  /^\/art2\/\d+\.jpg$/.test(path) ? path : path + "-480.webp";
export function downloadUrl(value = "") {
  if (/^\/guides\/[a-z0-9-]+\.pdf$/.test(value)) return value;
  return value.startsWith("/media/") && pdfKey.test(value.slice(7))
    ? value
    : https(value);
}
export function videoUrl(value = "") {
  return value.startsWith("/media/") && videoKey.test(value.slice(7))
    ? value
    : "";
}

// Check top-level ISO BMFF boxes, not a "moov" string inside frame data.
function fastStart(bytes: Uint8Array, ascii: string) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  if (ascii.slice(4, 8) !== "ftyp") return false;
  let avc = false;
  for (let i = 0; i + 8 <= bytes.length;) {
    const size = view.getUint32(i),
      type = ascii.slice(i + 4, i + 8);
    if (size < 8 || i + size > bytes.length) return false;
    if (type === "mdat") return avc && size > 8;
    if (type === "moov") avc = /avc[13]/.test(ascii.slice(i + 8, i + size));
    i += size;
  }
  return false;
}

export async function validateFile(file: File, key: string) {
  const type = mime(key);
  if (!type || file.type !== type || !file.size)
    return "Choose a non-empty WebP, PDF, MP4 or WebM file.";
  if (type === "image/webp" && file.size > MAX_MEDIA_BYTES)
    return "Each WebP must be at most 250 KB.";
  if (type === "application/pdf" && file.size > PDF_LIMIT)
    return "PDFs must be at most 5 MB.";
  if (type.startsWith("video/") && file.size > VIDEO_LIMIT)
    return "Reels must be at most 2.5 MB.";
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ascii = new TextDecoder("latin1").decode(bytes);
  if (type === "video/mp4" && !fastStart(bytes, ascii))
    return "Export an H.264 MP4 with faststart enabled.";
  if (
    type === "video/webm" &&
    !(
      ascii.startsWith("\x1a\x45\xdf\xa3") &&
      ascii.slice(0, 128).includes("webm")
    )
  )
    return "Invalid WebM file.";
  if (
    type === "application/pdf" &&
    !(ascii.startsWith("%PDF-") && ascii.trimEnd().endsWith("%%EOF"))
  )
    return "Invalid PDF file.";
  if (
    type === "image/webp" &&
    !(ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP")
  )
    return "Invalid WebP image.";
  return "";
}

export async function serveMedia(
  url: string,
  key: string,
  range?: string,
  download = false,
) {
  const type = mime(key);
  if (!type) return new Response(null, { status: 404 });
  if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range))
    return new Response(null, { status: 416 });
  const file = await fetch(url, {
    headers: range ? { Range: range } : {},
    redirect: "manual",
  });
  if (![200, 206, 416].includes(file.status))
    return new Response(null, { status: file.status === 404 ? 404 : 502 });
  const headers = new Headers({
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": file.ok ? "public,max-age=86400,immutable" : "no-store",
  });
  for (const name of [
    "Content-Length",
    "Content-Range",
    "ETag",
    "Last-Modified",
  ]) {
    const value = file.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (pdfKey.test(key))
    headers.set(
      "Content-Disposition",
      `${download ? "attachment" : "inline"}; filename="guide.pdf"`,
    );
  return new Response(file.body, { status: file.status, headers });
}
