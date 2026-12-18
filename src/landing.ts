import { html } from "hono/html";
import { i, tag, talk, copy, faq, type Icon } from "./common";
import { turns, workflows, recipes, needs, types } from "./data";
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
const hero = (s: Site, actions: unknown) =>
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
        ${s.instagram ? html`<a class="creator" href="${s.instagram}" target="_blank" rel="noopener">${instagram} <strong>@${s.instagram.split("/").filter(Boolean).pop()}</strong> ${i("ArrowUpRight", 18)}</a>` : ""}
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
                ${!n ? html`<button id="watch" aria-haspopup="dialog" aria-controls="booking" aria-label="Play WhatsApp booking demo" title="Play WhatsApp demo">${i("Play", 19)}</button>` : html`<a href="/journal/${slug}" aria-label="Read the guide" title="Read the guide">${i("ArrowUpRight")}</a>`}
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
const instagram = html`<svg
  viewBox="0 0 24 24"
  width="21"
  height="21"
  fill="none"
  stroke="currentColor"
  stroke-width="2.2"
  aria-hidden="true"
>
  <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
  <circle cx="12" cy="12" r="4.5" />
  <circle cx="18" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
</svg>`;
const samples = [
  [
    "A guest asks for a table for four",
    "A table booked for 8 PM",
    "Table for 4 · 8 PM",
  ],
  [
    "A buyer picks Friday at 11 AM",
    "A viewing on your calendar",
    "Visit · Friday, 11 AM",
  ],
  [
    "Two shirts at ₹600 plus ₹50 delivery",
    "An invoice totalling ₹1,250",
    "Invoice · ₹1,250",
  ],
  [
    "A list of dishes with prices",
    "A breakfast menu guests can scan",
    "Breakfast menu",
  ],
  [
    "A question about a yellow sweater",
    "A reply with the sizes in stock",
    "Size M · In stock",
  ],
  [
    "A request for Monday yoga",
    "A new row on the trial class list",
    "Monday yoga · 7 AM",
  ],
  [
    "A product page for running shoes",
    "A button to ask about a fitting",
    "Ask about a fitting",
  ],
  [
    "A question about parking",
    "A follow-up with the verified answer",
    "1 parking space included",
  ],
  [
    "A test enquiry from your phone",
    "A checklist of form and email issues",
    "Delivery checked",
  ],
];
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
const nodeIcons: Icon[][] = [
  ["MessagesSquare", "Calendar", "CalendarCheck"],
  ["User", "Search", "Calendar"],
  ["ShoppingBag", "ReceiptText", "FileText"],
  ["Utensils", "Globe", "QrCode"],
  ["MessagesSquare", "ShoppingBag", "Send"],
  ["FileText", "Clipboard", "ListChecks"],
  ["Monitor", "MousePointerClick", "wa"],
  ["MapPin", "NotebookPen", "Send"],
  ["FileText", "Search", "ListChecks"],
];
function flow(k: number) {
  return html`<div class="flow gridpaper">
    ${recipes[k][5].split("|").map((node, j) => html`<div style="--j:${j}"><span>${i(nodeIcons[k][j], 25)}</span>${node}</div>`)}
  </div>`;
}
const steps = [
  [
    "A buyer opens your booking link.",
    "The calendar shows free times.",
    "The visit goes into your diary.",
  ],
  [
    "A guest asks for a table for four.",
    "Check the diary for a free table.",
    "Send a time and a confirmation.",
  ],
  [
    "A customer asks about a size.",
    "Look up the latest stock count.",
    "Reply with available options.",
  ],
  [
    "A new student picks a class.",
    "The form saves their details.",
    "The coach sees a new sign-up.",
  ],
  [
    "Add prices and quantities.",
    "Multiply each line and add fees.",
    "Share the itemised bill.",
  ],
];
const services = [
  "Websites",
  "AI Automation",
  "AI Assistants",
  "Business Software",
  "Digital Identity and Support",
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
const questions = [
  [
    "Do I need to know coding?",
    "No. The guides walk you through each screen. I can handle any code your business needs.",
  ],
  [
    "What do I need to start?",
    "Bring one task you repeat, an example and the tools you already use. Leave customer details out.",
  ],
  [
    "Is it free?",
    "The guides and prompts are free. Custom builds are paid, and some tools have their own fees.",
  ],
  [
    "Can you set it up for me?",
    "Yes. Message me with the task and I’ll suggest a setup and a price.",
  ],
  [
    "How long does a setup take?",
    "A saved reply can take minutes. A full website or booking system takes longer. I’ll give you a timeline after reviewing the work.",
  ],
];
export function landing(s: Site, url: string, key: string, guides: unknown) {
  const actions = html`<div class="actions">
    ${talk(s)}<a class="btn light" href="/journal"
      >${i("BookOpen", 21)} Read the free guides</a
    >
  </div>`;
  return html`${hero(s, actions)}
    <div class="band">
      <div class="wrap">
        ${["Websites", "AI Automation", "Business Software", "Free Guides"].map((a, k) => html`${k ? i("Sparkle", 22) : ""}<a href="${k === 3 ? "/journal" : "#services"}">${i((["CodeXml", "Workflow", "PanelsTopLeft", "BookOpen"] as const)[k], 30)}${a}</a>`)}
      </div>
    </div>
    <section id="transformation">
      <div class="wrap">
        ${tag("02", "Transformation")}
        <h2>From manual to <em>automatic.</em></h2>
        <div class="grid">${compare(url)}</div>
      </div>
    </section>
    <section id="library">
      <div class="wrap">
        ${tag("03", "Automation library")}
        <h2>Find a task to <em>automate.</em></h2>
        <div class="pills" id="filters">
          ${["All", "Real estate", "Restaurant", "Clothing", "Gym", "Software", "Websites"].map((a, k) => html`<button data-filter="${a}" aria-pressed="${String(k === 0)}">${a} <small>${recipes.filter((r) => !k || r[1] === a).length}</small></button>`)}
        </div>
        <div class="grid" id="cards">
          ${recipes.map(
            ([slug, cat, name, , , , , , , prompt], k) =>
              html`<article class="card lib" data-cat="${cat}">
                <a
                  class="libArt"
                  href="/journal/${slug}"
                  aria-label="Open ${name} guide"
                >
                  <img
                    src="/art/${slug}.webp"
                    width="504"
                    height="332"
                    loading="lazy"
                    alt=""
                  />
                  <small class="chip">${cat}</small>
                  <span class="ticket"
                    >${i(nodeIcons[k][2], 17)} ${samples[k][2]}</span
                  >
                </a>
                <div class="pad">
                  <h3>${name}</h3>
                  <dl>
                    <dt>You give</dt>
                    <dd>${samples[k][0]}</dd>
                    <dt>You get</dt>
                    <dd>${samples[k][1]}</dd>
                  </dl>
                  ${flow(k)}
                  <div class="actions">
                    <a class="btn" href="/journal/${slug}"
                      >Open the guide ${i("ArrowUpRight", 16)}</a
                    >${copy(prompt)}
                  </div>
                </div>
              </article>`,
          )}
        </div>
      </div>
    </section>
    <section id="workflows">
      <div class="wrap">
        ${tag("04", "Live workflows")}
        <h2>See how it <em>works.</em></h2>
        <div class="pills" role="tablist" aria-label="Business workflows">
          ${workflows.map(([n], k) => html`<button role="tab" id="tab${k}" aria-controls="wf${k}" aria-selected="${String(!k)}">${n}</button>`)}
        </div>
        <div aria-live="polite">
          ${workflows.map(
            ([, n, b, a], k) =>
              html`<div
                class="card"
                id="wf${k}"
                role="tabpanel"
                aria-labelledby="tab${k}"
                ${k ? "hidden" : ""}
              >
                ${flow(n)}
                <ol class="walk">
                  ${steps[k].map((text, idx) => html`<li><b>0${idx + 1}</b>${text}</li>`)}
                </ol>
                <div class="split">
                  <div>
                    <b>Before: manual</b>
                    <p>${b}</p>
                  </div>
                  <div>
                    <b>After: automatic</b>
                    <p>${a}</p>
                  </div>
                </div>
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
            (n, k) =>
              html`<article class="card">
                <div class="visual gridpaper">${visuals[k]}</div>
                <div class="pad">
                  <h3>${n}</h3>
                  <p>
                    ${["Give visitors a clear path to enquire.", "Let artificial intelligence (AI) handle routine replies.", "Answer questions from your business information.", "Turn sales records into bills and reports.", "Make your business easier to find and contact."][k]}
                  </p>
                  <a
                    class="btn"
                    href="${wa(s, "Hi, I’d like to ask about " + n + ".")}"
                    >Ask about this ${i("ArrowUpRight")}</a
                  >
                </div>
              </article>`,
          )}
        </div>
      </div>
    </section>
    <section class="yellow" id="about">
      <div class="wrap duo">
        <div>
          ${tag("06", "About")}
          <h2>Hi, I'm <em>${s.owner}.</em></h2>
          <b>${s.owner} | ${s.role}.</b>
          <p>
            I build websites, AI automations, and small business software. I
            also write free, step-by-step guides so business owners and
            beginners can set things up themselves, in plain language.
          </p>
          <div class="words">
            ${["Listen.", "Build.", "Automate.", "Explain."].map((w) => html`<strong>${w}</strong>`)}
          </div>
        </div>
        <figure class="card studio">
          <img
            src="/art/studio.webp"
            width="960"
            height="640"
            alt="Illustrated workspace with a code editor, a laptop, and a notebook of website sketches"
            loading="lazy"
          />
          <figcaption>
            ${i("CodeXml")} From an idea to a working website
          </figcaption>
        </figure>
      </div>
    </section>
    <section id="guides">
      <div class="wrap">
        ${tag("07", "Free guides")}
        <h2>Learn by <em>building.</em></h2>
        ${guides}
        <div class="actions">
          <a class="btn" href="/journal">All guides →</a
          ><a class="btn light" href="/resources"
            >See the prompts ${i("ArrowUpRight")}</a
          >
        </div>
      </div>
    </section>
    <section id="faq">
      <div class="wrap duo">
        <div>
          ${tag("08", "FAQ")}
          <h2>Good <em>questions.</em></h2>
        </div>
        <div>${questions.map(([q, a]) => faq(q, a))}</div>
      </div>
    </section>
    <section id="contact">
      <div class="wrap duo">
        <div>
          ${tag("09", "Contact")}
          <h2>Let's <em>turn it on.</em></h2>
          <p>Tell me what takes up your time. We’ll start there.</p>
          ${talk(s)}
          <p>${phone(s)}</p>
          <div class="reach">
            ${s.email ? html`<a href="mailto:${s.email}">${i("Mail")}${s.email}</a>` : ""}${s.instagram ? html`<a href="${s.instagram}">${instagram} Instagram ${i("ArrowUpRight", 17)}</a>` : ""}
          </div>
          <img
            class="contactArt"
            alt=""
            loading="lazy"
            src="/art/connect.webp"
            width="760"
            height="500"
          />
        </div>
        <form class="card pad" method="post" action="/api/enquiry" novalidate>
          <h3>Send an enquiry</h3>
          ${[
            ["name", "Name"],
            ["contact", "Phone or email"],
            ["business", "Business name"],
            ["type", "Business type"],
            ["need", "What you need"],
            ["budget", "Budget (optional)"],
            ["timeline", "Timeline (optional)"],
            ["message", "Message (optional)"],
          ].map(
            ([name, label], k) =>
              html`<div class="field">
                <label for="${name === "contact" ? "replyTo" : name}"
                  >${label}</label
                >${
                  k === 3
                    ? html`<select
                        id="type"
                        name="type"
                        required
                        aria-describedby="errtype"
                      >
                        <option value="">Select a business</option>
                        ${types.map((t) => html`<option>${t}</option>`)}
                      </select>`
                    : k === 4
                      ? html`<div
                          class="checks"
                          role="group"
                          aria-label="What you need"
                        >
                          ${needs.map((v, j) => html`<label><input ${!j ? "id=need" : ""} type="checkbox" name="need" value="${v}" aria-describedby="errneed" />${v}</label>`)}
                        </div>`
                      : k === 7
                        ? html`<textarea
                            id="message"
                            name="message"
                            maxlength="500"
                            aria-describedby="errmessage"
                          ></textarea>`
                        : html`<input
                            name="${name}"
                            id="${name === "contact" ? "replyTo" : name}"
                            maxlength="150"
                            aria-describedby="err${name}"
                            ${k < 3 ? "required" : ""}
                          />`
                }<span class="error" id="err${name}"></span>
              </div>`,
          )}
          ${
            key
              ? html`<div
                    class="cf-turnstile"
                    data-sitekey="${key}"
                    data-size="flexible"
                  ></div>
                  <script
                    defer
                    src="https://challenges.cloudflare.com/turnstile/v0/api.js"
                  ></script>`
              : ""
          }
          <button class="btn" type="submit">
            Send enquiry ${i("Send", 17)}
          </button>
          <p id="feedback" role="status"></p>
          <a hidden id="fallback" class="btn" href="${wa(s)}"
            >Send on WhatsApp</a
          >
        </form>
      </div>
    </section>`;
}
