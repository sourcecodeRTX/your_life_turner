import type { Block } from "./data.ts";

const guides = [
  {
    slug: "claude-video",
    category: "AI Prompts",
    cover: "6149755400048284827",
    title: "How I Make Videos with Claude Without Any Coding Skill",
    intro:
      "I use Claude to plan a short reel, then record the voice and assemble the clips in a phone editor.",
    heading: "Start with a 20-second script",
    steps: [
      "Pick one question a customer asks. Try “How do I book a table?” and use the first prompt to draft the narration.",
      "Read the script aloud. Cut anything that pushes it past 20 seconds. Record your own voice or use a voice you have permission to use in ElevenLabs.",
      "Run the second prompt with the finished script. Import the voice track into a vertical 9:16 project and match each shot to a line of audio.",
      "Add captions and watch once with the sound off. Check the spelling, then export at 1080 × 1920.",
    ],
    prompts: [
      "Write a 45-word voiceover answering [question] for [audience]. Open with the question, show one example and close with a single action.",
      "Turn [script] into four shots I can film on my phone. Give each shot a duration and a caption of five words or fewer. Keep the total to 20 seconds.",
    ],
  },
  {
    slug: "first-automation-client",
    category: "Business Setup",
    cover: "6149755400048284828",
    title: "Learned AI Automation, But No Paid Clients Yet? Do These 3 Things",
    intro:
      "Show a local owner how one missed enquiry could turn into a booking with a short, working demo.",
    heading: "The three-step local business demo",
    steps: [
      "Choose five nearby businesses in one trade. For a salon, ask what happens when someone requests a slot after closing.",
      "Build a demo with fictional bookings. Record a 30-second screen capture showing the request, a suggested time and a handoff to staff.",
      "Ask permission to share the clip. Offer a one-week trial with a clear end date. Agree on one measure, such as replies sent within five minutes, and quote the ongoing cost before the trial starts.",
    ],
    prompts: [
      "Draft a friendly message to a [business type] owner asking if I can share a short demo of [task]. Mention [specific observation]. Keep it under 50 words and avoid promises about sales.",
    ],
  },
  {
    slug: "claude-free",
    category: "AI Prompts",
    cover: "6149755400048284829",
    title: "How to Use Claude Features for Free Without a Subscription",
    intro:
      "Try a task on Claude’s free plan first. The desktop app, developer settings and API access serve different purposes.",
    heading: "Check what your setup needs",
    steps: [
      "Install Claude Desktop from the official Claude site. Sign in on the free plan and try the prompt below. Save your draft before you reach a usage limit.",
      "For a local integration, check the Developer section in Settings. Only enable developer mode if your version and the connector’s official instructions require it.",
      "If a connector needs a third-party API, check its free allowance and billing terms. Set a spending limit and enter the key only in the connector’s secure settings.",
      "Test with fictional data. Developer mode does not unlock paid Claude features, and API usage may cost extra even without a subscription.",
    ],
    prompts: [
      "Write the opening section of a one-page website for [business]. Include one headline, a short explanation of [service] and one booking button label. Use only the details I provided.",
    ],
  },
  {
    slug: "real-estate-automation",
    category: "Automation",
    cover: "6149755400048284830",
    title: "Real Estate Business Automation Setup for More Leads",
    intro:
      "Connect an instant reply, verified property details and a booking calendar so buyers can arrange a visit.",
    heading: "From the first message to a site visit",
    steps: [
      "Connect your enquiry form to an n8n form trigger. Save a test enquiry with a listing ID and permission to reply.",
      "Look up that ID in your listings sheet. Send the current price, area and brochure. Route missing or outdated listings to an agent.",
      "Ask for the buyer’s budget range, preferred area and move-in date. Use these preferences to suggest suitable listings and offer a human follow-up.",
      "Share a booking link with live availability. Confirm only after the calendar records the slot. Test two requests for the same time.",
    ],
    prompts: [
      "Write a brief first reply using [verified listing details]. Ask for [missing preference] and offer [booking link]. Leave out unverified facts and never promise a slot.",
    ],
  },
  {
    slug: "table",
    category: "Automation",
    title: "Set up a WhatsApp booking reply for your restaurant",
    intro:
      "Save one reply that collects the date, time and party size before staff check the booking diary.",
    heading: "Test a request for four seats",
    steps: [
      "Write down your opening hours and the largest group you can seat together. Use the prompt to draft a reply.",
      "Open Business tools in WhatsApp Business. Choose Quick replies, add your message and save it as /table.",
      "Ask a colleague to request four seats for tonight. Type /table in the chat, select the reply and send it.",
      "Check the requested time in your diary. Record the reservation before sending a separate confirmation.",
    ],
    prompts: [
      "Draft a WhatsApp reply for [restaurant] open [hours]. Ask for the date, time and party size. Say that staff will check availability before confirming. Keep it under 40 words.",
    ],
  },
  {
    slug: "menu",
    category: "Websites",
    title: "Make a QR menu guests can open on a phone",
    intro:
      "Publish a menu at one stable link so you can change prices without printing a new QR code.",
    heading: "Check the menu from a guest’s phone",
    steps: [
      "Put each dish and price on a separate line in a document. Group dishes by meal and check every price against your printed menu.",
      "Share the document as view-only for anyone with the link. Open it in a private browser window to check that it works without signing in.",
      "Use the browser’s share menu to create a QR code for that link. Print one test copy with a clear white margin.",
      "Scan it on a second phone over mobile data. Update a price and scan again to confirm the same code shows your change.",
    ],
    prompts: [
      "Organise [menu items and prices] into short sections for a phone screen. Preserve every price and dish name. Flag missing prices and do not guess allergens.",
    ],
  },
];

export const starter = guides.map(
  ({ slug, category, cover, title, intro, heading, steps, prompts }) => {
    const blocks: Block[] = [];
    if (cover)
      blocks.push({
        type: "cover",
        text: "",
        image: "/art2/" + cover + ".jpg",
        alt: title,
      });
    blocks.push(
      {
        type: "download",
        text: slug + ".pdf",
        url: "/guides/" + slug + ".pdf",
      },
      { type: "paragraph", text: intro },
      { type: "heading", text: heading },
      ...steps.map((text) => ({ type: "bullet", text })),
      {
        type: "heading",
        text: prompts.length > 1 ? "Two prompts to try" : "Try this prompt",
      },
      {
        type: "paragraph",
        text: "Open Guide (PDF) above to keep a copy. Replace the words in brackets with your example, then paste the prompt into your AI chat.",
      },
      ...prompts.map((text) => ({ type: "prompt", text })),
    );
    return { slug, category, title, excerpt: intro, blocks };
  },
);
