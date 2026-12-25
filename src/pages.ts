import { html } from "hono/html";
import { i, instagramIcon, youtubeIcon, tag, talk } from "./common";
import { phone, type Site } from "../site.config";

const updatedDate = "25 December 2026";

export function aboutPage(s: Site) {
  const igHandle = s.instagram
    ? "@" + s.instagram.split("/").filter(Boolean).pop()
    : "@your_life_turner";
  return html`<section class="legalPage">
    <div class="wrap">
      <div class="meta">YLT / About Us</div>
      <h1 class="title">
        Practical websites &amp; <em>AI automation</em> built for real Indian
        businesses.
      </h1>
      <div class="aboutGrid">
        <div class="card pad">
          ${tag("01", "Founder")}
          <h2>Hi, I’m ${s.owner}.</h2>
          <p>
            <strong>${s.name}</strong> helps local businesses across
            ${s.location || "India"} move from manual phone calls, paper bills,
            and repetitive WhatsApp replies to fast, automated digital systems.
          </p>
          <p>
            I work directly with restaurants, cafés, clinics, real estate teams,
            retail shops, coaching institutes, and studios — designing fast
            mobile-first websites, WhatsApp booking &amp; lead workflows, n8n
            automations, AI assistants grounded in real business data, and
            custom billing or sheet tools.
          </p>
          <p>
            Alongside custom client builds, I share free step-by-step guides and
            short reels so beginners can learn, test a workflow themselves, and
            build confidence before paying for custom engineering.
          </p>
          <div class="actions">
            ${talk(s, "Chat on WhatsApp")}
            <a class="btn light" href="/contact">Send an enquiry →</a>
          </div>
        </div>
        <div class="card pad aboutSide">
          ${tag("02", "How I Work")}
          <ul class="valueList">
            <li>
              <strong>Listen first</strong>
              <span>Map the exact manual task slowing your business down.</span>
            </li>
            <li>
              <strong>Right tool, zero bloat</strong>
              <span
                >Use simple built-in tools or Google Sheets when you don’t need
                paid automation software, and n8n or custom code when scale
                matters.</span
              >
            </li>
            <li>
              <strong>Fast &amp; mobile-first</strong>
              <span
                >Every website is tuned for Indian mobile networks, clean SEO,
                and instant WhatsApp/enquiry conversion.</span
              >
            </li>
            <li>
              <strong>Clear ownership</strong>
              <span
                >Before work begins, we agree on deliverables, accounts,
                third-party costs, and post-launch support.</span
              >
            </li>
          </ul>
          <div class="followRow">
            ${s.instagram ? html`<a class="btn" href="${s.instagram}" target="_blank" rel="noopener">${instagramIcon} Follow ${igHandle}</a>` : ""}
            ${s.youtube ? html`<a class="btn light" href="${s.youtube}" target="_blank" rel="noopener">${youtubeIcon} YouTube</a>` : ""}
          </div>
        </div>
      </div>
      <div class="card pad infoStrip">
        <div>
          <small>Services</small>
          <strong>Websites · WhatsApp &amp; n8n Automation · AI Assistants · Business Software</strong>
        </div>
        <div>
          <small>Location</small>
          <strong>${s.location || "India"} (Remote &amp; Online Delivery)</strong>
        </div>
        <div>
          <small>Free Learning</small>
          <strong><a href="/blog">Browse free step-by-step guides →</a></strong>
        </div>
      </div>
    </div>
  </section>`;
}

export function contactPage(s: Site, form: unknown) {
  const igHandle = s.instagram
    ? "@" + s.instagram.split("/").filter(Boolean).pop()
    : "@your_life_turner";
  return html`<section class="legalPage" id="contact">
    <div class="wrap duo">
      <div>
        <div class="meta">YLT / Contact Us</div>
        <h1 class="title">Let’s <em>talk.</em></h1>
        <p>
          Need a fast business website, WhatsApp booking automation, n8n
          workflow, or custom AI setup? Send one short example of your task and
          I’ll reply within <strong>1–2 business days</strong>.
        </p>
        <div class="actions">
          ${talk(s, "Message on WhatsApp")}
          <a class="btn light" href="/blog">Read free guides</a>
        </div>
        <div class="contactDetails card pad">
          <div>
            ${i("Phone", 20)}
            <span><small>Phone / WhatsApp</small><strong>${phone(s)}</strong></span>
          </div>
          ${s.email ? html`<div>${i("Mail", 20)}<span><small>Email</small><a href="mailto:${s.email}"><strong>${s.email}</strong></a></span></div>` : ""}
          <div>
            ${i("MapPin", 20)}
            <span><small>Location</small><strong>${s.location || "India"} (Serving pan-India &amp; remote)</strong></span>
          </div>
          <div>
            ${i("Clock", 20)}
            <span><small>Working Days</small><strong>Mon–Fri · Reply within 1–2 business days (IST)</strong></span>
          </div>
        </div>
        <div class="followRow">
          ${s.instagram ? html`<a class="btn" href="${s.instagram}" target="_blank" rel="noopener">${instagramIcon} Instagram ${igHandle}</a>` : ""}
          ${s.youtube ? html`<a class="btn light" href="${s.youtube}" target="_blank" rel="noopener">${youtubeIcon} YouTube</a>` : ""}
        </div>
      </div>
      ${form}
    </div>
  </section>`;
}

export function privacyPage(s: Site) {
  const mail = s.email || "hello@yourlifeturner.in";
  return html`<section class="legalPage">
    <div class="wrap">
      <div class="meta">YLT / Legal · Updated ${updatedDate}</div>
      <h1 class="title">Privacy Policy</h1>
      <article class="card pad legalProse">
        <p>
          <strong>${s.name}</strong> (“we”, “us”, “our”), operated by
          <strong>${s.owner}</strong> in ${s.location || "India"}, respects your
          privacy. This policy explains what information we collect on
          <a href="${s.domain || "https://yourlifeturner.in"}"
            >${(s.domain || "https://yourlifeturner.in").replace(/^https?:\/\//, "")}</a
          >, how we use it, and the choices you have.
        </p>

        <h2>1. Information You Provide</h2>
        <p>
          When you submit our enquiry form or contact us by email or WhatsApp,
          we collect the details you choose to share, such as your name, phone
          number or email address, business name, business type, project
          requirements, optional budget, timeline, and message.
        </p>

        <h2>2. How We Use Your Information</h2>
        <ul>
          <li>To review your enquiry and reply with a suitable approach or quote.</li>
          <li>To send you an enquiry confirmation message and expected reply date (when an email address is provided).</li>
          <li>To protect the site from spam, automated abuse, and security threats.</li>
          <li>To understand which free guides are useful (only if you accept analytics consent).</li>
        </ul>
        <p>
          We <strong>never sell or rent</strong> your personal information to
          third parties.
        </p>

        <h2>3. Third-Party Services We Use</h2>
        <ul>
          <li>
            <strong>Cloudflare (Hosting, Security &amp; Turnstile):</strong> Our
            website runs on Cloudflare Workers and stores enquiry records in
            Cloudflare D1. Cloudflare Turnstile verifies enquiry submissions to
            block bots without intrusive puzzles.
          </li>
          <li>
            <strong>Email Delivery:</strong> Outbound notifications and enquiry
            confirmations may be sent via transactional email services (such as
            Resend) and routed via Cloudflare Email Routing.
          </li>
          <li>
            <strong>Analytics (Consent-Only):</strong> When analytics is enabled
            in consent mode, we only record reading/click metrics (and Google
            Analytics 4 if activated) <strong>after</strong> you click
            <em>Allow</em>. You can clear site storage in your browser anytime to
            withdraw consent.
          </li>
          <li>
            <strong>External Links:</strong> Guides and social links point to
            platforms such as Instagram, YouTube, WhatsApp, or third-party tools
            which follow their own privacy policies.
          </li>
        </ul>

        <h2>4. Cookies &amp; Browser Storage</h2>
        <p>
          Public visitors are not tracked by advertising cookies. If you consent
          to analytics, your browser stores an anonymous preference flag and
          random identifier in <code>localStorage</code>. Essential security
          cookies are strictly reserved for the private owner dashboard
          (<code>/admin</code>).
        </p>

        <h2>5. Data Retention &amp; Security</h2>
        <p>
          All traffic is encrypted over HTTPS. Enquiries are stored securely in
          access-controlled databases protected by strong password hashing and
          two-factor authentication. We retain enquiry records only as long as
          needed to respond, deliver services, or satisfy legal obligations.
        </p>

        <h2>6. Your Rights &amp; Contact</h2>
        <p>
          You may request a copy, correction, or deletion of your enquiry data
          at any time by emailing
          <a href="mailto:${mail}">${mail}</a>.
        </p>
      </article>
    </div>
  </section>`;
}

export function termsPage(s: Site) {
  const mail = s.email || "hello@yourlifeturner.in";
  return html`<section class="legalPage">
    <div class="wrap">
      <div class="meta">YLT / Legal · Updated ${updatedDate}</div>
      <h1 class="title">Terms &amp; Conditions</h1>
      <article class="card pad legalProse">
        <p>
          By accessing or using <strong>${s.name}</strong> (<a
            href="${s.domain || "https://yourlifeturner.in"}"
            >${(s.domain || "https://yourlifeturner.in").replace(/^https?:\/\//, "")}</a
          >), you agree to these Terms &amp; Conditions. Please read them
          carefully before using our free guides or engaging us for custom work.
        </p>

        <h2>1. Free Guides, Prompts &amp; Resources</h2>
        <p>
          All guides, downloadable PDFs, setup text files, sample workflows, and
          AI prompts published on this site are provided free for educational
          and practical business use. Please test every workflow or AI output
          before sending automated replies or quotes to real customers. You may
          not republish, resell, or redistribute our guides as your own product
          without written permission.
        </p>

        <h2>2. Custom Services &amp; Project Agreements</h2>
        <p>
          Submitting an enquiry does not create a binding contract or guarantee
          availability. For paid website, automation, AI assistant, or software
          projects, exact scope, timeline, pricing, payment milestones, file
          ownership, and post-launch support terms are agreed in writing before
          work begins.
        </p>

        <h2>3. Third-Party Platforms &amp; Costs</h2>
        <p>
          Many automations and websites rely on external services (such as
          domains, hosting, WhatsApp Business API, n8n, Google Workspace, email
          providers, or AI APIs). Subscription fees, usage limits, downtime, and
          policy changes of those third-party providers are outside our control
          and billed directly to the client unless agreed otherwise.
        </p>

        <h2>4. Intellectual Property</h2>
        <p>
          Unless explicitly stated otherwise, original website design, code,
          brand marks, illustrations, and written content belong to
          <strong>${s.name}</strong> / <strong>${s.owner}</strong>. Client
          ownership of custom deliverables and workflow exports follows the
          written project agreement once agreed payments are complete.
        </p>

        <h2>5. Acceptable Use &amp; Limitation of Liability</h2>
        <p>
          You agree not to misuse forms, attempt unauthorized access, scrape
          private endpoints, or send spam through this site. Free resources and
          informational content are provided “as is” without warranty of
          specific revenue, ranking, or uninterrupted uptime. To the maximum
          extent permitted under applicable laws of ${s.location || "India"},
          we are not liable for indirect or consequential losses arising from
          self-implemented guides or third-party service outages.
        </p>

        <h2>6. Changes &amp; Contact</h2>
        <p>
          We may update these terms as services and features evolve; the updated
          date appears at the top of this page. For questions about these terms,
          email <a href="mailto:${mail}">${mail}</a>.
        </p>
      </article>
    </div>
  </section>`;
}
