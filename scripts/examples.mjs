import { starter } from "../src/content.ts";
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
mkdirSync("public/examples", { recursive: true });
const samples = [
  [
    "Dinner hours|6 PM – 10 PM|Largest table|6 guests",
    "Shortcut|/table|Reply|What date, time and party size?",
    "Booking diary|8 PM · Table 2|Status|Confirmed for 4",
  ],
  [
    "Available|Friday · 10 AM – 2 PM|Travel time|30 minutes",
    "Appointment title|Two-bedroom flat viewing|Duration|30 minutes",
    "Test booking|Friday · 11 AM|Calendar|11 AM slot reserved",
  ],
  [
    "Item • Quantity • Rate|Shirt • 2 • ₹300|Second row|Scarf • 1 • ₹80",
    "D2    =B2*C2|2 × ₹300 = ₹600|D3    =B3*C3|1 × ₹80 = ₹80",
    "D4    =SUM(D2:D3)|₹600 + ₹80|Invoice total|₹680",
  ],
  [
    "Breakfast|Idli · ₹80|Drinks|Chai · ₹40",
    "General access|Anyone with the link|Role|Viewer",
    "Scan test|Breakfast menu|Guest access|No sign-in required",
  ],
  [
    "Sand • M|3 in stock|Sand • L|Sold out",
    "Question|Do you have sand in large?|Source|Today’s stock list",
    "Draft reply|Large is sold out in sand.|Available option|Medium is in stock.",
  ],
  [
    "Monday · 7 AM|Yoga · 8 places|Friday · 6 PM|Strength · 6 places",
    "Required fields|First name • Contact|Class choice|Monday yoga or Friday strength",
    "Form responses|Trial request • Monday yoga|Status|Awaiting confirmation",
  ],
  [
    "Country code|+91|Format|Country code + number",
    "Chat link|https://wa.me/[digits]|Check|Business name in chat",
    "Button label|Ask about a fitting|Action|Open WhatsApp",
  ],
  [
    "Visitor question|Is parking included?|Owner’s answer|One space included",
    "Tone|Friendly and brief|Fact to include|One parking space",
    "Draft|One space comes with the flat.|Closing|Any other questions?",
  ],
  [
    "Test device|Mobile • private tab|Name|Test enquiry",
    "Required field|Email missing|Expected error|Enter an email address.",
    "Submission|TEST • Received|Check|One record and one email",
  ],
];
const font = readFileSync("dist/archivo-latin-wght-normal.woff2").toString(
  "base64",
);
for (const [k, r] of starter.entries())
  for (let j = -1; j < 3; j++) {
    const title = r.translations.en.title,
      base = "public/examples/" + r.slug + (j < 0 ? "cover" : j);
    let lines = samples[k][j]?.split("|");
    await page.setContent(
      `<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${font})}*{box-sizing:border-box}body{margin:0;padding:70px;background:#ffd21f radial-gradient(#1112 2px,transparent 2px) center/24px 24px;color:#111;font:800 36px A}header,div{display:flex;justify-content:space-between;align-items:center}header{font:700 30px monospace;margin-bottom:50px}strong{background:#111;color:#fff;padding:8px 19px;border-radius:12px}section{background:#fffcf2;border:5px solid;border-radius:22px;box-shadow:12px 14px #111;padding:16px 50px}div{height:148px}div+div{border-top:3px solid}span{font-size:30px;color:#555}h1{font-size:83px;line-height:1.04;letter-spacing:-4px;margin:88px 0 0;max-width:1050px}</style><header><strong>YLT / ${j < 0 ? "GUIDES" : "STEP 0" + (j + 1)}</strong>${j < 0 ? r.category : r.prompt.title}</header>${lines ? `<section><div><span>${lines[0]}</span>${lines[1]}</div><div><span>${lines[2]}</span>${lines[3]}</div></section>` : `<h1>${title}</h1>`}`,
    );
    await page.evaluate(() => document.fonts.ready);
    const data = await page.screenshot({ type: "jpeg", quality: 94 });
    writeFileSync(base + ".jpg", data);
    for (const w of [480, 1200]) {
      const url = await page.evaluate(
        async ([src, w]) => {
          let img = new Image();
          img.src = src;
          await img.decode();
          let c = document.createElement("canvas");
          c.width = w;
          c.height = (w * 630) / 1200;
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          return c.toDataURL("image/webp", 0.91);
        },
        ["data:image/jpeg;base64," + data.toString("base64"), w],
      );
      writeFileSync(
        base + "-" + w + ".webp",
        Buffer.from(url.split(",")[1], "base64"),
      );
    }
  }
await browser.close();
