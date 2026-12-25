import { html } from "hono/html";
import { i, instagramIcon, youtubeIcon, tag, talk, faq, type Icon } from "./common";
import { turns, workflows, needs, types } from "./data";
import { wa, phone, type Site } from "../site.config";
import QR from "qrcode";
const demo = html`<div class="demo">
  <div class="live"><b></b> Live demo</div>
  <div class="mobile">
    <div class="screen">
      <div class="status">
        9:41
        <span></span>${i("Signal", 15)}${i("Wifi", 15)}${i("BatteryFull", 17)}
      </div>
      <div class="chathead">
        <div>${i("Utensils", 18)}</div>
        <strong>Table booking<small>online</small></strong
        >${i("Video", 18)}${i("Phone", 16)}
      </div>
      <div class="chat">
        <small>Today</small>
        ${["Do you have a table for 4 tonight?", "Yes! We have a table at 8 PM. Shall I book it?", "Yes, please!", "Booked! See you at 8 PM."].map((m, k) => html`<div class="bubble" data-message="${k}">${k === 1 ? html`<b>${i("Zap", 12)} Auto-reply</b>` : k === 3 ? html`<b>${i("CalendarCheck", 14)} Booking confirmed</b>` : ""}${m}<span>6:0${k > 1 ? "3" : "2"} PM ${k % 2 ? i("CheckCheck", 13) : ""}</span></div>`)}
      </div>
      <div class="chatfoot">
        ${i("Plus")}
        <div>${i("Smile", 15)}</div>
        ${i("Camera", 18)}${i("Mic", 17)}
      </div>
    </div>
  </div>
  <div class="lead" data-message="4">
    <div>${i("CalendarCheck", 24)}</div>
    <div>Lead tagged<strong>Table for 4 · 8 PM</strong></div>
    <b>${i("Check", 14)} Booked</b>
  </div>
  <button id="play" aria-label="Pause demo">
    ${i("Pause", 16)}${i("Play", 16)}</button
  ><span class="sr" id="announce" aria-live="polite"></span>
</div>`;
const badges: Icon[] = ["Phone", "ReceiptText", "QrCode", "ListChecks"];
const Dial = html`<div class="dial">
  <div class="dialplate">
    <svg class="ticks" viewBox="-170 -170 340 340" aria-hidden="true">
      ${Array.from({ length: 72 }, (_, k) => html`<path transform="rotate(${k * 5})" d="M0 -126V-${k % 3 ? 137 : 146}" stroke="currentColor" stroke-linecap="round" stroke-width="${k % 3 ? 2.6 : 4}" />`)}
    </svg>
  </div>
  <div
    id="knob"
    tabindex="0"
    role="slider"
    aria-label="Turn the dial"
    aria-valuemin="1"
    aria-valuemax="4"
    aria-valuenow="1"
    aria-valuetext="${turns[0].join(" → ")}"
  >
    <svg viewBox="-110 -110 220 220" aria-hidden="true">
      <defs>
        <linearGradient id="gold" x1="0" y1="0" x2="0.85" y2="1">
          <stop stop-color="#fff391" />
          <stop offset=".45" stop-color="#ffdb20" />
          <stop offset="1" stop-color="#ffb000" />
        </linearGradient>
      </defs>
      <circle r="107" fill="#cc8100" stroke="#171510" stroke-width="5" />
      <circle
        r="101"
        cy="-5"
        fill="url(#gold)"
        stroke="#171510"
        stroke-width="4"
      />
      <circle r="92" cy="-5" fill="none" stroke="#ffed89" stroke-width="3" />
      <path
        class="needle"
        d="M0 -99V-62"
        stroke="#171510"
        stroke-width="15"
        stroke-linecap="round"
      />
      <circle cy="-5" r="43" fill="#171510" />
      <path fill="#ffd21f" d="M5-33 -24 1H-3L-9 24 23-13H4L12-33Z" />
    </svg>
  </div>
  ${turns.map((t, n) => html`<button class="stop" data-n="${n}" aria-label="${t.join(" to ")}" aria-pressed="${String(!n)}" style="--angle:${n * 90 - 135}deg"><span>${i(badges[n])}</span></button>`)}
</div>`;
const scenarios = [
  [
    "WhatsApp",
    "Table for 4 tonight?",
    "Booking confirmed",
    "Table for 4 · 8:00 PM",
    "CalendarCheck",
    "table",
  ],
  [
    "Billing",
    "2 shirts + delivery",
    "Invoice ready",
    "₹1,250 · 2 items",
    "ReceiptText",
    "bill",
  ],
  [
    "Café menu",
    "Can I see the menu?",
    "Menu opened",
    "Breakfast · 3 dishes",
    "QrCode",
    "menu",
  ],
  [
    "Free guides",
    "Where do I start?",
    "First build complete",
    "WhatsApp button added",
    "ListChecks",
    "site",
  ],
] as const;
const hero = (s: Site, actions: unknown, slugs: string[]) =>
  html`<section id="hero">
    <div class="wrap hero">
      <div class="intro">
        <div class="hello">
          <svg aria-hidden="true" viewBox="0 0 40 38">
            <path
              d="M4 29l18 2M9 12l15 10M25 3l7 13"
              stroke="currentColor"
              stroke-width="4"
              stroke-linecap="round"
            /></svg
          >Hey, I'm ${s.owner}!
        </div>
        <h1>
          Turn your <em>business.</em><br />Turn your
          <em class="marked"
            >skills.<svg
              viewBox="0 0 210 27"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M1 8 Q91 -1 208 3L201 9 210 17 Q83 13 4 27L9 18Z"
                fill="currentColor"
              /></svg
          ></em>
        </h1>
        <p>
          I build <b>websites, AI automations,</b> and <b>software</b> for local
          businesses. Want to build it yourself? Start with my free step-by-step
          guides.
        </p>
        ${actions}
        ${s.instagram ? html`<a class="creator" href="${s.instagram}" target="_blank" rel="noopener">${instagramIcon} <strong>@${s.instagram.split("/").filter(Boolean).pop()}</strong> ${i("ArrowUpRight", 18)}</a>` : ""}
      </div>
      <div class="stage">
        <div class="sunburst"></div>
        <svg
          class="accents"
          viewBox="0 0 600 532"
          fill="#ffd321"
          stroke="currentColor"
          stroke-linejoin="round"
          stroke-linecap="round"
          stroke-width="3.5"
          aria-hidden="true"
        >
          <path d="M534 52q3 27 25 29-22 4-25 30-3-26-26-30 23-2 26-29Z" />
          <path d="M565 42q2 13 13 15-11 2-13 15-2-13-13-15 11-2 13-15Z" />
          <path d="M94 63q3 22 20 23-17 3-20 24-2-21-20-24 18-1 20-23Z" />
          <path d="M518 152l29-15m-23 31 42-6m-36 23 22 4" stroke-width="5" />
        </svg>
        <img
          class="artist"
          src="/art/turner.webp"
          srcset="/art/turner-sm.webp 550w, /art/turner.webp 1060w"
          sizes="(max-width:740px) 75vw, 37vw"
          width="1060"
          height="1060"
          alt="Illustration of a developer in a black hoodie working on a laptop"
          fetchpriority="high"
        />
        <div class="hint">
          Turn the dial
          <svg
            viewBox="0 0 90 72"
            fill="none"
            stroke="currentColor"
            stroke-width="3.2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path
              d="M4 4Q57 1 52 23C47 42 22 22 44 18Q79 12 76 64M64 52l12 13 10-16"
            />
          </svg>
        </div>
        ${Dial}
        ${scenarios.map(
          ([type, request, result, detail, icon, slug], n) =>
            html`<div class="scene" ${n ? "hidden" : ""}>
              <div class="request">
                ${i(n ? badges[n] : "wa", 24)}
                <div><b>${type}</b>${request}</div>
              </div>
              <div class="confirmed">
                <span>${i(icon, 23)}</span>
                <div><b>${result}</b>${detail}</div>
              </div>
              <div class="readout">
                <span>${turns[n][0]}</span>${i("ArrowRight", 20)}<strong
                  >${turns[n][1]}</strong
                >
                ${!n ? html`<button id="watch" aria-haspopup="dialog" aria-controls="booking" aria-label="Play WhatsApp booking demo" title="Play WhatsApp demo">${i("Play", 19)}</button>` : html`<a href="${slugs.includes(slug) ? "/blog/" + slug : "/blog"}" aria-label="Read the guide" title="Read the guide">${i("ArrowUpRight")}</a>`}
              </div>
            </div>`,
        )}
        <span class="sr" id="dialstate" aria-live="polite"></span>
      </div>
    </div>
    <dialog id="booking" aria-label="Live WhatsApp table booking example">
      <button id="dismiss" aria-label="Close demo">${i("X")}</button>${demo}
    </dialog>
  </section>`;
function compare(url: string) {
  const qr = QR.create(url + "/menu", { errorCorrectionLevel: "M" }).modules;
  const code = html`<svg
    viewBox="-4 -4 ${qr.size + 8} ${qr.size + 8}"
    width="102"
    aria-label="Scan to see an example menu"
  >
    <path
      d="${Array.from(qr.data, (v, k) => (v ? "M" + (k % qr.size) + " " + Math.floor(k / qr.size) + "h1v1h-1Z" : "")).join("")}"
    />
  </svg>`;
  return [
    [
      html`<b>Recents</b
        >${["6:02", "6:14", "7:20"].map((t) => html`<span>${i("Phone", 14)} Missed ${t}</span>`)}`,
      html`<b>${i("CalendarCheck", 18)} Today</b
        >${["7:30", "8:00", "8:30"].map((t) => html`<span>${i("Check", 16)} ${t} PM</span>`)}`,
    ],
    [
      html`<b>Bill #12</b>2 × 150<br />1 × 80
        <hr />
        ₹ 380`,
      html`<b>INVOICE #12</b><span>Items × 2　300</span
        ><span>Item × 1　 80</span><b>Total　₹380</b>`,
    ],
    [
      html`<b>✦ MENU ✦</b>Chai ..... 40<br />Dosa ... 120<br />Idli ...... 80`,
      html`<b>Scan menu</b><a href="/menu">${code}</a>`,
    ],
  ].map(
    ([a, b], k) =>
      html`<div class="card">
        <div class="compare gridpaper">
          <div class="sample s${k}">${a}</div>
          ${i("ArrowRight", 27)}
          <div class="sample">${b}</div>
        </div>
        <div class="result">
          ${turns[k][0]}${i("ArrowRight", 18)}<b>${turns[k][1]}</b>
        </div>
      </div>`,
  );
}
// The sample data stays the same across modes so visitors can compare the steps.
const samples = {
  booking: [
    html`<span class="flowMessage">Table for 4 at 8 PM?</span>`,
    html`<span class="options"><b>Open slot ✓</b> <span>Waitlist</span></span>`,
    html`<span class="ticket"><b>Table 07</b>8 PM · 4 seats</span>`,
    html`<span class="flowMessage"
      >Table 07 confirmed for 8 PM! ${i("CheckCheck", 16)}</span
    >`,
  ],
  stock: [
    html`<span class="flowMessage">Blue shirt in size M?</span>`,
    html`<span class="options"><b>Blue</b><b>Size M</b></span>`,
    html`<span class="ticket">Size M · 3 left</span>`,
    html`<span class="flowMessage">Yes, we have 3 left in blue.</span>`,
  ],
  billing: [
    html`<b>2 × ₹600</b>`,
    html`<span class="formula">₹1,200 + ₹50 fee</span>`,
    html`<span class="ledger"
      ><span>Row 13 <b>₹850</b></span
      ><span>Row 14 <b>₹1,250</b></span></span
    >`,
    html`<span class="total">#014 <b>₹1,250</b></span>`,
  ],
  visit: [
    html`<span class="ticket"><b>Flat 4B</b>Friday</span>`,
    html`<span class="options"
      ><span>10 AM</span><b>11 AM ✓</b><span>4 PM</span></span
    >`,
    html`<span class="calendarSlot"><b>Fri · 11 AM</b>30 min</span>`,
    html`<span class="ticket">${i("CheckCheck", 16)} Invite sent</span>`,
  ],
  signup: [
    html`<span class="ledger"
      ><span>Name <b>Mira</b></span
      ><span>Class <b>Mon · Yoga</b></span></span
    >`,
    html`<span class="capacity"
      ><meter min="0" max="20" value="18" aria-label="Seats filled"></meter
      >18/20 filled · 2 open</span
    >`,
    html`<span class="ticket">#19 · Mira ✓</span>`,
    html`<span class="flowMessage">Mira joined · 1 seat left</span>`,
  ],
};
function flow(k: number, mode: "n8n" | "native") {
  const {
    name,
    layout,
    [mode]: { before, after, steps },
  } = workflows[k];
  const native = mode === "native";
  return html`<div class="canvasBar">
      <strong
        >${i("Workflow")} ${name} ·
        ${native ? "Without n8n" : "With n8n"}</strong
      >
      <small
        >${native ? "Built-in tools · ₹0 automation fee" : "Webhook · Automatic retries"}</small
      >
      <button type="button" class="btn simulate">
        ${i("Play", 16)}<span>Simulate flow</span>
      </button>
    </div>
    <div class="canvas ${layout}">
      ${steps.map(
        ([icon, label, detail], j) =>
          html` ${j ? html`<span class="wire" aria-hidden="true"></span>` : ""}
            <button type="button" class="node" data-detail="${detail}">
              <small>0${j + 1}</small>
              <strong>${i(icon, 23)} ${label}</strong>
              ${samples[layout][j]}
            </button>`,
      )}
    </div>
    <div class="runStatus" role="status" aria-atomic="true">
      <b>Flow ready</b
      ><span>Select a step to inspect it or use the play button above.</span>
    </div>
    <div class="split">
      <div>
        <b>Before</b> <small>${before[0]}</small>
        <p>${before[1]}</p>
      </div>
      <div>
        <b>After</b> <small>${after[0]}</small>
        <p>${after[1]}</p>
      </div>
    </div>`;
}
const services = [
  ["websites", "Websites"],
  ["ai-automation", "AI Automation"],
  ["ai-assistants", "AI Assistants"],
  ["business-software", "Business Software"],
  ["digital-identity", "Digital Identity & Support"],
];
const visuals = [
  html`<div class="sample preview">
    <img
      loading="lazy"
      alt=""
      src="/art/table.webp"
      width="144"
      height="80"
    /><b>Corner Café</b>Fresh coffee daily<span
      >Enquire now ${i("ArrowUpRight", 15)}</span
    >
  </div>`,
  html`<b>${i("wa")} Studio bookings</b>
    <div class="bubble">Can I book a class?</div>
    <div class="bubble">
      <b>${i("Zap", 14)} Auto-reply</b>Pick a time on our calendar ↓
    </div>
    <b>${i("CalendarCheck")} Choose a class</b>`,
  html`<b>${i("FileText", 18)} Shop info · Mon–Sat</b>
    <div class="bubble">Are you open Sunday?</div>
    <div class="bubble">We’re closed on Sunday. See you on Monday!</div>`,
  html`<div class="sample invoice">
    <b>INVOICE <small>#014</small></b
    ><span>2 × Shirts <strong>₹1,200</strong></span
    ><span>Delivery <strong>₹50</strong></span
    ><b>Total <strong>₹1,250</strong></b>
  </div>`,
  html`<div class="sample invoice">
    <b>${i("MapPin")} Google Business</b
    >${["Address", "Hours", "Website"].map((v) => html`<span>${v}${i("Check")}</span>`)}
  </div>`,
];
const deliverables = [
  ["Mobile-first design", "Search essentials", "WhatsApp enquiries"],
  ["With or without n8n", "Lead routing", "Follow-up alerts"],
  ["Verified answers", "Human handoff"],
  ["D1 or Sheets backend", "Custom reports", "Invoicing"],
  ["Business profile", "Domain & email", "Ongoing support"],
];
export const questions = [
  [
    "Do I need coding skills?",
    "Start with a saved reply or a form. The guides explain each step, and I can handle custom code when you need it.",
  ],
  [
    "Where do I find the free guides?",
    "Open the Blog and choose How to Setup to read a post. Open Guide gives you the PDF or a plain text copy to save for later.",
  ],
  [
    "Should I use n8n?",
    "Choose With n8n to connect several apps and retry failed steps. Without n8n uses built-in tools or a small script, which often suits a single task.",
  ],
  [
    "Can you build this for my business?",
    "Yes. Send one example of the task and the tools you use. I’ll suggest a setup and quote before work starts.",
  ],
  [
    "How long will it take?",
    "A saved reply can take minutes. For a custom site or automation, I’ll confirm a timeline after we agree on the features and integrations.",
  ],
  [
    "What costs extra?",
    "Custom builds are paid work. Hosting, messaging and AI providers may charge separately. We’ll check those costs together.",
  ],
  [
    "Can I do the setups on my phone?",
    "You can try prompts, save WhatsApp replies and test links on a phone. Use a laptop for the Claude desktop app or to connect and debug an n8n workflow.",
  ],
  [
    "Can I use the prompts in ChatGPT, Claude or Gemini?",
    "Yes. Replace the words in brackets with your own example, then paste the prompt into your preferred chat. Check the output before you send it to a customer.",
  ],
  [
    "Will I own my website, n8n workflows and customer data?",
    "We can build in accounts you control. Before we start, we’ll agree on the files, workflow exports and data you’ll receive, plus any third-party licence terms.",
  ],
  [
    "Can I get support or updates after launch?",
    "Yes. Tell me which parts you want me to maintain. We’ll agree on the support period, what it covers and the cost of future changes before launch.",
  ],
];
export function landing(
  s: Site,
  url: string,
  key: string,
  guides: unknown,
  slugs: string[],
) {
  const actions = html`<div class="actions">
    ${talk(s)}<a class="btn light" href="/blog"
      >${i("BookOpen", 21)} Read the free guides</a
    >
  </div>`;
  return html`${hero(s, actions, slugs)}
    <div class="band">
      <div class="wrap">
        ${([
          ["Websites", "CodeXml", "#websites"],
          ["AI Automation", "Workflow", "#workflows"],
          ["Business Software", "PanelsTopLeft", "#business-software"],
          ["Free Guides", "BookOpen", "#guides"],
        ] as const).map(([name, icon, href], k) => html`${k ? i("Sparkle", 22) : ""}<a href="${href}">${i(icon, 30)}${name}</a>`)}
      </div>
    </div>
    <section id="transformation">
      <div class="wrap">
        ${tag("02", "Transformation")}
        <h2>From manual to <em>automatic.</em></h2>
        <div class="grid">${compare(url)}</div>
      </div>
    </section>
    <section id="guides">
      <span id="library" aria-hidden="true"></span>
      <div class="wrap">
        ${tag("03", "Guides")}
        <h2>Learn by <em>building.</em></h2>
        ${guides}
        <div class="actions">
          <a class="btn" href="/blog">View all in Blog →</a>
        </div>
      </div>
    </section>
    <section id="workflows">
      <div class="wrap">
        ${tag("04", "Workflow demos")}
        <h2>See how it <em>works.</em></h2>
        <fieldset class="modes">
          <legend class="sr">Workflow mode</legend>
          <label
            ><input type="radio" name="mode" value="n8n" checked /><span
              >With n8n</span
            ></label
          >
          <label
            ><input type="radio" name="mode" value="native" /><span
              >Without n8n</span
            ></label
          >
        </fieldset>
        <div class="pills" role="tablist" aria-label="Business workflows">
          ${workflows.map(({ name }, k) => html`<button role="tab" tabindex="${k ? -1 : 0}" id="tab${k}" aria-controls="wf${k}" aria-selected="${String(!k)}">${name}</button>`)}
        </div>
        <div>
          ${workflows.map(
            (_, k) =>
              html`<div
                class="card"
                id="wf${k}"
                role="tabpanel"
                aria-labelledby="tab${k}"
                ${k ? "hidden" : ""}
              >
                <div data-mode="n8n">${flow(k, "n8n")}</div>
                <div data-mode="native" hidden>${flow(k, "native")}</div>
              </div>`,
          )}
        </div>
        <p>
          Concept workflows based on common business tasks. Client results shown
          only with permission.
        </p>
      </div>
    </section>
    <section id="services">
      <div class="wrap">
        ${tag("05", "Services")}
        <h2>Skill-less → <span class="flip">Skillful.</span></h2>
        <div class="services">
          ${services.map(
            ([id, n], k) =>
              html`<article class="card" id="${id}" tabindex="-1">
                <div class="visual gridpaper">${visuals[k]}</div>
                <div class="pad">
                  <h3>${n}</h3>
                  <p>
                    ${["Turn mobile searches into bookings with a fast service page.", "Route each new enquiry to the right person and keep track of follow-ups.", "Answer routine questions from your own catalogue and flag exceptions for staff.", "Record a sale once and use it for both billing and daily reports.", "Keep your hours, contact details and online listings consistent."][k]}
                  </p>
                  <div class="deliverables">
                    ${deliverables[k].map((d) => html`<span>${d}</span>`)}
                  </div>
                  <div class="actions">
                    <a
                      class="btn"
                      href="${wa(s, "Hi, I’d like to ask about " + n + ".")}"
                      >Ask on WhatsApp ↗</a
                    ><a href="#contact" data-need="${needs[k]}">Enquire</a>
                  </div>
                </div>
              </article>`,
          )}
        </div>
      </div>
    </section>
    <section id="faq">
      <div class="wrap">
        <em>before you ask</em>
        <h2>Questions.</h2>
        <div class="questions">${questions.map(([q, a]) => faq(q, a))}</div>
        <a class="faqContact" href="${wa(s)}"
          >Still have questions? Message on WhatsApp →</a
        >
      </div>
    </section>
    <section class="yellow" id="about">
      <div class="wrap duo">
        <div>
          ${tag("07", "About")}
          <h2>Hi, I'm <em>${s.owner}.</em></h2>
          <b>${s.owner} | ${s.role}.</b>
          <p>
            I build fast websites and small-business tools that turn enquiries
            into bookings. I connect apps with n8n or write custom AI
            automations when you don’t need n8n.
          </p>
          <p>
            I share free guides so you can try one task yourself. Start with a
            sample enquiry, test the reply and see what works before you spend
            money on a setup.
          </p>
          <div class="skills">
            <span>Websites &amp; Tools</span><span>n8n &amp; Custom AI</span
            ><span>Free Step-by-Step Guides</span>
          </div>
          <div class="words">
            ${["Listen.", "Build.", "Automate.", "Explain."].map((w) => html`<strong>${w}</strong>`)}
          </div>
          <a class="btn light" href="/#contact">Work with me →</a>
        </div>
        <figure class="card studio">
          ${
            s.featuredReel
              ? html`<video
                  class="loop"
                  aria-label="Featured reel"
                  autoplay
                  muted
                  loop
                  playsinline
                  preload="metadata"
                  disablepictureinpicture
                  poster="${s.featuredReelPoster || "/art/studio.webp"}"
                  data-src="${s.featuredReel}"
                ></video>`
              : html`<img
                  src="/art/studio.webp"
                  width="1020"
                  height="680"
                  alt="Illustrated workspace with a laptop and website sketches"
                  loading="lazy"
                />`
          }
          <figcaption>
            ${instagramIcon}
            ${s.featuredReel ? s.featuredReelCaption || "@your_life_turner · Real automation output" : "@your_life_turner · Inside the studio"}
          </figcaption>
        </figure>
      </div>
    </section>
    <section id="contact">
      <div class="wrap duo">
        <div>
          ${tag("08", "Contact")}
          <h2>Let's <em>turn it on.</em></h2>
          <p>Tell me what takes up your time. We’ll start there.</p>
          ${talk(s)}
          <p>${phone(s)}</p>
          <div class="reach">
            ${s.email ? html`<a href="mailto:${s.email}">${i("Mail")}${s.email}</a>` : ""}${s.instagram ? html`<a href="${s.instagram}" target="_blank" rel="noopener">${instagramIcon} Instagram ${i("ArrowUpRight", 17)}</a>` : ""}${s.youtube ? html`<a href="${s.youtube}" target="_blank" rel="noopener">${youtubeIcon} YouTube ${i("ArrowUpRight", 17)}</a>` : ""}
          </div>
          <img
            class="contactArt"
            alt="Illustration of a phone connecting messages to an automated workflow"
            loading="lazy"
            decoding="async"
            src="/art/connect.webp"
            width="760"
            height="500"
          />
        </div>
        ${enquiryForm(s, key)}
      </div>
    </section>`;
}

export function enquiryForm(s: Site, key: string) {
  return html`<form
    class="card pad"
    method="post"
    action="/api/enquiry"
    novalidate
  >
    <h3>Send an enquiry</h3>
    <div class="hp" aria-hidden="true">
      <label for="website">Website</label>
      <input id="website" name="website" tabindex="-1" autocomplete="off" />
    </div>
    ${[
      ["name", "Name"],
      ["contact", "Phone or WhatsApp (or email)"],
      ["email", "Email (for instant confirmation & reply date)"],
      ["business", "Business name"],
      ["type", "Business type"],
      ["need", "What you need"],
      ["budget", "Budget (optional)"],
      ["timeline", "Timeline (optional)"],
      ["message", "Message (optional)"],
    ].map(
      ([name, label]) =>
        html`<div class="field">
          <label for="${name === "contact" ? "replyTo" : name}">${label}</label
          >${
            name === "type"
              ? html`<select
                  id="type"
                  name="type"
                  required
                  aria-describedby="errtype"
                >
                  <option value="">Select a business</option>
                  ${types.map((t) => html`<option>${t}</option>`)}
                </select>`
              : name === "need"
                ? html`<div
                    class="checks"
                    role="group"
                    aria-label="What you need"
                  >
                    ${needs.map((v, j) => html`<label><input ${!j ? "id=need" : ""} type="checkbox" name="need" value="${v}" aria-describedby="errneed" />${v}</label>`)}
                  </div>`
                : name === "message"
                  ? html`<textarea
                      id="message"
                      name="message"
                      maxlength="500"
                      aria-describedby="errmessage"
                    ></textarea>`
                  : html`<input
                      ${name === "email" ? html`type="email" autocomplete="email"` : ""}
                      name="${name}"
                      id="${name === "contact" ? "replyTo" : name}"
                      maxlength="150"
                      aria-describedby="err${name}"
                      ${["name", "contact", "business"].includes(name) ? "required" : ""}
                    />`
          }<span class="error" id="err${name}"></span>
        </div>`,
    )}
    ${
      key
        ? html`<div
            data-sitekey="${key}"
            data-lazy-turnstile="1"
          ></div>`
        : ""
    }
    <button class="btn" type="submit">Send enquiry ${i("Send", 17)}</button>
    <p id="feedback" role="status"></p>
    <a hidden id="fallback" class="btn" href="${wa(s)}">Send on WhatsApp</a>
  </form>`;
}
