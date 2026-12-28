import { html } from "hono/html";
import { i, instagramIcon, youtubeIcon, tag, talk } from "./common";
import { phone, type Site } from "../site.config";

const updatedDate = "25 December 2026";

export function aboutPage(s: Site) {
  const igHandle = s.instagram
    ? "@" + s.instagram.split("/").filter(Boolean).pop()
    : "@your_life_turner";
  const domainText = (s.domain || "https://yourlifeturner.in").replace(
    /^https?:\/\//,
    "",
  );
  return html`<section class="legalPage">
    <div class="wrap">
      <div class="pageHead">
        <div class="meta">YLT / About Us</div>
        <h1 class="title">
          Practical websites &amp; <em>AI automation</em> built for real Indian
          businesses.
        </h1>
        <p class="leadCopy">
          No complicated jargon or software you have to keep paying for every
          month when a simpler setup works better. Just fast websites, clean
          WhatsApp workflows, and free guides anyone can follow step by step.
        </p>
      </div>

      <div class="aboutGrid">
        <div class="card pad">
          ${tag("01", "Founder")}
          <h2>Hi, I’m ${s.owner}.</h2>
          <p>
            I run <strong>${s.name}</strong> (${domainText}) from
            ${s.location || "India"}. Most local businesses I talk to have the
            exact same headache: enquiries keep slipping through missed phone
            calls, bills are still written or added by hand, and the same
            WhatsApp replies get typed out twenty times a day.
          </p>
          <p>
            I build mobile-first websites, WhatsApp booking flows, n8n
            automations, AI assistants grounded in your own shop catalogue, and
            simple billing or Google Sheets tools for restaurants, clinics,
            gyms, coaching centres, retail shops, and real estate teams.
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
              <strong>Start with the daily bottleneck</strong>
              <span
                >Instead of selling a giant package, we fix the one repetitive
                task that wastes the most hours first.</span
              >
            </li>
            <li>
              <strong>Zero forced tool fees</strong>
              <span
                >If Google Forms, Sheets, and WhatsApp Business solve the job
                for ₹0/month, I will tell you. When you need multi-app retries,
                we use n8n or custom code.</span
              >
            </li>
            <li>
              <strong>Built for mobile speeds</strong>
              <span
                >Customers in India mostly open links on 4G phones from
                Instagram or Google Maps, so every page is kept light and
                readable.</span
              >
            </li>
            <li>
              <strong>Clear scope &amp; ownership</strong>
              <span
                >Before starting paid work, we agree in writing on deliverables,
                timelines, third-party costs, and what files or accounts you
                own.</span
              >
            </li>
          </ul>
          <div class="followRow">
            ${s.instagram ? html`<a class="btn" href="${s.instagram}" target="_blank" rel="noopener">${instagramIcon} Follow ${igHandle}</a>` : ""}
            ${s.youtube ? html`<a class="btn light" href="${s.youtube}" target="_blank" rel="noopener">${youtubeIcon} YouTube</a>` : ""}
          </div>
        </div>
      </div>

      <div class="proseOpen">
        <h2>Why I started sharing everything openly</h2>
        <p>
          When I first started helping small business owners set up websites and
          automations, I noticed two kinds of people messaging me on Instagram
          (${igHandle}): business owners who just wanted their enquiries and
          bookings sorted without stress, and beginners or students who wanted
          to learn how these tools actually connect in real life.
        </p>
        <p>
          That is why <strong>${s.name}</strong> does two things side by side.
          If you want a system built and tested for your business, you can hire
          me directly. If you prefer doing it yourself—or want to see how it
          works before spending money—you can open any guide in the
          <a href="/blog">Blog</a>, copy the prompts, download the PDF handbook,
          and try the setup on your own laptop or phone.
        </p>

        <h2>How every guide on this site is put together</h2>
        <p>
          Every tutorial, prompt, and workflow diagram published on
          ${domainText} comes from real tasks people actually ask about: taking
          restaurant table bookings on WhatsApp, turning a printed café menu
          into a scannable QR menu, chasing coaching or gym enquiries on time,
          and setting up simple lead replies.
        </p>
        <p>
          Before a guide goes live, each step is checked so there are no broken
          buttons, fake screenshots, or hidden paid plugins required just to get
          through step three. Where an automation works both
          <em>With n8n</em> and <em>Without n8n</em>, I show both options side
          by side so you can pick what fits your budget and comfort level.
        </p>

        <div class="openGrid">
          <div class="openItem">
            <h3>What we build for clients</h3>
            <p>
              Service &amp; business websites, WhatsApp booking flows, Google
              Sheets invoice/lead trackers, QR menus, AI chat assistants trained
              on your real menu or price list, and Google Business setup.
            </p>
          </div>
          <div class="openItem">
            <h3>Who the free guides are for</h3>
            <p>
              Shop owners testing their first automation, freelancers building
              client projects, and beginners learning practical AI prompts
              without needing a computer science background.
            </p>
          </div>
          <div class="openItem">
            <h3>Where to follow updates</h3>
            <p>
              Short demos and real build breakdowns go up first on
              ${s.instagram ? html`<a href="${s.instagram}" target="_blank" rel="noopener">Instagram (${igHandle})</a>` : "Instagram"},
              with longer walkthroughs on
              ${s.youtube ? html`<a href="${s.youtube}" target="_blank" rel="noopener">YouTube</a>` : "YouTube"}
              and full written guides right here on the site.
            </p>
          </div>
        </div>
      </div>

      <div class="card pad infoStrip">
        <div>
          <small>Core Services</small>
          <strong
            >Websites · WhatsApp &amp; n8n Automation · AI Assistants · Business
            Software</strong
          >
        </div>
        <div>
          <small>Based In</small>
          <strong>${s.location || "India"} (Remote &amp; Pan-India)</strong>
        </div>
        <div>
          <small>Start Learning</small>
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
    <div class="wrap">
      <div class="pageHead">
        <div class="meta">YLT / Contact Us</div>
        <h1 class="title">Let’s <em>talk.</em></h1>
        <p class="leadCopy">
          Tell me what takes up your time each day. Whether you need a new
          website, WhatsApp lead handling, or help with a workflow, I reply
          within <strong>1–2 business days</strong>.
        </p>
      </div>

      <div class="duo">
        <div>
          <div class="actions">
            ${talk(s, "Message on WhatsApp")}
            <a class="btn light" href="/blog">Read free guides</a>
          </div>
          <div class="contactDetails card pad">
            <div>
              ${i("Phone", 20)}
              <span
                ><small>Phone / WhatsApp</small
                ><strong>${phone(s)}</strong></span
              >
            </div>
            ${
              s.email
                ? html`<div>
                    ${i("Mail", 20)}<span
                      ><small>Email</small
                      ><a href="mailto:${s.email}"
                        ><strong>${s.email}</strong></a
                      ></span
                    >
                  </div>`
                : ""
            }
            <div>
              ${i("MapPin", 20)}
              <span
                ><small>Location</small
                ><strong
                  >${s.location || "India"} (Serving pan-India &amp;
                  remote)</strong
                ></span
              >
            </div>
            <div>
              ${i("Clock", 20)}
              <span
                ><small>Response Window</small
                ><strong>Mon–Fri · Within 1–2 business days (IST)</strong></span
              >
            </div>
          </div>
          <div class="followRow">
            ${s.instagram ? html`<a class="btn" href="${s.instagram}" target="_blank" rel="noopener">${instagramIcon} Instagram ${igHandle}</a>` : ""}
            ${s.youtube ? html`<a class="btn light" href="${s.youtube}" target="_blank" rel="noopener">${youtubeIcon} YouTube</a>` : ""}
          </div>
        </div>
        ${form}
      </div>

      <div class="proseOpen">
        <h2>Before you send your enquiry</h2>
        <p>
          You do not need a long technical specification or a finished design
          before reaching out. A few lines about how your business works today
          are enough to get a useful reply.
        </p>
        <div class="openGrid">
          <div class="openItem">
            <h3>1. Share the daily task</h3>
            <p>
              Example: “People message for table bookings at night and we miss
              half of them” or “We want our café menu and prices online.”
            </p>
          </div>
          <div class="openItem">
            <h3>2. Mention tools you already use</h3>
            <p>
              Let me know if you already use WhatsApp Business, Google Sheets,
              Instagram DMs, or an existing domain name so we build around it.
            </p>
          </div>
          <div class="openItem">
            <h3>3. Include your email for confirmation</h3>
            <p>
              Adding your email in the form lets us send an instant confirmation
              with the exact expected reply calendar date in IST.
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>`;
}

export function privacyPage(s: Site) {
  const mail = s.email || "hello@yourlifeturner.in";
  const domainUrl = s.domain || "https://yourlifeturner.in";
  const domainHost = domainUrl.replace(/^https?:\/\//, "");
  return html`<section class="legalPage">
    <div class="wrap legalWrap">
      <div class="pageHead centeredHead">
        <div class="meta">YLT / Legal · Last updated ${updatedDate}</div>
        <h1 class="title">Privacy Policy</h1>
        <p class="leadCopy">
          This policy explains in plain words what information
          <strong>${s.name}</strong> collects when you read our guides or send
          an enquiry, how cookies and advertising partners work, and how to ask
          for your data to be removed.
        </p>
      </div>

      <article class="card pad legalProse">
        <p>
          <strong>${s.name}</strong> (<a href="${domainUrl}">${domainHost}</a>)
          is operated by <strong>${s.owner}</strong> in
          ${s.location || "India"}. Protecting visitor privacy matters here—we
          collect only what is needed to answer your messages, keep forms free
          of spam, and understand which guides help readers most.
        </p>

        <h2>1. Information You Choose to Share</h2>
        <p>
          If you submit the enquiry form on our homepage or Contact page, send
          an email to <a href="mailto:${mail}">${mail}</a>, or message us on
          WhatsApp, we receive the details you type in—such as your name, phone
          or WhatsApp number, email address, business name, business category,
          requested service, optional budget/timeline, and your message.
        </p>
        <p>
          Reading articles, downloading PDFs, or copying prompts does not
          require registration or creating an account.
        </p>

        <h2>2. How We Use Your Information</h2>
        <ul>
          <li>
            To read your enquiry and reply with practical options or a quote.
          </li>
          <li>
            To send an immediate enquiry confirmation email showing your
            expected 1–2 business day reply date (only when you provide an
            email).
          </li>
          <li>
            To protect the site against bots, spam submissions, and abuse.
          </li>
          <li>
            To understand overall site traffic and guide performance via Google
            Analytics and Cloudflare Web Analytics.
          </li>
        </ul>
        <p>
          We do <strong>not</strong> sell, rent, or trade your contact details
          with telemarketers or mailing lists.
        </p>

        <h2>3. Google AdSense &amp; Advertising Cookies</h2>
        <p>
          We may display advertisements through
          <strong>Google AdSense</strong> or Google-certified ad networks to
          support free guides on this website:
        </p>
        <ul>
          <li>
            Third-party vendors, including Google, use cookies (such as the
            DoubleClick / Google advertising cookie) to serve ads based on a
            visitor’s prior visits to <strong>${domainHost}</strong> or other
            websites across the Internet.
          </li>
          <li>
            Google’s use of advertising cookies enables it and its partners to
            serve relevant ads based on visits to this site and/or other sites.
          </li>
          <li>
            You can opt out of personalized advertising anytime by visiting
            <a
              href="https://adssettings.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              >Google Ads Settings</a
            >, or manage third-party vendor cookies at
            <a
              href="https://www.aboutads.info/choices/"
              target="_blank"
              rel="noopener noreferrer"
              >aboutads.info/choices</a
            >.
          </li>
        </ul>

        <h2>4. Analytics, Security &amp; Third-Party Infrastructure</h2>
        <ul>
          <li>
            <strong>Cloudflare (Hosting &amp; D1):</strong> Our site runs on
            Cloudflare Workers and stores submitted enquiries in Cloudflare D1,
            with rate limiting and honeypot checks to prevent automated spam.
            Cloudflare Web Analytics may collect privacy-friendly aggregate
            traffic counts without tracking individuals across sites.
          </li>
          <li>
            <strong>Google Analytics &amp; Tag Manager:</strong> Used to measure
            aggregated traffic and guide visits with IP anonymization enabled.
          </li>
          <li>
            <strong>Transactional Email:</strong> Enquiry notifications and
            visitor confirmation emails are delivered through transactional
            email providers (such as Resend) and Cloudflare Email Routing.
          </li>
          <li>
            <strong>External Links:</strong> Guides and social icons link to
            sites like Instagram, YouTube, WhatsApp, and third-party tools,
            which have their own privacy policies.
          </li>
        </ul>

        <h2>5. Cookies &amp; Browser Storage</h2>
        <p>
          We do not run login tracking cookies for public visitors. Security
          session cookies are used strictly on the private owner admin route (
          <code>/admin</code>).
        </p>

        <h2>6. Children’s Privacy</h2>
        <p>
          ${domainHost} is meant for business owners, freelancers, and adult
          learners. We do not knowingly collect personal contact information
          from children under 13 years of age. If you believe a child has
          submitted details here, write to
          <a href="mailto:${mail}">${mail}</a> and we will delete them promptly.
        </p>

        <h2>7. Data Retention &amp; Your Rights</h2>
        <p>
          Enquiry records are kept only for as long as needed to reply, deliver
          agreed services, or meet legal/tax obligations. Under applicable
          privacy laws (including India’s Digital Personal Data Protection
          principles), you may email <a href="mailto:${mail}">${mail}</a> at any
          time to request a copy, correction, or complete deletion of your
          enquiry details.
        </p>

        <h2>8. Updates &amp; Contact</h2>
        <p>
          When this policy changes, we update the date at the top of this page.
          Questions about privacy can be sent anytime to
          <a href="mailto:${mail}">${mail}</a>.
        </p>
      </article>

      <div class="proseOpen">
        <h2>How your enquiry details are actually handled</h2>
        <p>
          Legal policies often sound distant, so here is what happens in real
          life when you fill out the contact form on ${domainHost}:
        </p>
        <div class="openGrid twoCol">
          <div class="openItem">
            <h3>What we see</h3>
            <p>
              Only the fields you filled in—never your passwords, card numbers,
              or unrelated browsing history.
            </p>
          </div>
          <div class="openItem">
            <h3>Want your enquiry deleted?</h3>
            <p>
              Send a quick email from your address to
              <a href="mailto:${mail}">${mail}</a> with “Delete my enquiry” and
              we remove it from our database.
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>`;
}

export function termsPage(s: Site) {
  const mail = s.email || "hello@yourlifeturner.in";
  const domainUrl = s.domain || "https://yourlifeturner.in";
  const domainHost = domainUrl.replace(/^https?:\/\//, "");
  return html`<section class="legalPage">
    <div class="wrap legalWrap">
      <div class="pageHead centeredHead">
        <div class="meta">YLT / Legal · Last updated ${updatedDate}</div>
        <h1 class="title">Terms &amp; Conditions</h1>
        <p class="leadCopy">
          Simple, clear rules for reading our free guides, copying sample
          prompts, or working with <strong>${s.name}</strong> on a custom
          website or automation project.
        </p>
      </div>

      <article class="card pad legalProse">
        <p>
          Welcome to <strong>${s.name}</strong> (<a href="${domainUrl}"
            >${domainHost}</a
          >), operated by <strong>${s.owner}</strong> in
          ${s.location || "India"}. By visiting this website, downloading free
          resources, or submitting a project enquiry, you agree to the terms
          below.
        </p>

        <h2>1. Free Guides, Prompts &amp; Example Workflows</h2>
        <p>
          All tutorials, downloadable A4 PDF guides, setup text files, and AI
          prompts on ${domainHost} are shared free of charge for personal
          learning and practical business use. Before using any automated reply
          or AI prompt with live customers, please test it carefully with your
          own business rules, prices, and hours.
        </p>
        <p>
          You are welcome to adapt our prompts and workflow ideas for your own
          business or clients, but you may not copy entire guide pages, PDFs, or
          site illustrations to republish or sell them as your own template pack
          without written permission.
        </p>

        <h2>2. Custom Services &amp; Project Agreements</h2>
        <p>
          Sending an enquiry through our form, email, or WhatsApp starts a
          discussion—it does not create a binding contract or reserve project
          dates on its own. For paid custom websites, automations, AI
          assistants, or software builds, the exact deliverables, timeline,
          pricing, payment schedule, and post-launch support are confirmed in a
          written agreement before work begins.
        </p>

        <h2>3. Third-Party Platforms, APIs &amp; Ads</h2>
        <p>
          Websites and automations frequently connect external tools such as
          domain registrars, hosting providers, WhatsApp Business API, n8n,
          Google Workspace, transactional email services, or AI APIs. Any
          subscription fees, usage limits, account approvals, or policy updates
          from those third-party providers remain under their own terms and are
          paid by the client unless stated otherwise in writing.
        </p>
        <p>
          This site may also link to external resources or display third-party
          advertisements (such as Google AdSense). We do not endorse or control
          third-party websites linked from ads or external documentation.
        </p>

        <h2>4. Intellectual Property &amp; Client Ownership</h2>
        <p>
          Original site code, brand graphics, illustrations, and written content
          on ${domainHost} belong to <strong>${s.name}</strong> /
          <strong>${s.owner}</strong>. For paid client projects, ownership and
          handover of custom website code, domain access, and workflow exports
          follow our written project agreement once final payment is settled.
        </p>

        <h2>5. Acceptable Use</h2>
        <p>
          Please use this website honestly and lawfully. You must not send
          automated spam through our enquiry form, attempt unauthorized access
          to private routes (<code>/admin</code>, APIs, or databases), scrape
          bulk content, or disrupt site availability.
        </p>

        <h2>6. Disclaimer &amp; Limitation of Liability</h2>
        <p>
          All free guides and informational content are provided “as is” for
          educational convenience. While we check instructions before
          publishing, software interfaces and third-party APIs change over time,
          and we cannot guarantee specific search rankings, ad revenue, or
          business earnings. To the fullest extent permitted by applicable laws
          of ${s.location || "India"}, ${s.name} and ${s.owner} are not liable
          for indirect, incidental, or business losses resulting from
          self-implemented tutorials or third-party service downtime.
        </p>

        <h2>7. Governing Law &amp; Contact</h2>
        <p>
          These terms are governed by the laws of ${s.location || "India"}. We
          may update this page as new features or services are introduced. For
          any questions, email <a href="mailto:${mail}">${mail}</a>.
        </p>
      </article>

      <div class="proseOpen">
        <h2>Quick plain-English summary</h2>
        <p>
          In short, here is what these terms boil down to for visitors and
          clients:
        </p>
        <div class="openGrid twoCol">
          <div class="openItem">
            <h3>Learning from free guides</h3>
            <p>
              Use every free guide, PDF, and prompt to build for yourself or
              learn—just test AI replies before sending them to customers, and
              don’t re-upload our PDFs as your own store product.
            </p>
          </div>
          <div class="openItem">
            <h3>Hiring us for custom work</h3>
            <p>
              Nothing is locked in from an enquiry alone. We agree clearly on
              price, files, accounts you own, and support before any build
              begins.
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>`;
}
