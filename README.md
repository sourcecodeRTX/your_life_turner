# Your Life Turner

A Hono Worker renders the public pages from D1. Workers Assets serves the bundled browser scripts, local fonts, illustrations and styles. Vercel Blob holds WebP images, video reels, posters and PDF downloads. The landing page, Blog and dashboard have separate browser entry points.

## Local setup

Use Node 24 and pnpm 11.25.0. From the project directory run

```sh
pnpm install
pnpm build
pnpm dev
```

Open http://localhost:3000. The dev command builds the assets, applies local migrations and starts Wrangler. Restart `pnpm dev` after changing browser scripts, CSS or environment variables so Wrangler picks up the new asset manifest. The build includes a TypeScript check and dry run of the Worker.

The first migration creates the tables. The second inserts nine Blog guides with prompts. The third adds the featured flag, migrates historical Blog paths and creates OAuth storage. Dates reflect the initial import. The table reservation guide includes Hinglish and Hindi. Other translations fall back to English. Worked examples are screenshots of sample data layouts. Replace them with product screenshots when available. The guide cards use 9:16 covers. About shows the configured reel, a bundled public/reels/featured.mp4 with featured.webp, or the studio illustration. The mascot and studio are original illustrations. The dial loads Three.js on demand, uses GSAP for the snap and transitions, and retains its SVG controls when WebGL is unavailable. The play icon on the first example opens the full WhatsApp conversation.

## Site configuration

Use `site.config.ts` for contact defaults. Check the number, email, HTTPS domain without a trailing slash, location, social URLs, and optional share image. The public Instagram and email links are configured. Empty social links are hidden. Settings saved by the owner in D1 take precedence over these defaults. Set analytics to `consent` to ask readers before collecting events. It starts off.

In `wrangler.jsonc`, confirm the D1 database ID belongs to the intended account and fill in the blank public Turnstile site key. Add your hostname to the Turnstile widget. Verify the sending domain with Resend. The configured professional address sends and receives enquiry mail.

For local testing only put these keys into an untracked `.dev.vars` file. Use separate test values for each environment.

| Name | Purpose |
| --- | --- |
| BLOB_READ_WRITE_TOKEN | Vercel Blob read-write token (`vercel_blob_rw_...`) for owner media uploads and deletions. |
| MCP_API_TOKEN | Optional random, private Bearer token for full access to the management tools. |
| SESSION_SECRET | A random secret of at least 32 characters for session token digests. Generate with `openssl rand -hex 32`. |
| TURNSTILE_SITE_KEY | Public widget key. Set in Wrangler vars for production. |
| TURNSTILE_SECRET | Server verification secret for the same widget. |
| RESEND_API_KEY | Resend key allowed to send mail from your domain. |

When verification is unavailable the form offers a WhatsApp fallback. If D1 saves an enquiry and mail fails, the enquiry stays in the inbox. Without a session secret, dashboard login and OAuth are disabled. Bearer access is separately controlled by MCP_API_TOKEN.

## Create the owner

Use a private terminal. Load OWNER_EMAIL and OWNER_PASSWORD into the environment. A password manager can generate a long unique password. For Bash, use

```sh
read -rp "Owner email " OWNER_EMAIL
read -rsp "Owner password " OWNER_PASSWORD
export OWNER_EMAIL OWNER_PASSWORD
pnpm seed
unset OWNER_PASSWORD OWNER_EMAIL
```

The password must have at least 14 characters. Scan the terminal QR code with an authenticator and store the backup key privately. The command above targets local D1. For production repeat the steps with `pnpm seed --remote`. Reseeding replaces the single account, resets the authenticator and invalidates dashboard sessions and OAuth grants. Rotate MCP_API_TOKEN separately. Keep D1 access private because it holds the authenticator key. Never include .dev.vars or work files in source control.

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

Install the locked dependencies with `pnpm install --frozen-lockfile`. Run `pnpm migrate` locally. Back up the production database, verify the DB binding and apply `pnpm exec wrangler d1 migrations apply ylt --remote` before deploying with `pnpm run deploy`. Existing installations only need 0003. Keep your current owner account. The old Worker writes posts using positional SQL, so pause editing during the upgrade. Verify an upload and both PDF actions against your Blob store.

The editor uses ProseMirror in the dashboard. Each translation still stores a JSON array in `translations.blocks`. Paragraphs, headings and bullet items store plain text with optional formatting runs for bold, italic and HTTPS links. Existing step, prompt, checklist, FAQ, cover and other blocks keep their fields. Legacy reel URLs remain article links. Video and download blocks carry a URL and a plain-text label. The server validates the same data for preview and save. Hono escapes all reader-facing content. Guides without a download have a generated text file under `/blog/:slug/setup.txt`.

Image IDs keep their existing suffix-free format. Images use 480 and 1200 WebP variants capped at 250 KB each. PDF and video IDs include the extension. Video posters use the same base ID with `-480.webp`. The upload endpoint accepts the original image fields or a `file` field for a PDF (5 MB) or MP4/WebM (2.5 MB). A reel also requires its WebP poster. For broad browser support, export silent H.264 MP4, for example

```sh
ffmpeg -i input.mov -an -vf "scale=720:-2" -c:v libx264 -pix_fmt yuv420p -movflags +faststart reel.mp4
```

To change starter content for a fresh installation, edit src/data.ts and src/content.ts and run `node scripts/content.mjs`. This regenerates migration 0002. For existing installations use the editor or a new migration. Keep starter slugs in sync with artwork, example reels and links. To regenerate example screenshots run `pnpm build` then `CHROME=/path/to/chromium node scripts/examples.mjs` and rebuild. The static font in src/font.bin is the Latin Archivo face for PNG rendering. Its OFL license is included.

## Remote MCP

Use one public HTTPS origin for the Worker and connect to `https://YOUR-DOMAIN/mcp`. Both authentication methods grant full owner privileges including private leads and permanent deletion. Only authorize trusted clients. Review proposed changes, especially when processing customer messages.

- **ChatGPT and Claude** — Add a remote MCP app or connector using OAuth. Discovery and dynamic registration run on the Worker. Confirm the displayed callback belongs to the client, then use the seeded owner email, password and a fresh authenticator code. The server requires PKCE S256 and grants `site:manage`. Access tokens expire after an hour. Refresh tokens rotate within a 30-day grant. Removing the grant from `mcp_tokens` revokes it. Rotating SESSION_SECRET invalidates all OAuth grants and dashboard sessions.
- **Antigravity and CLI clients** — Generate a separate random value with `openssl rand -hex 32`, store it privately and set it via `pnpm exec wrangler secret put MCP_API_TOKEN`. Choose Streamable HTTP and include `Authorization: Bearer <token>` in the client's private configuration. Replace or delete this Worker secret to revoke access. Never commit the token or paste it into chat.
- **Media** — `upload_media` takes a filename, MIME type, standard base64 and image alt text. Supply optional WebP variants named `-480.webp` and `-1200.webp` or a video `poster`. A single WebP is reused at both sizes when variants are absent. Videos without posters use the site illustration. Large files may exceed client message limits. The dashboard supports the same storage limits.

## Checks

With the development server running and no production keys, run `pnpm test`. Set CHROME to the Chromium binary if it is outside /usr/bin. Screenshots are written under work/shots. Run against a disposable local D1 database with the original starter guides only. The suite tests the media API with a simulated Blob service, checks local links and assets, and exercises the unavailable-server fallback. For the authenticated composer checks, configure a test SESSION_SECRET before starting the server, seed a disposable local owner and pass OWNER_EMAIL, OWNER_PASSWORD and OWNER_TOTP (the local seed’s Base32 key) in the test process environment. The test uses a fresh authenticator code, publishes a temporary post locally, then deletes it. Wait for the next authenticator interval before repeating. Without these variables the admin checks stop at the sign-in screen.

Export the same disposable MCP_API_TOKEN used by local Wrangler to include initialization, all tool schemas and Bearer D1 lifecycle tests. The local owner variables also enable the OAuth consent, PKCE and token rotation checks. Run the suite sequentially so temporary posts are cleaned up before the link and viewport checks.
