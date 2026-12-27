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
  assert.deepEqual(await p.locator(".dashboardNav button").allTextContents(), [
    "Posts",
    "New post",
    "Enquiries",
    "Settings",
  ]);
  async function view(hash, selector) {
    await p.waitForURL("**/admin#" + hash);
    await p.locator(selector).first().waitFor();
    assert.equal(await p.evaluate(() => history.state.view), hash);
  }
  await view("posts", "#rows");
  await p.click("#metrics");
  await view("overview", "#days30");
  await p.goBack();
  await view("posts", "#rows");
  await p.click("#e1");
  await view("post-1", "#title");
  await p.reload();
  await view("post-1", "#title");
  const original = await p.inputValue("#title");
  await p.fill("#title", original + " unsaved");
  p.once("dialog", (dialog) => dialog.dismiss());
  await p.goBack();
  await view("post-1", "#title");
  assert.equal(await p.inputValue("#title"), original + " unsaved");
  p.once("dialog", (dialog) => dialog.accept());
  await p.goBack();
  await view("posts", "#rows");
  await p.goForward();
  await view("post-1", "#title");
  assert.equal(await p.inputValue("#title"), original);
  assert.equal(
    await p
      .locator(
        "#locale,#duplicate,#state,#slug,#helpers,#extra,#excerpt,#level,#pick",
      )
      .count(),
    0,
  );
  assert.equal(
    await p.locator(".thumbPreview").getAttribute("src"),
    "/art2/6149755400048284827.jpg",
  );
  assert.equal(await p.locator("#featured").count(), 0);
  await p.click("#previewPost");
  await p.frameLocator("iframe").locator(".prompt").first().waitFor();
  await p.click("#close");
  const nav = (name) => p.getByRole("button", { name, exact: true }).click();
  await nav("New post");
  await view("new", "#title");
  await p.locator("#title[placeholder]").waitFor();
  await p.waitForFunction(() => document.querySelector("#title")?.value === "");
  const title = "Test guide " + Date.now(),
    slug = title.toLowerCase().replaceAll(" ", "-");
  const allPosts = async () =>
    (await (await p.request.get("/api/admin/state")).json()).posts;
  const state = async (key = slug) =>
    (await allPosts()).find((x) => x.slug === key);
  const call = (path, data) => p.request.post("/api/admin/" + path, { data });
  let displaced;
  try {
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
          ? "public/reels/featured.mp4"
          : "public/reels/featured.webp",
      });
    });
    await p.setInputFiles("#coverFile", "public/art/table.webp");
    const thumb = p.locator(".thumbPreview");
    await thumb.waitFor();
    await thumb.evaluate((img) => img.decode());
    assert.equal(await thumb.getAttribute("alt"), "table.webp");
    await thumb.dispatchEvent("error");
    assert.match(await p.innerText("#notice"), /Thumbnail preview/);
    assert(await thumb.isHidden());
    await p.click("#removeCover");
    assert.equal(await thumb.getAttribute("src"), null);
    assert.equal(await p.innerText("#notice"), "");
    await p.fill("#title", title);
    assert.equal(
      await p
        .locator(
          "#slug,#level,#excerpt,#locale,#helpers,#extra,#pick,#featured",
        )
        .count(),
      0,
    );
    assert.equal(
      await p.locator("#title,#coverFile,#pdfFile,.ProseMirror").count(),
      4,
    );
    assert.deepEqual(await p.locator("#status option").allTextContents(), [
      "Draft",
      "Published",
    ]);
    await p.click(".ProseMirror");
    await p.click("#bold");
    await p.keyboard.type("Start");
    await p.click("#bold");
    await p.keyboard.type(" here");
    for (let i = 0; i < 4; i++) await p.keyboard.press("ArrowLeft");
    await p.setInputFiles("#inlineFile", "public/art/table.webp");
    await p.waitForSelector(".embed img");
    const nodes = await p
      .locator(".ProseMirror>*")
      .evaluateAll((ns) => ns.map((n) => n.nodeName));
    assert.deepEqual(nodes, ["P", "FIGURE", "P"]);
    assert.equal(
      await p.locator(".ProseMirror p").last().textContent(),
      "here",
    );
    await p.setInputFiles("#coverFile", "public/art2/6149755400048284827.jpg");
    await p.waitForSelector(".thumbPreview:visible");
    await p.fill("#pdfLink", "https://example.org/guide.pdf");
    await p.click("#removePdf");
    assert.equal(await p.inputValue("#pdfLink"), "");
    await p.setInputFiles("#pdfFile", "public/guides/table.pdf");
    await p.getByText("table.pdf", { exact: true }).waitFor();
    assert.equal(media.length, 4);
    await p.click("#publish");
    await p.getByText("Saved · Draft", { exact: true }).waitFor();
    const post = await state();
    await view("post-" + post.id, "#title");
    assert.equal(post.publish, null);
    const before = (await allPosts()).filter(
      (x) => x.publish && !x.trash && x.publish <= Date.now(),
    );
    assert.equal(before.length, 6);
    displaced = before.at(-1);
    assert.equal(post.translations.en.excerpt, "Start");
    assert.equal(
      post.translations.en.blocks.find((b) => b.type === "cover").alt,
      title,
    );
    for (const suffix of ["-2", "-3"]) {
      const duplicate = await call("post", {
        post: { ...post, id: 0, slug: "" },
        action: "draft",
      });
      assert.equal((await duplicate.json()).slug, slug + suffix);
    }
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
    assert.equal((await call("preview", { post: unsafe })).status(), 400);
    await p.click("#previewPost");
    const frame = p.frameLocator("iframe");
    await frame.locator(".download").waitFor();
    assert.equal(
      await frame.locator(".prose strong").first().textContent(),
      "Start",
    );
    for (const size of ["mobile", "desktop"]) {
      await p.click("#" + size);
      assert.equal(await frame.locator(".postBody .download").count(), 1);
      assert.equal(await frame.locator("#smaller, #bigger").count(), 0);
      assert(
        await frame.locator(".postHero").evaluate((hero, mobile) => {
          const doc = hero.ownerDocument.documentElement;
          const info = hero
            .querySelector(".postHeroInfo")
            .getBoundingClientRect();
          const media = hero
            .querySelector(".postHeroMedia")
            .getBoundingClientRect();
          return (
            doc.scrollWidth <= doc.clientWidth &&
            (mobile ? media.top >= info.bottom : media.right <= info.left)
          );
        }, size === "mobile"),
      );
    }
    await p.click("#close");
    await p.fill("#title", title + " revised");
    await p.fill(
      "#metaDescription",
      "Custom SEO meta description for Google and AI search.",
    );
    await p.fill("#seoTitle", title + " SEO");
    await p.fill("#focusKeywords", "pg automation, google sheets");
    await p.fill("#urlSlug", slug);
    await p.selectOption("#status", "Published");
    await p.click("#publish");
    await p.getByText("Saved · Published", { exact: true }).waitFor();
    const after = (await allPosts()).filter(
      (x) => x.publish && !x.trash && x.publish <= Date.now(),
    );
    assert.equal(after.length, 7);
    assert.equal(after[0].slug, slug);
    await p.goto("/");
    assert.equal(await p.locator("#guides article.guideCard").count(), 6);
    assert.equal(
      await p.locator("#guides article.guideCard h3").first().innerText(),
      title + " revised",
    );
    assert(
      !(
        await p.locator("#guides article.guideCard h3").allInnerTexts()
      ).includes(displaced.translations.en.title),
    );
    await p.goto("/blog");
    const blogTitles = await p
      .locator("#cards article.guideCard h3")
      .allInnerTexts();
    assert.equal(blogTitles[0], title + " revised");
    assert.equal(blogTitles.at(-1), displaced.translations.en.title);
    await p.goto("/blog/" + slug);
    assert.equal(await p.locator(".prose img").count(), 1);
    assert.match(await p.getAttribute(".download", "href"), /\.pdf$/);
    assert.equal(await p.locator(".download").count(), 1);
    assert.equal(await p.locator("h1").innerText(), title + " revised");
    assert.equal(
      await p.locator('meta[name="description"]').getAttribute("content"),
      "Custom SEO meta description for Google and AI search.",
    );
    assert.equal(
      await p.locator('meta[name="keywords"]').getAttribute("content"),
      "pg automation, google sheets",
    );
    assert.match(await p.title(), new RegExp("^" + title + " SEO"));
    assert.equal(
      await p.locator(".prose strong").first().textContent(),
      "Start",
    );
    await p.goto("/admin");
    await p
      .getByRole("button", { name: title + " revised", exact: true })
      .click();
    assert.equal(await p.locator(".embed").count(), 1);
    assert.equal(await p.innerText("#pdfName"), "table.pdf");
    assert.equal(
      await p.locator(".thumbPreview").getAttribute("alt"),
      title + " revised",
    );
    assert.equal(
      await p.inputValue("#metaDescription"),
      "Custom SEO meta description for Google and AI search.",
    );
    assert.equal(await p.inputValue("#seoTitle"), title + " SEO");
    assert.equal(
      await p.inputValue("#focusKeywords"),
      "pg automation, google sheets",
    );
    assert(await p.isDisabled("#urlSlug"));
    for (const width of [1440, 390]) {
      await p.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.screenshot({
        path: "work/shots/" + width + "/composer.png",
        fullPage: true,
      });
    }
    await p.click("#publish");
    await p.getByText("Saved · Published", { exact: true }).waitFor();
    await p.selectOption("#status", "Draft");
    await p.click("#publish");
    await p.getByText("Saved · Draft", { exact: true }).waitFor();
    await p.goto("/");
    assert.equal(await p.locator("#guides article.guideCard").count(), 6);
    assert.equal(
      await p.locator("#guides article.guideCard h3").last().innerText(),
      displaced.translations.en.title,
    );
    await p.goto("/admin#posts");
    await view("posts", "#rows");
    await nav("Enquiries");
    await view("enquiries", "#view");
    await nav("Settings");
    await view("settings", "#audit");
    await p.click("#audit");
    await view("audit", "#view");
    await p.goBack();
    await view("settings", "#audit");
    await p.getByText("MCP Access Info").waitFor();
    await p.locator("#featuredFile").waitFor();
    assert.equal(
      await p
        .locator("select[name=featuredReel],select[name=featuredReelPoster]")
        .count(),
      0,
    );
    console.log(
      "owner auth, editor, cursor upload, cover, PDF, preview, validation, unique slugs, draft, publish, reopen",
    );
  } finally {
    for (const key of [slug, slug + "-2", slug + "-3"]) {
      const post = await state(key);
      if (post) {
        assert((await call("post", { post, action: "trash" })).ok());
        assert(
          (await call("post", { post, action: "delete", confirm: key })).ok(),
        );
      }
    }
    await call("logout", {});
  }
}
