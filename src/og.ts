import { Resvg, initWasm } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm";
import font from "./font.bin";
import { html } from "hono/html";
let ready: Promise<void>;
export async function og(title: string, category: string) {
  await (ready ??= initWasm(wasm));
  const lines: string[] = [];
  for (const w of title.slice(0, 115).split(/\s+/)) {
    if (!lines.length || lines.at(-1)!.length + w.length > 23) lines.push(w);
    else lines[lines.length - 1] += " " + w;
  }
  const svg = html`<svg
    width="1200"
    height="630"
    xmlns="http://www.w3.org/2000/svg"
  >
    <rect width="1200" height="630" fill="#ffd21f" />
    <rect x="55" y="45" width="150" height="78" rx="16" fill="#111" />
    <g font-family="Archivo SemiBold" fill="#111">
      <text x="80" y="99" font-size="48" fill="#fffcf2">YLT</text>
      <text x="235" y="100" font-size="44">${category}</text>
      ${lines.slice(0, 5).map((l, k) => html`<text x="54" y="${228 + 84 * k}" font-size="${Math.min(82, 1590 / l.length)}">${l}</text>`)}
    </g>
  </svg>`;
  const r = new Resvg(svg.toString(), {
    font: {
      fontBuffers: [new Uint8Array(font)],
      defaultFontFamily: "Archivo SemiBold",
    },
  });
  const img = r.render(),
    png = img.asPng();
  img.free();
  r.free();
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400, s-maxage=604800",
    },
  });
}
