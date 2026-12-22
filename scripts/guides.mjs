import { starter } from "../src/content.ts";
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync } from "node:fs";
import { html } from "hono/html";

const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const page = await browser.newPage();
mkdirSync("public/guides", { recursive: true });
const font = (name) =>
  readFileSync("dist/" + name + "-latin-wght-normal.woff2").toString("base64");
try {
  for (const [k, { slug, title, category, blocks }] of starter.entries()) {
    const steps = blocks.filter((b) => b.type === "bullet");
    const prompts = blocks.filter((b) => b.type === "prompt");
    await page.setContent(
      String(
        html`<!doctype html>
          <html lang="en">
            <head>
              <title>${title}</title>
              <style>
                @font-face {
                  font-family: Display;
                  src: url(data:font/woff2;base64,${font("bricolage-grotesque")});
                  font-weight: 100 900;
                }
                @font-face {
                  font-family: Body;
                  src: url(data:font/woff2;base64,${font("dm-sans")});
                  font-weight: 100 900;
                }
                @page {
                  size: A4;
                  margin: 0;
                }
                * {
                  box-sizing: border-box;
                }
                body {
                  background: #fff9ec;
                  color: #1b1915;
                  font: 17px/1.45 Body;
                  margin: 0;
                  padding: 14mm 16mm;
                }
                header,
                footer {
                  font-weight: 800;
                  display: flex;
                  justify-content: space-between;
                  align-items: center;
                }
                header {
                  background: #ffda22;
                  padding: 11px 16px;
                  border: 2px solid;
                  border-radius: 12px;
                  box-shadow: 4px 4px;
                }
                h1,
                h2 {
                  font-family: Display;
                  font-weight: 800;
                  line-height: 1.05;
                  letter-spacing: -0.035em;
                }
                h1 {
                  font-size: 43px;
                  margin: 34px 0 16px;
                  text-wrap: balance;
                }
                h2 {
                  font-size: 27px;
                  margin: 28px 0 12px;
                }
                p,
                ol {
                  margin: 0 0 12px;
                }
                ol {
                  padding-left: 26px;
                }
                li {
                  padding-left: 6px;
                  margin-bottom: 10px;
                }
                li::marker {
                  color: #cf3927;
                  font-weight: 900;
                }
                .prompt {
                  border-left: 4px solid #cf3927;
                  padding-left: 15px;
                  font-weight: 600;
                }
                footer {
                  position: fixed;
                  bottom: 12mm;
                  left: 16mm;
                  right: 16mm;
                  border-top: 2px solid;
                  padding-top: 12px;
                  font-size: 14px;
                }
              </style>
            </head>
            <body>
              <header>
                <span>YOUR LIFE TURNER</span
                ><span>GUIDE 0${k + 1} &nbsp; / &nbsp; ${category}</span>
              </header>
              <h1>${title}</h1>
              <p>${blocks.find((b) => b.type === "paragraph").text}</p>
              <h2>${blocks.find((b) => b.type === "heading").text}</h2>
              <ol>
                ${steps.map((b) => html`<li>${b.text}</li>`)}
              </ol>
              <h2>
                ${prompts.length > 1 ? "Two prompts to try" : "Try this prompt"}
              </h2>
              <p>
                Replace the words in brackets with your example before pasting
                into your AI chat.
              </p>
              ${prompts.map((b) => html`<p class="prompt">${b.text}</p>`)}
              <footer>
                <span>Ratty Ram</span><span>@your_life_turner</span>
              </footer>
            </body>
          </html>`,
      ),
    );
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({
      path: "public/guides/" + slug + ".pdf",
      printBackground: true,
      preferCSSPageSize: true,
    });
  }
} finally {
  await browser.close();
}
