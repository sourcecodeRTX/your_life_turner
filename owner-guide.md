# Managing Your Life Turner

## Sign in privately

Open your domain followed by /admin. Enter your owner email, password and the current six-digit code from your authenticator. Use a fresh code each time. Sign out when finished. After 30 minutes without dashboard requests, sign in again. If a key is missing, open Settings to see what is missing. If you lose your authenticator, follow the owner reset steps in README.md.

## Publish a guide

1. Select **New post** or open an existing title in **Posts**. Enter an English title. The URL slug fills in automatically. Keep existing public slugs stable so shared links work.
2. Pick a category. Choose **9:16 Reel Thumbnail** and add alternative text. Use **Brief Setup Steps** for numbered instructions and **Copyable Prompt** for the text readers can copy. These shortcuts edit the same blocks as the canvas. Open **Summary & level** to add an introduction and the reader’s skill level. Write in the canvas below the toolbar. Select text to format it or add a complete HTTPS link. Press Enter twice to leave a bullet list.
3. Click where the illustration belongs and select **Image**. Choose an existing file or upload one. Enter alternative text describing what matters in the picture. The browser creates two WebP sizes. Click an inserted item to edit or remove it. **More** includes steps, prompts, checklists, callouts, FAQ and cover images.
4. Use **PDF Guide** to choose or upload a PDF up to 5 MB, or paste a direct HTTPS download URL. Give the button a clear name. Test external links while signed out. The other site controls whether a file opens or downloads. Readers can download a text copy if you skip this step.
5. Use **Reel** for an H.264 MP4 with faststart or a WebM up to 2.5 MB. The editor captures a poster. Reels in a post play on its Blog page. Cards use the thumbnail. Files in the public Blob store can be accessed by anyone with the file URL, including uploads for drafts.
6. Use the language menu for Hinglish or Hindi. Choose **Copy English**, translate the text and mark it **Ready**. Missing or draft translations fall back to English.
7. Select **Feature on Landing Page (#guides)** for up to three guides. The homepage shows published selections newest first, or the three latest posts if none are featured. Use **Preview** to review desktop and mobile layouts. New drafts autosave. To go live, select **Published** and click **Publish**. For a future release, select **Scheduled**, enter a future time in India Standard Time and click **Schedule**. Changes to a live guide require **Update**. To take it offline, choose **Draft** and click **Save draft**.

## Share and measure

Open Share & stats in Posts. Copy a tagged link or Instagram caption. WhatsApp, LinkedIn and X open their sharing screens. Review before sending. Export CSV downloads that guide’s views, completion and scroll depths.

Open Posts → Overview and select 7, 30 or 90 days. Completion means a visit reached at least three quarters of a guide. Read time measures time with the page visible. Analytics cover consenting browsers only. The same person on different devices can count more than once. An empty chart can mean tracking is off.

## Enquiries and settings

Open Enquiries to read the submitted details and source. Choose New, Contacted, Proposal sent, Won or Closed. Add private notes and select Save. Check this inbox even when email is unavailable. WhatsApp conversations stay in WhatsApp.

Use Settings to change the WhatsApp number, professional address, domain, location, social pages, share image and analytics consent. Include the country code in the number and use digits only. Use complete HTTPS links. Verify the sending domain before changing the email.

In **Settings → Featured Landing Reel Video**, choose an uploaded video or upload a silent vertical reel. Set its caption and optionally choose a separate poster. Save and check About. Readers who prefer reduced motion see the poster.

## Connect a private assistant

**Settings → MCP Access Info** shows the endpoint and which sign-in methods are configured. In ChatGPT or Claude, add the HTTPS `/mcp` URL as a remote connector with OAuth. Check the callback address before signing in with your owner credentials and a fresh authenticator code. For Antigravity, set a private token with `pnpm exec wrangler secret put MCP_API_TOKEN` and configure the same URL with the HTTP header `Authorization: Bearer <token>`. Keep credentials in secret storage. Either connection can read private enquiries and change the site. Start with `list_posts` and review changes before approving them.

## Recover work

In Posts, select one or more guides for a bulk action. Filter by Trash to restore a guide within 30 days. Permanent deletion requires its exact slug and cannot be undone. Settings → Audit history records publishing, scheduling, trash, restore and deletion. In Media, check the guides listed under each file before deleting it. Replace a file everywhere it appears before removing the old file.
