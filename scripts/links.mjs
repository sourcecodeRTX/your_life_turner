import assert from "node:assert/strict";

// Check the rendered pages and both responsive image variants, including
// links below the fold that viewport screenshots may never request.
export async function checkLinks(page) {
  const origin = "http://localhost:3000";
  const paths = new Set([
    "/",
    "/about",
    "/contact",
    "/privacy-policy",
    "/terms-and-conditions",
    "/blog",
    "/blog/feed.xml",
    "/sitemap.xml",
    "/sitemap-index.xml",
    "/sitemap-0.xml",
  ]);
  assert.equal((await page.request.get("/resources")).status(), 404);
  for (const path of ["", "/table", "/feed.xml", "/table/setup.txt"]) {
    const res = await page.request.get("/journal" + path, { maxRedirects: 0 });
    assert.equal(res.status(), 301);
    assert.equal(
      new URL(res.headers().location, origin).href,
      origin + "/blog" + path,
    );
  }
  for (const path of ["/blog/feed.xml", "/sitemap.xml", "/sitemap-0.xml"]) {
    const text = await (await page.request.get(path)).text();
    assert.match(text, /\/blog\/table/);
    assert.doesNotMatch(text, /\/(resources|journal)/);
  }
  const sitemapIndex = await (
    await page.request.get("/sitemap-index.xml")
  ).text();
  assert.match(sitemapIndex, /<sitemapindex/);
  assert.match(sitemapIndex, /\/sitemap-0\.xml/);
  const anchors = [];
  const ids = new Map();
  let checked = 0;
  for (const path of paths) {
    const res = await page.request.get(path);
    assert.equal(res.status(), 200, path);
    if (path.endsWith(".pdf")) {
      assert.match(res.headers()["content-type"], /application\/pdf/);
      assert.doesNotMatch(
        res.headers()["content-disposition"] || "",
        /attachment/,
      );
    }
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
  assert.equal(
    [...paths].filter((p) => p.startsWith("/guides/") && p.endsWith(".pdf"))
      .length,
    6,
  );
  const covers = [...paths].filter(
    (p) => p.startsWith("/art2/") && p.endsWith(".jpg"),
  );
  assert.equal(covers.length, 4);
  for (const cover of covers) {
    assert(paths.has(cover.replace(".jpg", ".webp")));
    assert(paths.has(cover.replace(".jpg", "-480.webp")));
  }
  assert(
    ![...paths].some((p) => p.includes("?lang=") || p.startsWith("/examples/")),
  );
  for (const [path, id] of anchors)
    assert(ids.get(path)?.includes(id), path + "#" + id);
  console.log(
    checked,
    "local pages and assets OK,",
    anchors.length,
    "anchor references OK",
  );
}
