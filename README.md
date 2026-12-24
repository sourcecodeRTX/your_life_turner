<div align="center">
  <img src="docs/assets/hero-banner.svg" alt="Your Life Turner — Turn your business. From manual to automatic." width="100%" />

  <br />
  <br />

![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-Edge_SSR-F38020?style=for-the-badge&logo=cloudflareworkers&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-v5.0-E36002?style=for-the-badge&logo=hono&logoColor=white)
![Cloudflare D1](https://img.shields.io/badge/Cloudflare_D1-SQLite-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-WebGL2-000000?style=for-the-badge&logo=threedotjs&logoColor=white)
![MCP](https://img.shields.io/badge/MCP_Server-16_Tools_+_OAuth_2.1-CF3927?style=for-the-badge)
![Node](https://img.shields.io/badge/Node-24-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-11.25-F69220?style=for-the-badge&logo=pnpm&logoColor=white)

  <p>
    <strong>Edge-rendered agency platform, interactive automation showcase, free step-by-step builder guides, and an OAuth 2.1 MCP-powered headless CMS.</strong>
  </p>

  <p>
    <a href="#aim-of-the-site">Aim &amp; Vision</a> •
    <a href="#tech-stack">Tech Stack</a> •
    <a href="#system-architecture">Architecture</a> •
    <a href="#how-it-works">How It Works</a> •
    <a href="#automation--workflows">Automation &amp; MCP</a> •
    <a href="#local-setup">Local Setup</a> •
    <a href="#deploy-to-cloudflare">Deploy</a> •
    <a href="#verification--testing">Testing</a>
  </p>
</div>

---

## Aim of the Site

Local businesses lose bookings and time every day to manual bottlenecks—missed calls, hand-calculated paper bills, static printed menus, and repetitive WhatsApp replies. **Your Life Turner** solves this from two directions in a single edge-native application:

1. **For Business Owners ("From manual to automatic"):** Demonstrates real-world conversion systems—fast mobile-first websites, automated WhatsApp booking/lead flows, AI assistants grounded in business catalogues, invoice/sheet sync, and QR menus—paired with a Turnstile-protected enquiry funnel and instant WhatsApp fallback.
2. **For Aspiring Builders ("Skill-less → Skillful"):** Publishes free, practical step-by-step guides, copyable AI prompts, downloadable A4 PDF handbooks, and plain-text setup exports so anyone can build their first website or automation before paying for custom engineering.
3. **For AI-Assisted Operations:** Exposes a full **Model Context Protocol (`/mcp`)** control plane alongside a **ProseMirror Owner Studio (`/admin`)**, allowing either a human owner or an authorized AI agent (ChatGPT, Claude, Antigravity) to publish guides, schedule IST releases, upload validated media, triage leads, and inspect analytics.

---

## Tech Stack

| Layer                      | Technology                                                                                           | Role in This Repository                                                                                                                                               |
| -------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Edge Runtime & Routing** | Cloudflare Workers + **Hono `^5.0.3`**                                                               | Server-side HTML streaming (`hono/html`), automatic XSS escaping, REST APIs, and daily Cron triggers                                                                  |
| **Database & Persistence** | **Cloudflare D1** (`ylt` SQLite)                                                                     | 14 tables across 5 SQL migrations storing posts, structured blocks, CRM enquiries, settings, audit logs, telemetry, sessions, and OAuth state                         |
| **Frontend Bundling**      | **Vite `^8.4.4`** + **TypeScript `^7.0.2`**                                                          | Separate browser entry points (`home.ts`, `blog.ts`, `base.ts`, `admin.ts`, `theme.css`) served via Cloudflare Workers `ASSETS`                                       |
| **3D, Motion & Visuals**   | **Three.js `^0.187.0`**, **GSAP `^3.15.1`**, **Lucide**, **QRCode**                                  | On-demand WebGL2 3D tactile dial, spring snap choreography, inline SSR SVG icons, and dynamic SVG QR menu generation                                                  |
| **Rich Content Editor**    | **ProseMirror** (`model`, `state`, `view`, `commands`, `history`, `keymap`)                          | Block-based schema storing plain text + inline formatting runs (`bold`, `italic`, `HTTPS` links) with zero raw HTML injection                                         |
| **Media & Object Storage** | **Vercel Blob REST API** + Edge Media Proxy                                                          | Client-compressed `480w`/`1200w` WebP images (`≤250 KB`), PDFs (`≤5 MB`), and `faststart` H.264 MP4/WebM reels (`≤2.5 MB`) with HTTP `206`/`416` byte-range streaming |
| **OG Card Generation**     | **`@resvg/resvg-wasm` `^2.6.2`** + `src/font.bin`                                                    | Edge WASM SVG-to-PNG rendering (`1200×630`) for `/og/home.png` and `/og/:slug.png` using embedded Latin Archivo                                                       |
| **AI & Remote Control**    | **`@modelcontextprotocol/sdk` `^1.32.3`** + **Zod `^4.6.6`**                                         | Streamable HTTP MCP server at `/mcp` with 16 strictly typed management tools                                                                                          |
| **Security & Auth**        | **OAuth 2.1 + PKCE `S256`**, **PBKDF2**, **RFC 6238 TOTP**, **Cloudflare Turnstile**                 | 100k-iteration PBKDF2 passwords + 6-digit authenticator 2FA, dynamic client registration, IP rate limiting, and `siteverify` bot defense                              |
| **Transactional Email**    | **Resend API**                                                                                       | Dispatches enquiry notifications (`7s` timeout) while preserving leads in D1 even if mail fails                                                                       |
| **Self-Hosted Fonts**      | **Fontsource** (`Archivo`, `Bricolage Grotesque`, `DM Sans`, `Fraunces`, `JetBrains Mono`, `Caveat`) | Local `.woff2` variable fonts bundled cleanly with zero external Google Fonts round-trips                                                                             |
| **E2E & Visual QA**        | **Playwright Core `^1.66.0`** + **Prettier `^3.10.3`**                                               | Full browser matrix (1440px → 360px), reduced-motion, no-JS, link/asset integrity, Admin CMS, simulated Blob, and OAuth/MCP lifecycle checks                          |

---

## System Architecture

<div align="center">
  <img src="docs/assets/architecture.svg" alt="Your Life Turner System Architecture — Client Surfaces, Cloudflare Worker, D1/Vercel Blob Storage, and Remote AI MCP Plane" width="100%" />
</div>

### Request & Rendering Flow

- **Server-First Pages (`src/worker.ts`):** Every public route (`/`, `/blog`, `/blog/:slug`, `/menu`) is server-rendered directly from D1 in a single Worker round-trip with structured JSON-LD (`Organization`, `Article`, `BreadcrumbList`), dynamic `<link rel="canonical">`, RSS (`/blog/feed.xml`), `/sitemap.xml`, and `301` redirects from legacy `/journal*` URLs.
- **Zero-JS & Reduced-Motion Resilience:** Interactive controls (`<noscript>` CSS rules and `prefers-reduced-motion` listeners) ensure all 6 featured guides, all 40 workflow nodes (5 workflows × 2 modes × 4 steps), and FAQ accordions remain readable and accessible even with JavaScript disabled or motion reduced.
- **Media Guard Proxy (`src/media.ts`):** Uploaded assets live in Vercel Blob and are served through `/media/:key` with strict MIME allowlists, `X-Content-Type-Options: nosniff`, immutable caching (`max-age=86400`), `manual` redirect protection, inline/attachment PDF disposition, and RFC-compliant `206 Partial Content` / `416` range streaming for vertical video reels.

---

## How It Works

### 1. Interactive Landing Experience (`src/landing.ts`, `src/home.ts`, `src/knob.ts`)

- **Tactile 3D Dial:** Loads Three.js asynchronously via `requestIdleCallback` (never blocking initial paint). Renders a multi-layered beveled brass/gold WebGL2 rotary dial on demand—executing **one frame per angle change** with zero background `requestAnimationFrame` burn. Supports mouse/touch pointer capture, arrow/Home/End keyboard navigation, and seamlessly retains its SVG dial controls when WebGL2 is unavailable or `prefers-reduced-motion` is enabled.
- **4-Scenario Switching & Live Demo Modal:** Rotating the dial switches between _WhatsApp Bookings_, _Automatic Billing_, _QR Café Menu_, and _Free Guides_. Clicking the play button on Scenario 1 launches an accessible `<dialog>` simulating a live 4-step WhatsApp table booking exchange.
- **Live QR Menu Preview:** Generates an inline vector QR matrix (`qrcode`) pointing directly to `/menu` so visitors can scan and test a mobile menu on their phone immediately.
- **Resilient Contact Funnel (`POST /api/enquiry`):** Validates inputs on both client and Worker, verifies Cloudflare Turnstile via `siteverify`, writes the lead to D1 `enquiries`, sends a notification via Resend, and surfaces a pre-filled WhatsApp fallback button if verification or email delivery is unavailable.

### 2. Guide Library, Auto-Rotation & Dynamic OG (`src/reading.ts`, `src/og.ts`, `migrations/0005_featured_rotation.sql`)

- **6-Slot Homepage Rotation:** The `/#guides` section automatically displays the **6 most recently published guides**. Publishing a new guide rotates the oldest one off the homepage into the `/blog` archive; moving a live guide back to Draft or Trash automatically promotes the next most recent guide back into slot 6.
- **Reader Tools & Companion Files:** Every guide includes category/asset tags (`Reels`, `Downloads`), instant client-side search, one-click prompt copy buttons, a companion PDF button (`Open Guide`), and an auto-generated plain-text setup file at `/blog/:slug/setup.txt`.
- **On-Demand WASM OG Cards:** Requests to `/og/home.png` or `/og/:slug.png` dynamically wrap the article title and category into an SVG template and rasterize a `1200×630` PNG on the edge using `@resvg/resvg-wasm` and `src/font.bin`.
- **Consent-First Analytics (`POST /api/event`):** Disabled by default (`analytics: "off"`). When set to `"consent"`, readers see a lightweight opt-in prompt before tracking page views, scroll depth milestones (`25%`, `50%`, `75%`, `100%`), active visible read time, and WhatsApp clicks.

### 3. Owner Studio CMS (`/admin`, `src/admin.ts`, `src/composer.ts`)

- **Hardened Single-Owner Auth (`src/auth.ts`):** Protected by PBKDF2-HMAC-SHA256 (`100,000` iterations, constant-time compare) + 6-digit TOTP 2FA (replay-protected via `owner.last_code`), `HttpOnly` / `SameSite=Strict` cookies scoped to `/api/admin`, 30-minute sliding idle timeout, and IP-hashed rate limiting (6 attempts / 10 minutes).
- **ProseMirror Block Composer:** Drafts autosave with optimistic concurrency checks (`updated` timestamp). Supports headings, bold, italic, bullet lists, HTTPS links, inline images, 9:16 thumbnails, and PDFs (uploaded or external HTTPS). Includes a sandboxed live preview dialog toggling between Desktop (`1280px`) and Mobile (`390px`).
- **Browser-Side Media Optimization:** Before any upload hits the Worker, the browser scales images on `<canvas>` into `-480.webp` and `-1200.webp` variants compressed iteratively under `250 KB`, and seeks video files to `55%` duration to capture a `-480.webp` poster frame. The server re-validates magic bytes (`RIFF/WEBP`, `%PDF-..%%EOF`, WebM EBML header, and ISO BMFF `ftyp` → `moov` `avc1`/`avc3` → `mdat` faststart layout).
- **Lead CRM, Overview & Audit Log:** Manage enquiry statuses (`New`, `Contacted`, `Proposal sent`, `Won`, `Closed`) with private notes, view 7/30/90-day SVG trend sparklines, export per-guide depth CSVs, bulk publish/draft/trash/restore guides, and inspect the full `audit` trail.

---

## Automation & Workflows

<div align="center">
  <img src="docs/assets/workflows.svg" alt="Your Life Turner Automation & Workflows — Dual-Mode Simulator, Lead Pipeline, MCP AI Publishing, and Cron Automation" width="100%" />
</div>

### 1. Dual-Mode Business Automation Playground (`src/data.ts`)

The homepage features an interactive 5-tab workflow simulator where visitors step through real business automations in **two interchangeable modes**—showing when webhook orchestration (**With n8n**) is worth it versus when zero-cost built-in tools (**Without n8n**) get the job done:

| Workflow Blueprint   | With n8n (Webhook · Retries)                                               | Without n8n (₹0 Fee · Built-in Tools)                                     |
| -------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **WhatsApp Booking** | Webhook → Check calendar slots → Lock Table 07 → Auto-confirm guest        | Guest chat → Check diary → Write slot → Send `/table` quick reply         |
| **AI Lead Reply**    | New lead → AI extracts colour/size → Live inventory lookup → Staff draft   | Size enquiry → Filter Google Sheets → Read row → `/available` quick reply |
| **Invoice Sync**     | Order webhook → Add delivery math → Append Sheets row 14 → Issue invoice   | Google Form → Sheet formula → Apps Script `on-submit` → Drive PDF invoice |
| **Property Visits**  | Listing form → Buyer picks free slot → Block agent calendar → Email invite | Calendar booking page → Pick 11 AM → Reserve 30m → Auto-invite            |
| **Class Sign-up**    | Form webhook → Check 18/20 capacity → Update roster → Notify coach         | Google Form → Apps Script seat count → Sheets roster → Gmail alert        |

### 2. Remote MCP Server & OAuth 2.1 Automation Plane (`/mcp`, `src/mcp.ts`, `src/oauth.ts`)

Connect external AI assistants directly to manage content, media, leads, and configuration over Streamable HTTP:

- **Two Auth Flows:**
  - **OAuth 2.1 + PKCE `S256` (ChatGPT / Claude connectors):** Exposes RFC discovery (`/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`), dynamic registration (`/oauth/register`, rate-limited 30/10m), CSRF-protected owner TOTP consent screen (`/oauth/authorize`), single-use 120s authorization codes, 1h Bearer access tokens, and 30-day rotating refresh tokens (`/oauth/token`).
  - **Static Private Bearer Token (Antigravity / CLI agents):** Constant-time `timingSafeEqual` verification against `MCP_API_TOKEN`.
- **16 Zod-Validated MCP Tools (`site:manage` scope):**

| Category                 | MCP Tools                                                                                                                                         | Capabilities                                                                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Content & Publishing** | `list_posts`, `get_post`, `create_or_update_post`, `publish_post`, `unpublish_post`, `schedule_post`, `trash_post`, `restore_post`, `delete_post` | Filter by status/featured flag, mutate structured blocks/steps/prompts, schedule future **IST (`YYYY-MM-DD HH:mm`)** releases, soft-trash, or slug-confirmed permanent deletion |
| **Media Library**        | `list_media`, `upload_media`                                                                                                                      | Track where every asset is referenced across guides/reels; upload base64 WebP variants, PDFs, or MP4/WebM reels with poster auto-fallback                                       |
| **CRM & Analytics**      | `list_enquiries`, `update_enquiry`, `get_analytics_summary`                                                                                       | Read lead submissions, update CRM status/notes, aggregate 7/30/90-day views, read duration, 75%+ completions & WhatsApp clicks                                                  |
| **Site Config**          | `get_site_settings`, `update_site_settings`                                                                                                       | Inspect and safely update public settings (contact info, social URLs, analytics mode, featured reel) with strict HTTPS validation                                               |

### 3. Scheduled Edge Cron & Content Build Automation

- **Daily Edge Garbage Collection (`wrangler.jsonc` → `"15 0 * * *"`):** Runs daily at 00:15 UTC inside `src/worker.ts` to purge expired `mcp_codes`, expired `mcp_tokens`, orphaned `mcp_clients` (>90 days), trashed `posts` (>30 days), stale `sessions` (>30 minutes), old `attempts` (>10 minutes), and old analytics `events` (>91 days).
- **Automated Guide & PDF Compilation (`scripts/`):**
  - `node scripts/content.mjs` compiles `src/content.ts` into deterministic SQL seed & upgrade migrations (`migrations/0002_guides.sql`, `migrations/0004_clean_guides.sql`).
  - `CHROME=/path/to/chromium node scripts/guides.mjs` renders styled A4 PDFs with embedded Variable WOFF2 fonts directly into `public/guides/*.pdf`.
  - `pnpm seed` (`scripts/owner.mjs`) hashes owner credentials with PBKDF2, generates a Base32 TOTP secret, writes the owner record to D1, and renders a terminal QR code.

---

## Project Structure

```text
your-life-turner/
├── docs/assets/              # GitHub README vector banners & architecture diagrams
├── migrations/               # Sequential D1 SQLite migrations (0001_schema → 0005_featured_rotation)
├── public/
│   ├── art/ & art2/          # Original mascot/studio WebPs & starter vertical cover images
│   ├── guides/               # Pre-compiled companion A4 PDF guides (works without Blob creds)
│   ├── reels/                # Default featured vertical MP4 + WebP poster
│   ├── mark.svg & pattern.svg# Brand lightbulb-bolt mark & hero pattern
├── scripts/
│   ├── owner.mjs             # PBKDF2 + TOTP QR provisioning CLI
│   ├── content.mjs           # Generates starter SQL migrations from src/content.ts
│   ├── guides.mjs            # Headless Chromium A4 PDF generator
│   ├── media-check.mjs       # Simulated Vercel Blob upload/range/rollback/MCP tests
│   ├── check.mjs             # Playwright E2E (3D dial, workflows, no-JS, reduced motion, admin)
│   ├── admin-check.mjs       # Authenticated ProseMirror CMS, preview & rotation assertions
│   ├── links.mjs             # Crawl & hash-anchor verification across pages and assets
│   ├── shots.mjs             # Multi-viewport responsive layout & overflow screenshot harness
│   └── mcp-check.mjs         # MCP 16-tool lifecycle + full OAuth 2.1 PKCE S256 E2E tests
├── src/
│   ├── worker.ts             # Hono entrypoint, SSR HTML shell, SEO routes & scheduled cron
│   ├── landing.ts            # Landing sections, 3D dial markup, QR menu & workflow cards
│   ├── reading.ts            # Blog catalog, guide cards & structured block article renderer
│   ├── api.ts                # /api/enquiry, /api/event, /api/login & /api/admin/* endpoints
│   ├── management.ts         # Shared DB/Blob persistence, slug generation & audit helpers
│   ├── mcp.ts                # Streamable HTTP MCP server & 16 Zod-validated tools
│   ├── oauth.ts              # OAuth 2.1 discovery, dynamic registration, TOTP consent & PKCE
│   ├── auth.ts               # PBKDF2 password verification, TOTP & IP rate-limit checks
│   ├── media.ts              # Magic-byte/faststart validators & HTTP 206/416 Blob proxy
│   ├── og.ts                 # @resvg/resvg-wasm edge OG PNG generator (using src/font.bin)
│   ├── validation.ts         # Strict block & run validation (XSS-safe text runs)
│   ├── db.ts                 # D1 bindings, config merging & Blob base derivation
│   ├── data.ts & content.ts  # Shared types, 5 workflow blueprints & 6 starter guides
│   ├── home.ts & knob.ts     # Landing interactivity, GSAP transitions & Three.js 3D dial
│   ├── admin.ts & composer.ts# Owner dashboard SPA & ProseMirror rich-block editor
│   ├── blog.ts & base.ts     # Reading progress, search/filtering, consent & lazy video loop
│   └── theme.css             # Self-hosted Fontsource typography & brutalist editorial CSS
├── owner-guide.md            # Day-to-day operational guide for managing content & leads
├── site.config.ts            # Default public brand, WhatsApp, email, social & analytics config
├── vite.config.ts            # Multi-entry client bundler configuration
└── wrangler.jsonc            # Cloudflare Workers, D1 binding, Assets & Cron configuration
```

---

## Configuration & Environment Secrets

### Public Site Defaults (`site.config.ts` & `wrangler.jsonc`)

- **`site.config.ts`**: Configure default WhatsApp number (digits with country code), professional email, HTTPS domain (no trailing slash), location, social links (empty links stay hidden), share image, and `analytics` (`"off"` or `"consent"`). Any settings saved via `/admin` Settings or `update_site_settings` in D1 take precedence over these defaults.
- **`wrangler.jsonc`**: Verify the `DB` binding `database_id` belongs to your Cloudflare account and set your public `TURNSTILE_SITE_KEY` under `vars`. Check your hostname inside the Turnstile widget and verify your sending domain in Resend.

### Environment Variables & Secrets

For local testing only, place test keys in an untracked `.dev.vars` file (never commit `.dev.vars*` or `work/`). Use separate values for local and production environments:

| Variable                | Required For               | Purpose                                                                                                     |
| ----------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `BLOB_READ_WRITE_TOKEN` | Media uploads & deletions  | Vercel Blob read-write token (`vercel_blob_rw_...`)                                                         |
| `SESSION_SECRET`        | `/admin` login & OAuth 2.1 | Random secret (`≥32` chars, e.g. `openssl rand -hex 32`) for session & OAuth HMAC digests                   |
| `MCP_API_TOKEN`         | Bearer MCP clients         | Optional private random Bearer token granting full `site:manage` MCP tool access                            |
| `TURNSTILE_SITE_KEY`    | Public enquiry form        | Cloudflare Turnstile public widget key (configured in `wrangler.jsonc` `vars` for production)               |
| `TURNSTILE_SECRET`      | Enquiry verification       | Cloudflare Turnstile server `siteverify` secret (without verification, the form offers a WhatsApp fallback) |
| `RESEND_API_KEY`        | Lead email alerts          | Resend API key verified for your sending domain (if mail fails, enquiries still stay in the D1 inbox)       |

---

## Local Setup

**Prerequisites:** **Node 24** and **`pnpm@11.25.0`**

```sh
pnpm install
pnpm build
pnpm dev
```

Open **`http://localhost:3000`**. `pnpm dev` runs the Vite production asset build, applies local D1 migrations (`pnpm migrate`), and starts Wrangler on port `3000`. Restart `pnpm dev` after modifying client scripts, CSS, or `.dev.vars` so Wrangler loads the updated asset manifest. `pnpm build` executes `vite build`, `tsc --noEmit`, and `wrangler deploy --dry-run`.

### Create / Reset the Owner Account

Run in a private terminal with `OWNER_EMAIL` and `OWNER_PASSWORD` (minimum **14 characters**) loaded in your environment:

```sh
read -rp "Owner email " OWNER_EMAIL
read -rsp "Owner password " OWNER_PASSWORD
export OWNER_EMAIL OWNER_PASSWORD
pnpm seed
unset OWNER_PASSWORD OWNER_EMAIL
```

Scan the printed terminal QR code with an authenticator app and store the Base32 backup key privately. For production D1, run `pnpm seed --remote`.

> **Important:** Reseeding replaces the single owner account, rotates the TOTP secret, and immediately invalidates all active dashboard sessions and MCP OAuth grants (`mcp_tokens` / `mcp_codes`). Rotate `MCP_API_TOKEN` separately via Wrangler secrets.

---

## Deploy to Cloudflare

1. **Authenticate Wrangler:**
   ```sh
   pnpm exec wrangler login
   pnpm exec wrangler whoami
   ```
2. **Provision Cloudflare D1:**
   ```sh
   pnpm exec wrangler d1 create ylt
   ```
   Copy the returned `database_id` into the `DB` binding in [`wrangler.jsonc`](wrangler.jsonc).
3. **Create a Public Vercel Blob Store:**
   In Vercel (`Storage → Blob`), create a public store and copy its `BLOB_READ_WRITE_TOKEN`.
4. **Apply Remote Migrations & Seed Owner:**
   Fill in `site.config.ts` and `TURNSTILE_SITE_KEY` in `wrangler.jsonc`, then run:
   ```sh
   pnpm exec wrangler d1 migrations apply ylt --remote
   pnpm seed --remote
   ```
5. **Configure Production Secrets & Deploy:**
   ```sh
   pnpm exec wrangler secret put BLOB_READ_WRITE_TOKEN
   pnpm exec wrangler secret put SESSION_SECRET
   pnpm exec wrangler secret put TURNSTILE_SECRET
   pnpm exec wrangler secret put RESEND_API_KEY
   # Optional: enable Bearer MCP access
   pnpm exec wrangler secret put MCP_API_TOKEN
   pnpm run deploy
   ```
6. **Verify Live Production:**
   Attach your custom domain under **Workers & Pages → Domains & Routes**, confirm the hostname in Turnstile, submit a test enquiry (verifying both D1 inbox and Resend email), upload a test guide image/PDF, and inspect `/og/home.png`.

### Upgrading an Existing Installation

```sh
pnpm install --frozen-lockfile
pnpm migrate
# Back up production D1 first, then apply pending remote migrations:
pnpm exec wrangler d1 migrations apply ylt --remote
pnpm run deploy
```

Upgrading through `0004` preserves owner posts and non-English rows while updating unmodified starter copy and ensuring 6 featured guides (`0005` enables smooth live-slot rotation without displacing drafts/scheduled posts).

To regenerate starter SQL seeds or companion PDFs from `src/content.ts`:

```sh
node scripts/content.mjs
pnpm build
CHROME=/path/to/chromium node scripts/guides.mjs
```

To export a silent H.264 vertical reel compatible with the `faststart` validator (`≤2.5 MB`):

```sh
ffmpeg -i input.mov -an -vf "scale=720:-2" -c:v libx264 -pix_fmt yuv420p -movflags +faststart reel.mp4
```

---

## Connecting Remote MCP Clients

Expose one public HTTPS origin for the Worker and point compatible AI clients to `https://YOUR-DOMAIN/mcp`. Both auth methods grant full owner privileges (`site:manage`), including reading private enquiries and permanent deletion—only authorize trusted clients.

- **ChatGPT & Claude (OAuth 2.1 + PKCE `S256`):** Add a custom remote MCP app/connector pointing to `https://YOUR-DOMAIN/mcp`. Discovery and dynamic registration run automatically. Confirm the displayed callback URI, then approve access using your seeded owner email, password, and a fresh 6-digit TOTP code. Access tokens expire in 1 hour; refresh tokens rotate for up to 30 days.
- **Antigravity & CLI Agents (Bearer Auth):** Generate a strong random secret (`openssl rand -hex 32`), set it via `pnpm exec wrangler secret put MCP_API_TOKEN`, and configure Streamable HTTP with `Authorization: Bearer <token>`. Revoke access anytime by rotating or deleting the secret.

---

## Verification & Testing

Start the local dev server with disposable test keys (`pnpm dev` with no production credentials), then run the sequential verification suite:

```sh
pnpm test
```

> Set `CHROME` if Chromium is outside `/usr/bin/chromium`. Responsive layout screenshots are saved to `work/shots/`.

| Suite Script              | What It Verifies                                                                                                                                                                                                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/media-check.mjs` | Simulated Vercel Blob uploads, magic bytes & `faststart` checks, rollback on partial poster failure, HTTP `206`/`416` byte ranges, PDF inline/attachment headers, and MCP `upload_media`                                                        |
| `scripts/check.mjs`       | Progress bar, header reveal, Three.js/mouse/touch/keyboard dial, WhatsApp modal loop, 6-card rotation, `/blog` filters & search, 5×2 workflow simulator, Turnstile/WhatsApp fallback, reduced-motion, no-JS, `links.mjs`, and `admin-check.mjs` |
| `scripts/shots.mjs`       | Zero horizontal overflow & viewport screenshots across `1440px`, `1920px`, `1280px`, `1024px`, `768px`, `741px`, `390px`, and `360px`                                                                                                           |
| `scripts/mcp-check.mjs`   | CORS preflight, 401 discovery headers, JSON-RPC initialization, all 16 tool schemas, IST scheduling, HTML escaping, 6-guide rotation, plus full OAuth 2.1 DCR + PKCE `S256` + refresh-token rotation                                            |

To unlock the **authenticated Admin CMS, MCP Tool, and OAuth E2E assertions**, seed a disposable local owner and export `MCP_API_TOKEN`, `OWNER_EMAIL`, `OWNER_PASSWORD`, and `OWNER_TOTP` (the Base32 key printed by `pnpm seed`) in your test shell before running `pnpm test`.

---

## Documentation & Author

- **Owner Handbook:** See [`owner-guide.md`](owner-guide.md) for day-to-day publishing, analytics, lead management, and disaster recovery instructions.
- **Built by:** **Ratty Ram** · Web & AI Developer · [@your_life_turner](https://www.instagram.com/your_life_turner/) · `contact@yourlifeturner.com`
