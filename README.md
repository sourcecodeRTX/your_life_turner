# Your Life Turner

A Hono Worker renders the public pages from D1. Workers Assets serves the bundled browser scripts, local fonts, illustrations and styles. Vercel Blob holds WebP images, video reels, posters and PDF downloads. The landing page, Journal and dashboard have separate browser entry points.

## Local setup

Use Node 24 and pnpm 11.25.0. From the project directory run

```sh
pnpm install
pnpm build
pnpm dev
```

Open http://localhost:3000. The dev command builds the assets, applies local migrations and starts Wrangler. Restart `pnpm dev` after changing browser scripts, CSS or environment variables so Wrangler picks up the new asset manifest. The build includes a TypeScript check and dry run of the Worker.

The first migration creates the tables. The second inserts nine starting guides and prompts. Dates reflect the initial import. The table reservation guide includes Hinglish and Hindi. Other translations fall back to English. Worked examples are screenshots of sample data layouts. Replace them with product screenshots when available. The table, visit and bill guides have local example reels. An uploaded reel takes precedence. The mascot and studio are original illustrations. The dial loads Three.js on demand, uses GSAP for the snap and transitions, and retains its SVG controls when WebGL is unavailable. The play icon on the first example opens the full WhatsApp conversation.

## Site configuration

Use `site.config.ts` for contact defaults. Check the number, email, HTTPS domain without a trailing slash, location, social URLs, and optional share image. The public Instagram and email links are configured. Empty social links are hidden. Settings saved by the owner in D1 take precedence over these defaults. Set analytics to `consent` to ask readers before collecting events. It starts off.

In `wrangler.jsonc`, confirm the D1 database ID belongs to the intended account and fill in the blank public Turnstile site key. Add your hostname to the Turnstile widget. Verify the sending domain with Resend. The configured professional address sends and receives enquiry mail.

For local testing only put these keys into an untracked `.dev.vars` file. Use separate test values for each environment.

| Name | Purpose |
| --- | --- |
| BLOB_READ_WRITE_TOKEN | Vercel Blob read-write token (`vercel_blob_rw_...`) for owner media uploads and deletions. |
| SESSION_SECRET | A random secret of at least 32 characters for session token digests. Generate with `openssl rand -hex 32`. |
| TURNSTILE_SITE_KEY | Public widget key. Set in Wrangler vars for production. |
| TURNSTILE_SECRET | Server verification secret for the same widget. |
| RESEND_API_KEY | Resend key allowed to send mail from your domain. |

When verification is unavailable the form offers a WhatsApp fallback. If D1 saves an enquiry and mail fails, the enquiry stays in the inbox. Without a session secret, owner access is disabled.

## Create the owner

Use a private terminal. Load OWNER_EMAIL and OWNER_PASSWORD into the environment. A password manager can generate a long unique password. For Bash, use

```sh
read -rp "Owner email " OWNER_EMAIL
read -rsp "Owner password " OWNER_PASSWORD
export OWNER_EMAIL OWNER_PASSWORD
pnpm seed
unset OWNER_PASSWORD OWNER_EMAIL
```

The password must have at least 14 characters. Scan the terminal QR code with an authenticator and store the backup key privately. The command above targets local D1. For production repeat the steps with `pnpm seed --remote`. Reseeding replaces the single account, resets the authenticator and signs out all sessions. Keep D1 access private because it holds the authenticator key. Never include .dev.vars or work files in source control.

## Deploy to Cloudflare

1. Sign in with `pnpm exec wrangler login`. Confirm the correct account with `pnpm exec wrangler whoami`.
2. Run `pnpm exec wrangler d1 create ylt`. Copy the returned database ID into the existing DB binding in wrangler.jsonc.
3. Create a public Vercel Blob store in Vercel (Storage → Blob) and copy its `BLOB_READ_WRITE_TOKEN`.
4. Fill in the site settings and Turnstile site key. Run `pnpm exec wrangler d1 migrations apply ylt --remote`, then seed the remote owner as described above.
5. Set each secret interactively and deploy.

```sh
pnpm exec wrangler secret put BLOB_READ_WRITE_TOKEN
pnpm exec wrangler secret put SESSION_SECRET
pnpm exec wrangler secret put TURNSTILE_SECRET
pnpm exec wrangler secret put RESEND_API_KEY
pnpm run deploy
```

6. Attach the configured domain under the Worker’s Domains & Routes. Check the hostname on Turnstile, submit a test enquiry and verify both the inbox and the notification. Check a media upload, the public guide, and its share image. The daily Worker trigger purges trash after 30 days and old analytics after 91 days.

## Add a guide

Select **New post** at `/admin`. Category sets the main filter tag. The guide catalog also derives topics for starter guides and filters by available media. Use the formatting toolbar to insert images, attach a PDF or HTTPS download, or add a video at the cursor. See [the owner guide](owner-guide.md) for publishing and scheduling.

## Upgrading an existing installation

No D1 migration, owner reset or new binding is needed for this update. Keep migrations 0001 and 0002 in place. Install the locked dependencies with `pnpm install --frozen-lockfile`. After checking the production DB binding, domain and secrets, run `pnpm run deploy`. Verify a real upload and download on the intended Blob store.

The editor uses ProseMirror in the dashboard. Each translation still stores a JSON array in `translations.blocks`. Paragraphs, headings and bullet items store plain text with optional formatting runs for bold, italic and HTTPS links. Existing step, prompt, checklist, FAQ, cover and other blocks keep their fields. Legacy reel URLs remain article links. Video and download blocks carry a URL and a plain-text label. The server validates the same data for preview and save. Hono escapes all reader-facing content. Guides without a download have a generated text file under `/journal/:slug/setup.txt`.

Image IDs keep their existing suffix-free format. Images use 480 and 1200 WebP variants capped at 250 KB each. PDF and video IDs include the extension. Video posters use the same base ID with `-480.webp`. The upload endpoint accepts the original image fields or a `file` field for a PDF (5 MB) or MP4/WebM (2.5 MB). A reel also requires its WebP poster. For broad browser support, export silent H.264 MP4, for example

```sh
ffmpeg -i input.mov -an -vf "scale=720:-2" -c:v libx264 -pix_fmt yuv420p -movflags +faststart reel.mp4
```

To change starter content for a fresh installation, edit src/data.ts and src/content.ts and run `node scripts/content.mjs`. This regenerates migration 0002. For existing installations use the editor or a new migration. Keep starter slugs in sync with artwork, example reels and links. To regenerate example screenshots run `pnpm build` then `CHROME=/path/to/chromium node scripts/examples.mjs` and rebuild. The static font in src/font.bin is the Latin Archivo face for PNG rendering. Its OFL license is included.

## Checks

With the development server running and no production keys, run `pnpm test`. Set CHROME to the Chromium binary if it is outside /usr/bin. Screenshots are written under work/shots. Run against a disposable local D1 database with the original starter guides only. The suite tests the media API with a simulated Blob service, checks local links and assets, and exercises the unavailable-server fallback. For the authenticated composer checks, configure a test SESSION_SECRET before starting the server, seed a disposable local owner and pass OWNER_EMAIL, OWNER_PASSWORD and OWNER_TOTP (the local seed’s Base32 key) in the test process environment. The test uses a fresh authenticator code, publishes a temporary post locally, then deletes it. Wait for the next authenticator interval before repeating. Without these variables the admin checks stop at the sign-in screen.
