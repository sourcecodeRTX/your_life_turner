import { mockTurnstile } from "./turnstile-fixture.mjs";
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
  p.setDefaultTimeout(30000);
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  await mockTurnstile(p);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("/");
  await p.evaluate(() => document.fonts.ready);
  return p;
};
try {
  const p = await page({});
  assert.equal(await p.locator("#language,link[hreflang]").count(), 0);
  async function checkProgress() {
    assert.equal(await p.locator("#progress").count(), 1);
    await p.waitForFunction(() => {
      const rect = document.querySelector(".prose")?.getBoundingClientRect();
      const doc = document.documentElement;
      const fraction = rect
        ? (innerHeight - rect.top) / rect.height
        : scrollY / Math.max(1, doc.scrollHeight - doc.clientHeight);
      const bar = document.querySelector("#progress").getBoundingClientRect();
      return (
        Math.abs(
          bar.width - doc.clientWidth * Math.max(0, Math.min(1, fraction)),
        ) < 1
      );
    });
  }
  async function returnToTop() {
    const arrow = p.locator('footer a[href="#top"]');
    await arrow.scrollIntoViewIfNeeded();
    await checkProgress();
    await arrow.click();
    await p.waitForFunction(
      () => scrollY === 0 && !document.querySelector("#siteHeader.nav-hidden"),
    );
    await checkProgress();
  }
  const scrollTo = async (y) => {
    await p.evaluate((y) => window.scrollTo(0, y), y);
    await p.waitForFunction((y) => scrollY === y, y);
  };
  await scrollTo(360);
  await checkProgress();
  await p.waitForSelector("#siteHeader.nav-hidden", { state: "attached" });
  await scrollTo(358);
  await p.waitForSelector("#siteHeader:not(.nav-hidden)");
  await p.focus("#nav a");
  await scrollTo(600);
  assert.equal(await p.locator("#siteHeader.nav-hidden").count(), 0);
  await scrollTo(0);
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
  await returnToTop();
  await p.click('#nav [href="/#guides"]');
  await p.waitForFunction(
    () =>
      Math.abs(
        document.querySelector("#guides").getBoundingClientRect().top -
          document.querySelector("#siteHeader").offsetHeight,
      ) < 2,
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
      ["About", "/#about"],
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
  await cards("#guides", 6);
  assert.deepEqual(
    await p
      .locator("#guides img.guideArt")
      .evaluateAll((ns) => ns.map((n) => n.getAttribute("src"))),
    [27, 28, 29, 30].map((i) => "/art2/61497554000482848" + i + ".jpg"),
  );
  await p.click('#guides a[href="/blog"]');
  await p.waitForURL("**/blog");
  await cards("#cards", 6);
  await returnToTop();
  for (const [name, count] of Object.entries({
    Reels: 4,
    Automation: 2,
    Websites: 1,
    All: 6,
  })) {
    await p.click(`[data-filter="${name}"]`);
    assert.equal(await p.locator("#cards .guideCard:visible").count(), count);
  }
  await p.locator("#cards .guideCard .btn.light").first().click();
  await p.waitForURL("**/blog/claude-video");
  assert.equal(await p.locator(".postBody .download").count(), 1);
  assert.equal(await p.locator(".postHeroInfo .download").count(), 1);
  assert.equal(await p.locator(".postHeroMedia .portrait").count(), 1);
  assert.equal(await p.locator("#smaller, #bigger").count(), 0);
  assert.equal((await p.innerText(".download")).trim(), "Open Guide (PDF)");
  assert.equal(await p.getAttribute(".download", "target"), "_blank");
  assert.equal(
    await p
      .locator(".reading,.toc,.prose :is(details,aside,input,figure,.card)")
      .count(),
    0,
  );
  assert.equal(await p.locator(".guideCard").count(), 3);
  assert.equal(
    await p
      .locator(".postMeta .chip")
      .innerText()
      .then((t) => t.toLowerCase()),
    "ai prompts",
  );
  await scrollTo(480);
  await checkProgress();
  await returnToTop();
  const pdf = await p.request.get(await p.getAttribute(".download", "href"));
  assert.match(pdf.headers()["content-type"], /application\/pdf/);
  assert.equal((await pdf.body()).subarray(0, 4).toString(), "%PDF");
  const setup = await p.request.get("/blog/table/setup.txt");
  assert.match(setup.headers()["content-disposition"], /attachment/);
  assert.match(await setup.text(), /Quick replies/);
  await p.goto("/menu");
  await returnToTop();
  await p.click('#nav a[href="/#workflows"]');
  await p.waitForURL("**/#workflows");
  await p.waitForFunction(
    () =>
      Math.abs(
        document.querySelector("#workflows").getBoundingClientRect().top -
          document.querySelector("#siteHeader").offsetHeight,
      ) < 2,
  );
  await checkProgress();
  await p.goto("/#library");
  await p.waitForURL("**/#guides");
  await p.waitForFunction(
    () =>
      Math.abs(
        document.querySelector("#guides").getBoundingClientRect().top -
          document.querySelector("#siteHeader").offsetHeight,
      ) < 2,
  );
  await p
    .locator("#workflows")
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  for (let k = 0; k < 5; k++) {
    await p.click("#tab" + k);
    const panel = p.locator("#wf" + k);
    assert(await panel.isVisible());
    const nodes = panel.locator("button.node:visible");
    assert.equal(await nodes.count(), 4);
    assert.equal(await panel.locator(".node[aria-current]").count(), 0);
    assert.equal(
      await panel.locator(".runStatus:visible b").innerText(),
      "Flow ready",
    );
    await nodes.nth(2).press("Enter");
    assert.equal(await nodes.nth(2).getAttribute("aria-current"), "step");
    const detail = panel.locator(".runStatus:visible span");
    assert.equal(
      await detail.textContent(),
      await nodes.nth(2).getAttribute("data-detail"),
    );
    const original = await panel.innerText();
    await p
      .getByRole("radio", { name: "With n8n", exact: true })
      .press("ArrowRight");
    assert.notEqual(original, await panel.innerText());
    assert.match(await panel.innerText(), /Without n8n/);
    assert.equal(await panel.locator(".node:visible").count(), 4);
    assert.equal(await panel.locator(".wire:visible").count(), 3);
    assert(
      await panel.locator(".wire:visible").evaluateAll((wires) =>
        wires.every((wire) => {
          const dot = getComputedStyle(wire, "::after");
          return (
            dot.rotate === "none" &&
            dot.borderRadius === "50%" &&
            dot.width === dot.height
          );
        }),
      ),
    );
    await nodes.last().click();
    assert.equal(
      await detail.textContent(),
      await nodes.last().getAttribute("data-detail"),
    );
    await p.getByRole("radio", { name: "Without n8n" }).press("ArrowLeft");
    assert.equal(original, await panel.innerText());
  }
  await p.press("#tab4", "ArrowRight");
  assert(await p.isVisible("#wf0"));
  await p.press("#tab0", "End");
  await p.press("#tab4", "Home");
  await p.press(".modes input:checked", "End");
  assert(await p.isChecked('[value="native"]'));
  await p.press(".modes input:checked", "Home");
  assert(await p.isChecked('[value="n8n"]'));
  const demo = p.locator('#wf0 [data-mode="n8n"]');
  const play = demo.locator(".simulate");
  const wireAnimations = () =>
    demo
      .locator(".wire")
      .evaluateAll((wires) =>
        wires.map((wire) => getComputedStyle(wire, "::after").animationName),
      );
  const idle = await wireAnimations();
  assert(idle.every((name) => name !== "none"));
  for (let pass = 0; pass < 2; pass++) {
    await play.click();
    for (let step = 1; step <= 4; step++) {
      await demo
        .locator(`.node:nth-of-type(${step})[aria-current="step"]`)
        .waitFor();
      assert.equal(
        await demo.locator(".runStatus b").innerText(),
        `Step ${step} / 4`,
      );
      assert.deepEqual(
        await wireAnimations(),
        idle.map((_, i) => (i + 1 === step ? "wirePulse" : "none")),
      );
    }
    await demo.getByText("Flow ready").waitFor();
    assert.equal(await demo.locator("[aria-current]").count(), 0);
    assert.equal(await play.innerText(), "Simulate flow");
    assert.deepEqual(await wireAnimations(), idle);
  }
  await play.click();
  await play.click();
  assert.equal(await demo.locator(".runStatus b").innerText(), "Flow ready");
  await play.click();
  await demo.locator(".node").last().click();
  assert.equal(await play.innerText(), "Simulate flow");
  assert.equal(await demo.locator(".runStatus b").innerText(), "Step 4 / 4");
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
  assert.equal(await p.locator("#faq .questions details").count(), 10);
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
  await p.evaluate(() => window.failVerification());
  assert.match(await p.innerText("#feedback"), /verify.*WhatsApp/);
  await p.click("[type=submit]");
  await p.waitForSelector("#fallback");
  assert((await p.getAttribute("#fallback", "href")).includes("Sample"));
  await p.fill("#business", "Edited");
  assert.match(await p.getAttribute("#fallback", "href"), /Edited/);
  await p.evaluate(() => window.verify());
  assert(await p.isHidden("#fallback"));
  await p.route("**/api/enquiry", (r) =>
    r.fulfill({ json: { saved: false, code: "verification" } }),
  );
  await p.click("[type=submit]");
  await p.waitForSelector("#fallback");
  await p.unroute("**/api/enquiry");
  await p.route("**/api/enquiry", (r) =>
    r.fulfill({ json: { saved: true, emailed: false } }),
  );
  await p.click("[type=submit]");
  await p.waitForFunction(() =>
    document
      .querySelector("#feedback")
      ?.textContent?.includes("1–2 business days"),
  );
  assert(await p.locator("#fallback").isHidden());
  assert.equal(await p.inputValue("#name"), "");
  await p.unroute("**/api/enquiry");
  console.log("tabs FAQ validation fallback");
  await p.goto("/blog");
  await p.fill("#search", "WhatsApp");
  assert.equal(await p.locator("#cards .guideCard:visible").count(), 1);
  await p.locator("#cards .guideCard:visible .btn.light").click();
  await p.waitForURL("**/blog/table");
  assert.equal(await p.locator("#language,link[hreflang]").count(), 0);
  assert.equal(await p.locator("#smaller, #bigger").count(), 0);
  await p.locator(".prompt button").click();
  assert.match(
    await p.evaluate(() => navigator.clipboard.readText()),
    /restaurant/,
  );
  console.log("blog hero, search, single PDF, related guides and prompt copy");
  const m = await page({
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  await m.tap(".toggle");
  await m.keyboard.press("Escape");
  assert.equal(await m.getAttribute(".toggle", "aria-expanded"), "false");
  await m.tap(".toggle");
  await m.touchscreen.tap(12, 650);
  assert.equal(await m.locator("#nav.open").count(), 0);
  await m.tap(".toggle");
  await m.evaluate(() => {
    document.activeElement.blur();
    scrollTo(0, 400);
  });
  await m.waitForSelector("#nav.open");
  assert.equal(await m.locator("#siteHeader.nav-hidden").count(), 0);
  await m.tap('#nav a[href="/#hero"]');
  await m.waitForFunction(() => scrollY === 0);
  await m.tap('[data-n="2"]');
  assert.equal(await m.getAttribute("#knob", "aria-valuenow"), "3");
  await m.tap("#tab4");
  assert.equal(
    await m
      .locator("#wf4 .wire:visible")
      .first()
      .evaluate((el) => getComputedStyle(el, "::after").animationName),
    "none",
  );
  await m.getByRole("button", { name: "Next step" }).tap();
  assert.equal(await m.innerText("#wf4 .runStatus:visible b"), "Step 1 / 4");
  await m.getByRole("button", { name: "Next step" }).tap();
  assert.equal(await m.innerText("#wf4 .runStatus:visible b"), "Step 2 / 4");
  assert.equal(await m.locator(".simulate.running").count(), 0);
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
  assert.equal(await n.locator("#guides .guideCard").count(), 6);
  assert(await n.locator(".confirmed").first().isVisible());
  assert(await n.locator("#services").isVisible());
  assert.equal(await n.locator("#workflows .node:visible").count(), 40);
  assert.equal(await n.locator(".simulate:visible").count(), 0);
  await n.click("summary");
  await n.click('footer a[href="#top"]');
  // Poll from Node because in-page timers are disabled along with JavaScript.
  await n.waitForURL("**/#top");
  const deadline = Date.now() + 10000;
  while ((await n.evaluate(() => scrollY)) && Date.now() < deadline)
    await n.waitForTimeout(50);
  assert.equal(await n.evaluate(() => scrollY), 0);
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
