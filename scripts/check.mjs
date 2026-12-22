import { checkLinks } from "./links.mjs";
import { adminCheck } from "./admin-check.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
let errors = [];
const page = async (options) => {
  const p = await browser.newPage({
    baseURL: "http://localhost:3000",
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
    ...options,
  });
  p.setDefaultTimeout(8000);
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("/");
  await p.evaluate(() => document.fonts.ready);
  return p;
};
try {
  const p = await page({});
  let knob = p.locator("#knob");
  assert.equal(await knob.getAttribute("aria-valuenow"), "1");
  await knob.press("ArrowRight");
  assert.equal(await knob.getAttribute("aria-valuenow"), "2");
  await p.click('[data-n="2"]');
  assert.equal(await knob.getAttribute("aria-valuenow"), "3");
  await p.waitForTimeout(480);
  let r = await knob.boundingBox();
  await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await p.mouse.down();
  await p.mouse.move(r.x + r.width * 0.78, r.y + r.height * 0.78, {
    steps: 10,
  });
  await p.mouse.up();
  assert.equal(await knob.getAttribute("aria-valuenow"), "4");
  await p.click('[data-n="0"]');
  await p.click("#watch");
  console.log("mouse drag keyboard click");
  await p.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".lead")).visibility === "hidden",
    null,
    { timeout: 8500 },
  );
  await p.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".lead")).visibility ===
      "visible",
    null,
    { timeout: 7000 },
  );
  await p.click("#play");
  await p.click("#dismiss");
  console.log("demo loop");
  assert.deepEqual(
    await p
      .locator("main>section")
      .evaluateAll((nodes) => nodes.map((n) => n.id)),
    [
      "hero",
      "transformation",
      "guides",
      "workflows",
      "services",
      "faq",
      "about",
      "contact",
    ],
  );
  await p.click('#nav [href="/#guides"]');
  await p.waitForFunction(
    () =>
      Math.abs(document.querySelector("#guides").getBoundingClientRect().top) <
      2,
  );
  assert.deepEqual(
    await p
      .locator("#nav a")
      .evaluateAll((links) =>
        links.map((a) => [a.textContent, a.getAttribute("href")]),
      ),
    [
      ["Home", "/#hero"],
      ["Guides", "/#guides"],
      ["Workflows", "/#workflows"],
      ["Services", "/#services"],
      ["Blog", "/blog"],
    ],
  );
  assert.equal(
    await p
      .locator("#guides [data-filter],#guides video, video:not(#about video)")
      .count(),
    0,
  );
  assert((await p.locator("#about video").count()) <= 1);
  async function cards(selector, count) {
    const list = p.locator(selector + " article.guideCard");
    assert.equal(await list.count(), count);
    assert(
      await list.evaluateAll((nodes) =>
        nodes.every((n) => {
          const [open, setup] = n.querySelectorAll("a");
          const rect = n.querySelector(".guideArt").getBoundingClientRect();
          return (
            open.target === "_blank" &&
            open.rel === "noopener" &&
            open.innerText.includes("Open Guide") &&
            setup.innerText === "How to Setup" &&
            setup.pathname.startsWith("/blog/") &&
            Math.abs(rect.width / rect.height - 9 / 16) < 0.001
          );
        }),
      ),
    );
  }
  await cards("#guides", 3);
  await p.click('#guides a[href="/blog"]');
  await p.waitForURL("**/blog");
  await cards("#cards", 9);
  for (const [name, count] of Object.entries({
    Restaurant: 2,
    Automation: 2,

    Clothing: 1,
    All: 9,
  })) {
    await p.click(`[data-filter="${name}"]`);
    assert.equal(await p.locator("#cards .guideCard:visible").count(), count);
  }
  await p.locator("#cards .guideCard .btn.light").first().click();
  await p.waitForURL("**/blog/table");
  const setup = await p.request.get(
    await p.getAttribute(".prose .download", "href"),
  );
  assert.match(setup.headers()["content-disposition"], /attachment/);
  assert.match(await setup.text(), /Save your reply/);
  await p.goto("/#library");
  await p.waitForURL("**/#guides");
  await p
    .locator("#workflows")
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  for (let k = 0; k < 5; k++) {
    await p.click("#tab" + k);
    const panel = p.locator("#wf" + k);
    assert(await panel.isVisible());
    const original = await panel.innerText();
    await p
      .getByRole("radio", { name: "With n8n", exact: true })
      .press("ArrowRight");
    assert.notEqual(original, await panel.innerText());
    assert.match(await panel.innerText(), /Without n8n/);
    assert.equal(await panel.locator(".node:visible").count(), 4);
    assert.equal(await panel.locator(".wire:visible").count(), 3);
    await p.getByRole("radio", { name: "Without n8n" }).press("ArrowLeft");
    assert.equal(original, await panel.innerText());
  }
  await p.press("#tab4", "ArrowRight");
  assert(await p.isVisible("#wf0"));
  await p.evaluate(() => {
    window.flips = 0;
    document
      .querySelector(".flip")
      .addEventListener("animationstart", () => window.flips++);
  });
  await p.locator("#services").evaluate((el) => el.scrollIntoView());
  await p.waitForTimeout(220);
  console.log(
    "flip",
    await p.evaluate(() => [
      window.flips,
      getComputedStyle(document.querySelector(".flip")).animationName,
      document.querySelector(".flip").getAnimations().length,
    ]),
  );
  assert.equal(
    await p.evaluate(
      () => getComputedStyle(document.querySelector(".flip")).animationName,
    ),
    "flip",
  );
  assert.equal(await p.locator("#faq .duo").count(), 0);
  assert.equal(await p.locator("#faq .questions details").count(), 6);
  assert.equal(await p.locator("#services .deliverables").count(), 5);
  await p.locator("[data-need]").nth(1).click();
  assert(await p.isChecked("[name=need][value=Automation]"));
  await p.click("#faq summary");
  assert(await p.locator("#faq details[open]").count());
  await p.click("[type=submit]");
  assert.equal(await p.evaluate(() => document.activeElement.id), "name");
  await p.fill("#name", "Sample");
  await p.fill("#business", "Demo");
  await p.fill("#replyTo", "bad");
  await p.click("[type=submit]");
  assert.equal(await p.evaluate(() => document.activeElement.id), "replyTo");
  await p.fill("#replyTo", "test@example.invalid");
  await p.selectOption("#type", "Restaurant");
  await p.check("#need");
  await p.click("[type=submit]");
  await p.waitForSelector("#fallback");
  assert((await p.getAttribute("#fallback", "href")).includes("Sample"));
  console.log("tabs FAQ validation fallback");
  await p.goto("/blog");
  await p.fill("#search", "WhatsApp");
  assert.equal(await p.locator("#cards .guideCard:visible").count(), 2);
  await p.selectOption("#language", "hi");
  await p.waitForURL("**?lang=hi");
  await p.locator("#cards .guideCard .btn.light").first().click();
  await p.waitForSelector("article[lang=hi]");
  assert((await p.innerText("h1")).includes("बुकिंग"));
  await p.click("#bigger");
  await p.reload();
  assert.equal(
    await p.locator(".prose").evaluate((el) => getComputedStyle(el).fontSize),
    "20px",
  );
  await p.locator(".prompt button").click();
  assert(
    (await p.evaluate(() => navigator.clipboard.readText())).includes("रेस्टोरेंट"),
  );
  await p.goto("/blog/visit");
  await p.waitForSelector("[role=status]");
  assert((await p.innerText("[role=status]")).includes("English"));
  await p.selectOption("#language", "en-IN");
  await p.waitForURL("**?lang=en-IN");
  console.log("blog language fallback, size, search and prompt copy");
  const m = await page({
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  await m.tap('[data-n="2"]');
  assert.equal(await m.getAttribute("#knob", "aria-valuenow"), "3");
  const session = await m.context().newCDPSession(m);
  await m
    .locator("#knob")
    .evaluate((e) => e.scrollIntoView({ block: "center" }));
  r = await m.locator("#knob").boundingBox();
  for (const [type, x, y] of [
    ["touchStart", 0.5, 0.5],
    ["touchMove", 0.2, 0.2],
    ["touchEnd", 0, 0],
  ])
    await session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x ? [{ x: r.x + x * r.width, y: r.y + y * r.height }] : [],
    });
  await m.waitForTimeout(200);
  assert.equal(await m.getAttribute("#knob", "aria-valuenow"), "2");
  await m.tap("#tab4");
  await m.locator(".flip").scrollIntoViewIfNeeded();
  await m.waitForTimeout(300);
  assert.equal(
    await m
      .locator(".flip")
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  assert.equal(
    await m
      .locator("#knob svg")
      .evaluate((el) => getComputedStyle(el).transitionDuration),
    "0s",
  );
  await m.locator("#guides").scrollIntoViewIfNeeded();
  assert(
    await m
      .locator("video")
      .evaluateAll((list) =>
        list.every((v) => v.paused && !v.hasAttribute("src")),
      ),
  );
  console.log("touch drag tap reduced motion");
  const n = await page({ javaScriptEnabled: false });
  assert(await n.locator("h1").isVisible());
  assert.equal(await n.locator("#guides .guideCard").count(), 3);
  assert(await n.locator(".confirmed").first().isVisible());
  assert(await n.locator("#services").isVisible());
  assert.equal(await n.locator("#workflows .node:visible").count(), 40);
  await n.click("summary");
  console.log("no JS");
  await adminCheck(await page({}));
  await checkLinks(p);
  assert.deepEqual(errors, []);
} catch (e) {
  console.log(e);
  process.exitCode = 1;
}
console.log("errors", errors);
await browser.close();
