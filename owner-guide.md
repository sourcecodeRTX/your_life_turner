# Managing Your Life Turner

## Sign in privately

Open your domain followed by /admin. Enter your owner email, password and the current six-digit code from your authenticator. Use a fresh code each time. Sign out when finished. After 30 minutes without dashboard requests, sign in again. If a key is missing, open Settings to see what is missing. If you lose your authenticator, follow the owner reset steps in README.md.

## Publish a guide

1. Choose **New post** or open a title in **Posts**. Enter a title and pick a category. The first save sets a permanent URL. If that URL is taken, the site adds a number.
2. Choose a JPG, PNG or WebP under **9:16 Thumbnail**. A vertical image fits best. The browser creates two WebP sizes and uses the title as alternative text.
3. Under **Guide PDF**, upload a PDF up to 5 MB or paste an HTTPS link. Use **Replace** or **Remove** to change it. Readers open a hosted PDF in a new tab and can save it there. External sites control whether their links open or download. Without a PDF, the guide card offers a text copy.
4. Write in **Post Content**. Your first paragraph supplies the card summary. Use the toolbar for headings, bold, italic, bullets and HTTPS links. Press Enter twice to leave a list. Select **Image** to upload at the cursor. Select an image and press Delete to remove it. Uploaded files are public even on drafts.
5. Check **Feature on Landing Page (#guides)** to show a guide in the landing page’s six featured slots. Published selections appear newest first; when a seventh guide is published as featured, the oldest featured guide automatically unfeatures and stays in the Blog by publish date. If none are selected, the latest six appear.
6. Use **Preview** to check desktop and mobile layouts. Titled drafts autosave. Choose **Published** and click **Publish** to go live. Use **Update** for later changes or **Draft** and **Save draft** to take a post offline. The MCP tool `schedule_post` can schedule future releases.

## Share and measure

Open Share & stats in Posts. Copy a tagged link or Instagram caption. WhatsApp, LinkedIn and X open their sharing screens. Review before sending. Export CSV downloads that guide’s views, completion and scroll depths.

Open Posts → Overview and select 7, 30 or 90 days. Completion means a visit reached at least three quarters of a guide. Read time measures time with the page visible. Analytics cover consenting browsers only. The same person on different devices can count more than once. An empty chart can mean tracking is off.

## Enquiries and settings

Open Enquiries to read the submitted details and source. Choose New, Contacted, Proposal sent, Won or Closed. Add private notes and select Save. Check this inbox even when email is unavailable. WhatsApp conversations stay in WhatsApp.

Use Settings to change the WhatsApp number, professional address, domain, location, social pages, share image and analytics consent. Include the country code in the number and use digits only. Use complete HTTPS links. Verify the sending domain before changing the email.

In **Settings → Featured Landing Reel Video**, upload a silent vertical MP4 with faststart or WebM up to 2.5 MB. The site generates its poster. Set the caption. Save and check About. Readers who prefer reduced motion see the poster.

## Connect a private assistant

**Settings → MCP Access Info** shows the endpoint and which sign-in methods are configured. In ChatGPT or Claude, add the HTTPS `/mcp` URL as a remote connector with OAuth. Check the callback address before signing in with your owner credentials and a fresh authenticator code. For Antigravity, set a private token with `pnpm exec wrangler secret put MCP_API_TOKEN` and configure the same URL with the HTTP header `Authorization: Bearer <token>`. Keep credentials in secret storage. Either connection can read private enquiries and change the site. Start with `list_posts` and review changes before approving them.

## Recover work

In Posts, select one or more guides for a bulk action. Filter by Trash to restore a guide within 30 days. Permanent deletion requires its exact slug and cannot be undone. Settings → Audit history records publishing, scheduling, trash, restore and deletion. Replace a file everywhere it appears before removing the old file.
