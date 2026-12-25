import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { mockTurnstile } from "./turnstile-fixture.mjs";

const manifest = JSON.parse(readFileSync("dist/.vite/manifest.json", "utf8"));
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const errors = [];
const baseURL = "http://localhost:3000";
async function checkAssets(request) {
  for (const { file } of Object.values(manifest)) {
    assert.match(file, /^assets\/.+-[\w-]{8}\.(js|css|woff2)$/);
    const res = await request.get("/" + file);
    assert.equal(res.status(), 200, file);
    assert.match(res.headers()["cache-control"], /max-age=31536000, immutable/);
  }
  for (const [path, name] of Object.entries({
    "/": "home",
    "/blog": "base",
    "/about": "base",
    "/contact": "base",
    "/privacy-policy": "base",
    "/terms-and-conditions": "base",
    "/blog/table": "blog",
    "/admin": "admin",
  })) {
    const res = await request.get(path);
    const html = await res.text();
    assert.equal(res.headers()["cache-control"], "no-store");
    assert(html.includes('href="/' + manifest["src/theme.css"].file + '"'));
    assert(
      html.includes('src="/' + manifest["src/" + name + ".ts"].file + '"'),
    );
    if (path !== "/admin") {
      assert.equal(html.split("GTM-PKSV9RGW").length, 2);
      const csp = res.headers()["content-security-policy"];
      for (const directive of ["script-src", "connect-src", "frame-src"])
        assert.match(
          csp,
          new RegExp(directive + "[^;]*https://www\\.googletagmanager\\.com"),
        );
    }
  }
  console.log("Worker HTML, GTM, CSP, hashed assets and cache headers OK");
}
async function checkArrival(page, hash) {
  await page.waitForFunction((hash) => {
    const header = document.getElementById("siteHeader");
    return (
      location.hash === hash &&
      Math.abs(
        document.querySelector(hash).getBoundingClientRect().top -
          header.offsetHeight,
      ) <= 1
    );
  }, hash);
}
try {
  for (const width of [1440, 768, 390]) {
    const page = await browser.newPage({
      baseURL,
      viewport: { width, height: width === 768 ? 1024 : 850 },
      isMobile: width < 1024,
      hasTouch: width < 1024,
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()]);
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await mockTurnstile(page);
    if (width === 1440) await checkAssets(page.request);
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    for (const [label, hash] of Object.entries({
      Websites: "#websites",
      "AI Automation": "#workflows",
      "Business Software": "#business-software",
      "Free Guides": "#guides",
    })) {
      const link = page
        .locator(".band")
        .getByRole("link", { name: label, exact: true });
      assert.equal(await link.getAttribute("href"), hash);
      await link.scrollIntoViewIfNeeded();
      await page.evaluate(() => {
        window.positions = new Set();
        window.onscroll = () => window.positions.add(scrollY);
      });
      if (width < 1024) await link.tap();
      else await link.click();
      await checkArrival(page, hash);
      assert(
        await page.evaluate(() => window.positions.size > 1),
        "smooth scroll " + hash,
      );
      if (hash === "#websites" || hash === "#business-software") {
        assert.equal(await page.innerText(hash + " h3"), label);
        assert.equal(
          await page.evaluate(() => document.activeElement.id),
          hash.slice(1),
        );
      }
    }
    console.log(width, "all band targets aligned");
    if (width === 1440) {
      await page.locator("#knob.rendered canvas").waitFor();
      for (const [key, value] of [
        ["End", "4"],
        ["ArrowLeft", "3"],
        ["Home", "1"],
      ]) {
        await page.press("#knob", key);
        assert.equal(await page.getAttribute("#knob", "aria-valuenow"), value);
      }
      for (const index of [1, 2, 3, 0]) {
        await page.locator(".stop").nth(index).click();
        assert(await page.locator(".scene .readout").nth(index).isVisible());
      }
      await page.click("#watch");
      await page.click("#play");
      assert.equal(await page.getAttribute("#play", "aria-label"), "Play demo");
      await page.click("#play");
      await page.click("#dismiss");
      assert(await page.isHidden("#booking"));
      await page
        .locator("#about")
        .evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
      await page.waitForFunction(() => {
        const video = document.querySelector("#about video.loop");
        return (
          video.loop &&
          !video.paused &&
          video.currentTime > 0 &&
          document.querySelectorAll(".words strong.shown").length === 4
        );
      });
    }
    await page
      .locator("#workflows")
      .evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
    for (const mode of ["n8n", "native"]) {
      await page.check('.modes [value="' + mode + '"]');
      for (let k = 0; k < 5; k++) {
        await page.click("#tab" + k);
        const panel = page.locator("#wf" + k + " [data-mode=" + mode + "]");
        const node = panel.locator(".node").nth(k % 4);
        await node.click();
        assert.equal(
          await panel.locator(".runStatus b").innerText(),
          "Step " + ((k % 4) + 1) + " / 4",
        );
        assert.equal(
          await panel.locator(".runStatus span").innerText(),
          await node.getAttribute("data-detail"),
        );
      }
      const demo = page.locator("#wf4 [data-mode=" + mode + "]");
      await demo.locator(".simulate").click();
      assert.equal(await demo.locator(".simulate").innerText(), "Stop demo");
      assert.equal(
        await demo
          .locator(".wire")
          .first()
          .evaluate((w) => getComputedStyle(w, "::after").animationName),
        "wirePulse",
      );
      await demo.locator(".simulate").click();
    }
    await page.click('footer a[href="#top"]');
    await page.waitForFunction(
      () => !scrollY && !document.querySelector("#siteHeader.nav-hidden"),
    );
    const [path, hash] =
      width === 1440
        ? ["/about", "#services"]
        : width === 768
          ? ["/privacy-policy", "#guides"]
          : ["/blog", "#workflows"];
    await page.goto(path);
    if (width < 1024) await page.tap(".toggle");
    await page.click('#nav [href="/' + hash + '"]');
    await checkArrival(page, hash);
    console.log(width, "workflow modes, top link and cross-page navigation OK");
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
