import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

export function code(secret) {
  const bits = Array.from(secret, (c) =>
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0"),
  ).join("");
  const bytes = Buffer.from(bits.match(/.{8}/g).map((v) => parseInt(v, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const mac = createHmac("sha1", bytes).update(counter).digest();
  return String(
    (mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000,
  ).padStart(6, "0");
}
export async function adminCheck(p) {
  const response = await p.goto("/admin");
  assert.match(response.headers()["x-robots-tag"], /noindex/);
  assert.equal((await p.request.get("/api/admin/state")).status(), 401);
  await p.waitForSelector("form.login");
  const { OWNER_EMAIL, OWNER_PASSWORD, OWNER_TOTP } = process.env;
  if (!OWNER_TOTP || !OWNER_EMAIL || !OWNER_PASSWORD) {
    console.log(
      "owner sign-in screen (set local test owner variables for authenticated checks)",
    );
    return;
  }
  await p.fill("[name=email]", OWNER_EMAIL);
  await p.fill("[name=password]", OWNER_PASSWORD);
  await p.fill("[name=code]", code(OWNER_TOTP));
  await p.click("form.login button");
  await p.waitForSelector("#rows");
  const cookie = (await p.context().cookies()).find((c) => c.name === "owner");
  assert(
    cookie.httpOnly &&
      cookie.sameSite === "Strict" &&
      cookie.path === "/api/admin",
  );
  await p.reload();
  await p.waitForSelector("#rows");
  await p.click("#e1");
  assert.equal(await p.locator(".embed img").count(), 3);
  await p.selectOption("#locale", "hi");
  assert.match(await p.inputValue("#title"), /बुकिंग/);
  await p.selectOption("#locale", "en");
  await p.click("#previewPost");
  await p.frameLocator("iframe").locator(".prompt").waitFor();
  await p.click("#close");
  const nav = (name) => p.getByRole("button", { name, exact: true }).click();
  await nav("New post");
  await p.locator("#title[placeholder]").waitFor();
  await p.waitForFunction(() => document.querySelector("#title")?.value === "");
  const title = "Test guide " + Date.now(),
    slug = title.toLowerCase().replaceAll(" ", "-");
  const state = async () =>
    (await (await p.request.get("/api/admin/state")).json()).posts.find(
      (x) => x.slug === slug,
    );
  const call = (path, data) => p.request.post("/api/admin/" + path, { data });
  try {
    await p.fill("#title", title);
    assert.equal(await p.inputValue("#slug"), slug);
    await p.click(".ProseMirror");
    await p.click("#bold");
    await p.keyboard.type("Start");
    await p.click("#bold");
    await p.keyboard.type(" here");
    for (let i = 0; i < 4; i++) await p.keyboard.press("ArrowLeft");
    // Storage is simulated only at the browser boundary. All post writes and previews use D1.
    const media = [];
    await p.route("**/api/admin/media", async (r) => {
      const body = r.request().postDataBuffer().toString("latin1");
      const video = body.includes("video/mp4"),
        pdf = body.includes("application/pdf");
      if (!pdf) assert(body.includes("-480.webp"));
      if (!pdf && !video) assert(body.includes("-1200.webp"));
      const id = crypto.randomUUID() + (video ? ".mp4" : pdf ? ".pdf" : "");
      media.push(id);
      await r.fulfill({ json: { id, name: "Fixture", alt: "Test image" } });
    });
    await p.route("**/media/*", async (r) => {
      const key = r.request().url();
      if (key.endsWith(".pdf"))
        return r.fulfill({
          contentType: "application/pdf",
          body: "%PDF-1.7\n%%EOF",
        });
      return r.fulfill({
        path: key.endsWith(".mp4")
          ? "public/reels/table.mp4"
          : "public/reels/table.webp",
      });
    });
    async function insert(name, file) {
      await p.click("#" + name);
      await p.setInputFiles("#pick input[type=file]", file);
      if (name === "image") await p.fill("#pick [name=alt]", "Test image");
      await p.click("#pick button.btn:not(.light)");
      await p.waitForSelector("#pick", { state: "hidden" });
    }
    await insert("image", "public/art/check.webp");
    const nodes = await p
      .locator(".ProseMirror>*")
      .evaluateAll((ns) => ns.map((n) => n.nodeName));
    assert.deepEqual(nodes, ["P", "FIGURE", "P"]);
    assert.equal(
      await p.locator(".ProseMirror p").last().textContent(),
      "here",
    );
    await p.click("#image");
    await p.selectOption("#pick select", "/media/" + media[0]);
    await p.click("#pick button.btn:not(.light)");
    assert.equal(await p.locator(".embed img").count(), 2);
    await p.click("#thumbnail");
    await p.selectOption("#pick select", "/media/" + media[0]);
    await p.click("#pick button.btn:not(.light)");
    await p.locator(".thumbPreview").waitFor();
    await p.check("#featured");
    for (const [selector, text] of [
      ["#setupStep", "Try this step"],
      ["#copyPrompt", "Copy this example"],
    ]) {
      await p.click(selector);
      await p.fill("#pick [name=text]", text);
      await p.click("#pick button.btn:not(.light)");
    }
    await insert("pdfGuide", {
      name: "example.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7\n%%EOF"),
    });
    await insert("video", "public/reels/table.mp4");
    await p.click("#publish");
    await p.getByText("Saved · Draft", { exact: true }).waitFor();
    const post = await state();
    assert.equal(post.publish, null);
    assert.equal(post.featured, 1);
    assert(
      post.translations.en.blocks.some(
        (b) => b.type === "prompt" && b.text === "Copy this example",
      ),
    );
    const unsafe = structuredClone(post);
    unsafe.translations.en.blocks.push({
      type: "download",
      url: "javascript:alert(1)",
      text: "Invalid",
    });
    assert.equal(
      (await call("post", { post: unsafe, action: "draft" })).status(),
      400,
    );
    assert.equal(
      (await call("preview", { post: unsafe, lang: "en" })).status(),
      400,
    );
    await p.click("#previewPost");
    const frame = p.frameLocator("iframe");
    await frame.locator(".prose .download").first().waitFor();
    assert.equal(
      await frame.locator(".prose strong").first().textContent(),
      "Start",
    );
    await p.click("#mobile");
    await p.click("#close");
    await p.selectOption("#status", "Scheduled");
    await p.fill(
      "#when",
      new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    );
    await p.click("#publish");
    await p.getByText("Saved · Scheduled", { exact: true }).waitFor();
    assert.equal((await p.request.get("/blog/" + slug)).status(), 404);
    await p.selectOption("#status", "Published");
    await p.click("#publish");
    await p.getByText("Saved · Published", { exact: true }).waitFor();
    await p.goto("/blog/" + slug);
    assert.equal(await p.locator(".prose img").count(), 2);
    assert.match(await p.getAttribute(".prose .download", "href"), /\.pdf$/);
    assert.equal(await p.locator(".prose video").count(), 1);
    assert.equal(
      await p.locator(".prose strong").first().textContent(),
      "Start",
    );
    await p.goto("/admin");
    await p.getByRole("button", { name: title }).click();
    assert.equal(await p.locator(".embed").count(), 7);
    assert(await p.isChecked("#featured"));
    for (const width of [1440, 390]) {
      await p.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.screenshot({ path: "work/shots/" + width + "/composer.png" });
    }
    await nav("Settings");
    await p.getByText("MCP Access Info").waitFor();
    await p.locator("[name=featuredReel]").waitFor();
    console.log(
      "owner auth, legacy editor, cursor upload, media reuse, PDF, reel, preview, validation, draft, schedule, publish, reopen",
    );
  } finally {
    const post = await state();
    if (post) {
      assert((await call("post", { post, action: "trash" })).ok());
      assert(
        (await call("post", { post, action: "delete", confirm: slug })).ok(),
      );
    }
    await call("logout", {});
  }
}
