import { mockTurnstile } from "./turnstile-fixture.mjs";
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
const errors = [];
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
for (let [width, height] of [
  [1440, 900],
  [390, 844],
  [360, 800],
  [768, 1024],
  [1920, 1080],
  [1024, 768],
  [1280, 800],
  [741, 900],
]) {
  const p = await b.newPage({
    viewport: { width, height },
    reducedMotion: "reduce",
  });
  await mockTurnstile(p);
  // Keep layout sweeps independent of analytics traffic. check.mjs loads GTM.
  await p.route("https://www.googletagmanager.com/gtm.js?*", (route) =>
    route.fulfill({ contentType: "application/javascript", body: "" }),
  );

  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  await p.goto("http://localhost:3000");
  await p.evaluate(() => document.fonts.ready);
  if (
    await p
      .locator("footer a")
      .evaluateAll((links) =>
        links.some((link) => link.getBoundingClientRect().height < 44),
      )
  )
    errors.push(["footer tap target", width]);
  const path = "work/shots/" + width + "/";
  mkdirSync(path, { recursive: true });
  for (const el of await p.locator("main>section,footer").all()) {
    const id = (await el.getAttribute("id")) || "footer";
    await el.evaluate((e) => e.scrollIntoView({ block: "start" }));
    await p.waitForTimeout(70);
    const bad = await el.evaluate((e) => [
      e.scrollWidth,
      e.clientWidth,
      [...e.querySelectorAll("*")]
        .filter(
          (x) =>
            x.getBoundingClientRect().right > innerWidth + 1 ||
            x.getBoundingClientRect().left < -1,
        )
        .slice(0, 3)
        .map((x) => x.outerHTML.slice(0, 80)),
    ]);
    if (bad[0] > bad[1] || bad[2].length) errors.push([width, id, bad]);
    if ([1440, 390, 360, 768].includes(width))
      await el.screenshot({ path: path + id + ".png", timeout: 30000 });
  }
  for (const mode of ["With n8n", "Without n8n"]) {
    await p.getByRole("radio", { name: mode, exact: true }).check();
    for (let k = 0; k < 5; k++) {
      await p.click("#tab" + k);
      if (
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth > innerWidth ||
            [
              ...document.querySelectorAll(
                "#workflows .canvas, #workflows .node",
              ),
            ].some((el) => el.scrollWidth > el.clientWidth),
        )
      )
        errors.push(["workflow", mode, k, width]);
    }
  }
  await p.evaluate(async () => {
    for (
      let y = document.documentElement.scrollHeight;
      y > 0;
      y -= innerHeight * 0.8
    ) {
      window.scrollTo(0, y);
      await new Promise(requestAnimationFrame);
    }
    scrollTo(0, 0);
  });
  for (const route of [
    "/privacy-policy",
    "/terms-and-conditions",
    "/about",
    "/contact",
    "/menu",
    "/blog",
    "/blog/claude-video",
    "/blog/first-automation-client",
    "/blog/table",
    "/admin",
  ]) {
    await p.goto("http://localhost:3000" + route);
    if ((await p.locator("#progress").count()) !== 1)
      errors.push(["progress", route, width]);
    await p.evaluate(() => document.fonts.ready);
    if (
      await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    )
      errors.push(["overflow", route, width]);
    if (route === "/privacy-policy" || route === "/terms-and-conditions") {
      for (const selector of [
        ".centeredHead",
        ".legalProse",
        ".proseOpen",
        ".openGrid.twoCol",
      ]) {
        const rect = await p.locator(selector).boundingBox();
        if (
          !rect ||
          Math.abs(rect.x * 2 + rect.width - width) > 1 ||
          Math.abs(rect.width - Math.min(width * 0.9, 840)) > 1
        )
          errors.push(["legal layout", route, width, selector, rect]);
      }
    }
    if ([390, 1440].includes(width)) {
      await p.evaluate(() =>
        Promise.all(
          Array.from(document.images, (img) => {
            img.loading = "eager";
            return img.decode();
          }),
        ),
      );
      await p.screenshot({
        path: path + "page-" + route.split("/").pop() + ".png",
        fullPage: true,
      });
    }
  }
  console.log(width, "done");
  await p.close();
}
await b.close();

if (errors.length) throw Error(JSON.stringify(errors));
