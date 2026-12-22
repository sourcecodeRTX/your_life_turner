import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";

// Exercise the Worker handlers with an in-memory Blob transport. No provider
// credentials, persistent storage or public network requests are needed.
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
const original = globalThis.fetch;
try {
  const { api } = await vite.ssrLoadModule("/src/api.ts");
  const { serveMedia, keys } = await vite.ssrLoadModule("/src/media.ts");
  const blobs = new Map(),
    rows = new Set();
  let settings = null;
  const env = {
    MCP_API_TOKEN: crypto.randomUUID(),
    SESSION_SECRET: crypto.randomUUID(),
    BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_fixture_" + crypto.randomUUID(),
    DB: {
      batch(stmts) {
        return Promise.all(stmts.map((s) => s.run()));
      },
      prepare(sql) {
        if (sql.startsWith("SELECT config")) return { first: () => settings };
        return {
          bind(id) {
            return {
              run: () => {
                if (sql.startsWith("INSERT OR REPLACE INTO settings"))
                  settings = id;
                if (sql.startsWith("INSERT INTO media")) rows.add(id);
                if (sql.startsWith("DELETE FROM media")) rows.delete(id);
                return { meta: { changes: 1 } };
              },
              first: () =>
                sql.startsWith("SELECT id FROM media") && rows.has(id),
            };
          },
        };
      },
    },
  };
  let rejectPoster = false;
  globalThis.fetch = async (url, opts) => {
    const key = new URL(url).pathname.split("/").pop();
    if (opts.method === "PUT") {
      if (rejectPoster && key.endsWith(".webp"))
        return new Response(null, { status: 503 });
      blobs.set(key, opts.body);
      return Response.json({ url });
    }
    if (opts.method === "POST") {
      for (const path of JSON.parse(opts.body).urls)
        blobs.delete(path.split("/").pop());
      return Response.json({});
    }
    assert.equal(opts.redirect, "manual");
    if (key === "redirect")
      return Response.redirect("https://example.invalid/elsewhere", 302);
    const data = blobs.get(key);
    if (opts.headers.Range === "bytes=0-3")
      return new Response(data.slice(0, 4), {
        status: 206,
        headers: {
          "Content-Range": "bytes 0-3/" + data.byteLength,
          "Content-Length": "4",
        },
      });
    if (opts.headers.Range)
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": "bytes */" + data.byteLength },
      });
    return new Response(data);
  };
  const redirect = await serveMedia(
    "https://example.invalid/redirect",
    "abc-480.webp",
  );
  assert.equal(redirect.status, 502);
  assert.equal(redirect.headers.get("location"), null);
  function request(body) {
    const form = body instanceof FormData;
    return api.request(
      "/admin/" + (form ? "media" : "remove"),
      {
        method: "POST",
        headers: {
          cookie: "owner=fixture",
          ...(form ? {} : { "content-type": "application/json" }),
        },
        body: form ? body : JSON.stringify(body),
      },
      env,
    );
  }
  const poster = new File(
    [readFileSync("public/reels/featured.webp")],
    "table.webp",
    { type: "image/webp" },
  );
  const mp4 = new File(
    [readFileSync("public/reels/featured.mp4")],
    "table.mp4",
    {
      type: "video/mp4",
    },
  );
  function upload(file) {
    const form = new FormData();
    form.set("alt", "Table booking");
    if (file) form.set("file", file);
    if (file?.type !== "application/pdf") form.set("-480.webp", poster);
    if (!file) form.set("-1200.webp", poster);
    return request(form);
  }
  for (const file of [
    undefined,
    mp4,
    new File(["%PDF-1.7\n%%EOF"], "guide.pdf", { type: "application/pdf" }),
  ]) {
    const response = await upload(file);
    assert.equal(response.status, 200, await response.clone().text());
    const { id } = await response.json();
    assert.deepEqual([...blobs.keys()], keys(id));
    const read = (range) =>
      serveMedia("https://example.invalid/" + id, id, range);
    for (const key of keys(id)) {
      const res = await serveMedia("https://example.invalid/" + key, key);
      const source = key.endsWith(".webp") ? poster : file;
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("content-type"), source.type);
      assert.deepEqual(await res.arrayBuffer(), await source.arrayBuffer());
    }
    if (file === mp4) {
      const partial = await read("bytes=0-3");
      assert.equal(partial.status, 206);
      assert.equal(partial.headers.get("accept-ranges"), "bytes");
      assert.equal(partial.headers.get("content-type"), "video/mp4");
      assert.equal(
        partial.headers.get("content-range"),
        "bytes 0-3/" + file.size,
      );
      assert.equal((await partial.arrayBuffer()).byteLength, 4);
      assert.equal((await read("bytes=999999-")).status, 416);
    } else if (file) {
      assert.match((await read()).headers.get("content-disposition"), /inline/);
      assert.match(
        (
          await serveMedia("https://example.invalid/" + id, id, undefined, true)
        ).headers.get("content-disposition"),
        /attachment/,
      );
    }
    assert.equal((await request({ id })).status, 200);
    assert.equal(blobs.size + rows.size, 0);
  }
  for (const bytes of ["invalid", new Uint8Array(2500001)]) {
    assert.equal(
      (await upload(new File([bytes], "bad.mp4", { type: "video/mp4" })))
        .status,
      400,
    );
  }
  // Exercise MCP through the same validated media path and render About from saved settings.
  const { mcp } = await vite.ssrLoadModule("/src/mcp.ts");
  const { landing } = await vite.ssrLoadModule("/src/landing.ts");
  async function call(name, args) {
    const res = await mcp.request(
      "/mcp",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.MCP_API_TOKEN,
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          method: "tools/call",
          id: 1,
          params: { name, arguments: args },
        }),
      },
      env,
    );
    const { result } = await res.json();
    assert(!result.isError, result.content[0].text);
    return JSON.parse(result.content[0].text);
  }
  const reel = await call("upload_media", {
    filename: "reel.mp4",
    mime_type: mp4.type,
    base64: Buffer.from(await mp4.arrayBuffer()).toString("base64"),
    poster: Buffer.from(await poster.arrayBuffer()).toString("base64"),
  });
  assert.deepEqual([...blobs.keys()], keys(reel.id));
  await call("update_site_settings", {
    featuredReel: reel.id,
    featuredReelCaption: "Demo <film>",
  });
  const config = await call("get_site_settings", {});
  assert.equal(config.featuredReelPoster, "/media/" + keys(reel.id)[1]);
  const page = String(landing(config, "https://example.invalid", "", "", []));
  assert.equal((page.match(/<video/g) || []).length, 1);
  assert(
    page.includes('data-src="/media/' + reel.id + '"') &&
      page.includes("Demo &lt;film&gt;"),
  );
  assert.equal((await request({ id: reel.id })).status, 409);
  await call("update_site_settings", { featuredReel: "" });
  assert.equal((await request({ id: reel.id })).status, 200);
  rejectPoster = true;
  assert.equal((await upload(mp4)).status, 502);
  assert.equal(blobs.size + rows.size, 0);
  console.log(
    "media validation, upload, poster rollback, ranges 206/416, PDF disposition, removal (simulated Blob)",
  );
} finally {
  globalThis.fetch = original;
  await vite.close();
}
