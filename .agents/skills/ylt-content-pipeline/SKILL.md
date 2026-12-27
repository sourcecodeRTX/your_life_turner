---
name: ylt-content-pipeline
description: Generate script-aligned, SEO & GEO optimized Hinglish/English articles (with Meta Description, SEO Title, URL Slug, Focus Keywords, FAQ schema blocks, and CMS/MCP formatting) plus visual, icon-rich, interactive 6-page A4 HTML/PDF guides for Your Life Turner.
---

# Your Life Turner — Script-to-Article & Interactive Visual PDF Pipeline

Use this workflow whenever the user provides a Reel/YouTube script, topic prompt, or request to create a blog guide + PDF lead magnet for **Your Life Turner** (`yourlifeturner.in`).

---

## Step 1: Analyze the User's Script First (Zero Contradictions)

Before writing a single heading, read the user's script and lock down:
1. **Audience & Skill Premise**:
   - Does the script target someone who *already knows coding* (e.g. `"अगर तुम कोडिंग सीख चुके हो..."`), a *no-code/AI beginner* (`"Bina coding ke..."`), or a *local business owner*?
   - **Never contradict the script.** If the script says "if you learned coding", frame the article and PDF around building the solution cleanly with code (Apps Script / HTML dashboard / Sheets) + AI acceleration—not "without coding".
2. **Core Niche & Local Context**: Identify the business type (PG/Hostel, Salon, Gym, Coaching, Real Estate, Clinic, Restaurant) and Indian hubs where relevant.
3. **Exact Pain Points & Promise**: Extract every pain point and feature promised in the script (e.g., 2-day advance rent reminder, auto electricity split, empty bed/enquiry tracking, ₹10,000–₹15,000 one-time setup, CTA comment keyword).
4. **Honest & Grounded Tone**: Keep promises realistic—never guarantee earnings or overnight income; emphasize problem-solving, testing, and client support.

### Humanization Rules (Avoid AI-Sounding Writing)
Write like a real Indian developer/creator explaining a practical build over chai—never like translated corporate documentation:
- **Zero em-dash (`—`) spam**: Avoid overusing `—` inside sentences; use natural commas, colons, or short crisp sentences instead.
- **No corporate buzzwords**: Replace words like *"operational headaches"*, *"Code Acceleration"*, *"Lead Pipeline"*, *"seamless integration"*, or *"recurring SaaS expenditure"* with everyday Hinglish words (*"rozana ki dikkat"*, *"hisaab"*, *"jhijhak"*, *"sir-dard"*, *"har mahine ka kharcha"*).
- **Relatable Indian scenarios**: Ground bullets in real moments (e.g., 10 tareekh ko rent maangne mein ajeeb lagna, meter bill par ₹50–100 ki behas, purani WhatsApp chats mein lead kho jaana).
- **100% Editable Blocks in `/admin`**: When saving via MCP (`create_or_update_post`), use `"heading"`, `"paragraph"`, `"bullet"`, and `"prompt"` blocks (avoid opaque atom blocks like `type: "faq"` so the owner can freely edit every question/answer inside the `/admin` ProseMirror canvas).
- **Do NOT attach PDFs or thumbnails via MCP** unless the user explicitly provides or asks to upload them; leave them empty so the owner can upload manually in `/admin`.

---

## Step 2: Generate the SEO & GEO Article (CMS `/admin` & `/mcp` Compatible)

Produce structured output matching the fields in `d:\your-life-turner\src\admin.ts` and `d:\your-life-turner\src\mcp.ts`:

### A. Metadata Block (Ready for `/admin` → SEO & GEO Metadata)
- **Title (H1)**: Clear, outcome-focused headline matching the script's angle.
- **SEO Title** (`seo_title`, max 60 chars): Crisp Google SERP headline.
- **Meta Description** (`meta_description`, 140–160 chars): Summarizes tool stack + target audience + core benefit cleanly.
- **URL Slug** (`slug`, lowercase `a-z0-9-`, no `/blog/` prefix): Short, descriptive keyword slug (e.g., `pg-management-system-google-sheets-hinglish-guide`).
- **Focus Keywords** (`focus_keywords`, comma-separated): 5–8 natural terms combining global/local intent and Hinglish search phrases.
- **Category**: Pick strictly from `Beginner` | `Websites` | `Automation` | `AI Prompts` | `Business Setup`.

### B. GEO & SEO Article Structure
Format the article for both human readability (Hinglish or clean English as requested) and **AI Search / GEO (Google AI Overviews, Perplexity, ChatGPT)**:
1. **Direct Answer Opening (First 2 Paragraphs)**: Clearly define who the system is for, what stack runs it (e.g., ₹0/month Google Sheets + Apps Script), and what business bottlenecks it solves.
2. **Structured `##` H2 Sections**:
   - **1. Local Owner ki Asli Problems**: Bullet points with bold labels matching the script.
   - **2. Zero-Cost / Practical Tech Stack**: Clear component-by-component breakdown.
   - **3. Exact Data / Sheet / Dashboard Structure**: Exact tab names, column letters/headers, and copy-paste formulas (`=IFERROR(...)`).
   - **4. Step-by-Step Automation / Code + Copyable Master AI Prompt**: Include a clean `prompt` block (`type: "prompt"`) whenever the guide includes a prompt for users or developers—it automatically renders inside a framed Prompt box with the **Copy prompt** button directly below it.
   - **5. Client Demo, Pitch & Realistic Pricing**: Practical 2-minute live demo advice + honest pricing scope.
3. **GEO FAQ Section (3–4 Q&As)**: Write 3–4 crisp Question + Direct Answer pairs using editable `paragraph` blocks (bold question + clear direct answer) when saving via MCP so every line stays editable inside `/admin`.
4. **Grounded Final Note**: Clear, realistic closing + subtle CTA aligned with the script (e.g. comment keyword or WhatsApp setup help).

If the user asks to save/publish to the website, use `create_or_update_post` (always defaulting to `"draft"` unless the user explicitly asks to publish) passing `seo_title`, `meta_description`, `focus_keywords`, `slug`, `category`, and structured `blocks`.

---

## Step 3: Build the Interactive Visual 6-Page A4 HTML → PDF Guide

Every PDF guide MUST feel like a designed **Your Life Turner** playbook—never plain text boxes on white backgrounds.

### Brand & Visual Rules
- **Palette**: Signature yellow `#FFD400`, ink black `#111111`, warm cream `#FFFDF7` / `#FFF8D6`, Sheets green `#16A34A`, WhatsApp `#25D366`, alert coral `#CF3927`, `1.5px` solid `#111111` borders with crisp `3px 3px 0 #111111` offset cards.
- **Typography**: `Bricolage Grotesque` (display headings), `DM Sans` (body), `JetBrains Mono` (code, formulas, column letters) with `Inter, system-ui, sans-serif` fallbacks.
- **Self-Contained Inline SVGs**: Use crisp inline SVG icons on **every** pain-point card, tech stack item, flowchart step/arrow (`▼`), setup instruction, and checklist item. Never depend on external icon CDNs.
- **Interactive Browser Controls (`.no-print` hidden when printing)**:
  - Top floating page-jump pill bar (`1 Cover`..`6 Pitch`) + `Save as PDF (6 Pages)` button (`window.print()`).
  - One-click **Copy** buttons on every formula and on the Master AI Prompt terminal card.
  - At least one **Interactive Preview / Simulator** tailored to the niche (e.g., WhatsApp Rent vs Bill message switcher on Page 3, live formula calculator on Page 4, clickable Pre-Delivery Checklist on Page 6).

### Fixed 6-Page A4 Architecture
1. **Page 1 — Dark Hero Cover**: Brand badge + bold headline + 2-column hero with a **System Snapshot Architecture Diagram** (3 connected nodes with SVG arrows) + 3-stat bottom KPI strip.
2. **Page 2 — Problems & Tech Stack**: 3 icon-badged problem cards + 2×2 Tech Stack grid with category tags and SVG icons.
3. **Page 3 — End-to-End Workflow & Phone/Email Mockup**: Vertical flowchart with directional SVG arrows (`▼`) + 3 filter/decision cards + side-by-side **Morning Email Digest** & **WhatsApp Mobile Bubble Mockup**.
4. **Page 4 — Exact Sheet / System Structure**: Realistic **Google Sheets Window Frame** (column letters `A–I`, `fx` bar, colored status pills, green bottom sheet tabs) + Tab schemas + `.no-print` live calculator/tester.
5. **Page 5 — Master AI Prompt / Code & 4-Step Activation**: Dark macOS-style prompt terminal + Copy button + 2×2 visual setup cards + 3-column troubleshooting quick-fixes strip.
6. **Page 6 — Client Pitch, Checklist & Final Note**: 3 numbered pitch cards + exact spoken/WhatsApp pitch bubble + interactive 4-item Pre-Delivery Checklist + dark Final Note callout + yellow branded footer.

### Print Verification Checklist (Before Delivering)
- Set `@page { size: A4; margin: 0; }` and `.page { width: 210mm; height: 297mm; overflow: hidden; page-break-after: always; break-after: page; }` with `-webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;`.
- Export or print via headless Chrome/Playwright (`preferCSSPageSize: true, printBackground: true`) and inspect rendered pages to verify **exact 6 pages** with zero spillover to Page 7 and zero clipped content.
