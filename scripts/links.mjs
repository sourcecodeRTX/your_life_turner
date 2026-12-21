import assert from "node:assert/strict";

// Check the rendered pages and both responsive image variants, including
// links below the fold that viewport screenshots may never request.
export async function checkLinks(page) {
  const origin = "http://localhost:3000";
  const paths = new Set(["/", "/journal", "/resources"]);
  const anchors = [];
  const ids = new Map();
  let checked = 0;
  for (const path of paths) {
    const res = await page.request.get(path);
    assert.equal(res.status(), 200, path);
    checked++;
    if (!res.headers()["content-type"]?.includes("text/html")) continue;
    const { urls, targets } = await page.evaluate(
      (html) => {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const urls = [
          ...doc.querySelectorAll(
            "a[href],img[src],script[src],video[poster],video[data-src],link[href],source[srcset],img[srcset]",
          ),
        ]
          .flatMap((el) => [
            ...["href", "src", "poster", "data-src"].map((attr) =>
              el.getAttribute(attr),
            ),
            ...(el.getAttribute("srcset") || "")
              .split(",")
              .map((part) => part.trim().split(/\s/)[0]),
          ])
          .filter(Boolean);
        return {
          urls,
          targets: [...doc.querySelectorAll("[id]")].map((el) => el.id),
        };
      },
      await res.text(),
    );
    ids.set(path, targets);
    for (const url of urls) {
      const target = new URL(url, origin + path);
      if (target.origin !== origin) continue;
      const key = target.pathname + target.search;
      paths.add(key);
      if (target.hash) anchors.push([key, target.hash.slice(1)]);
    }
  }
  for (const [path, id] of anchors)
    assert(ids.get(path)?.includes(id), path + "#" + id);
  console.log(
    checked,
    "local pages and assets OK,",
    anchors.length,
    "anchor references OK",
  );
}
