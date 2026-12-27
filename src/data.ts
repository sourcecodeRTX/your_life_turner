export const MAX_MEDIA_BYTES = 250_000;
export const turns = [
  ["Missed calls", "Booked visits"],
  ["Paper bill", "Automatic invoice"],
  ["Printed menu", "QR menu"],
  ["Skill-less", "Skillful builder"],
];
export const types = [
  "Restaurant",
  "Real estate",
  "Retail or fashion",
  "Gym or fitness",
  "Clinic",
  "Coaching",
  "Other",
];
export const needs = [
  "Website",
  "Automation",
  "AI assistant",
  "Business software",
  "Digital setup",
  "Not sure",
];
export const categories = [
  "Beginner",
  "Websites",
  "Automation",
  "AI Prompts",
  "Business Setup",
];
export type Run = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  href?: string;
};
export type Block = {
  runs?: Run[];
  url?: string;
  type: string;
  text: string;
  detail?: string;
  image?: string;
  alt?: string;
  align?: "justify";
};
export type Translation = {
  title: string;
  excerpt: string;
  seo_title?: string;
  meta_description?: string;
  focus_keywords?: string;
  status: string;
  blocks: Block[];
};
export function summary(blocks: Block[]) {
  const intro =
    blocks.find((b) => b.type === "paragraph" && b.text.trim())?.text.trim() ||
    "";
  return intro.length > 160 ? intro.slice(0, 159).trimEnd() + "…" : intro;
}
// A legacy introduction may contain text that isn't in the writing canvas.
export function introduction(t: Translation) {
  return t.excerpt === summary(t.blocks) ? "" : t.excerpt;
}
export type Post = {
  id: number;
  slug: string;
  category: string;
  level: string;
  publish: number | null;
  trash: number | null;
  featured?: number;
  updated: number;
  translations: { en: Translation };
};

// Each pair traces the same example with connected apps or built-in tools.
type FlowStep = [icon: import("./common").Icon, label: string, detail: string];
type FlowMode = {
  before: [tag: string, description: string];
  after: [tag: string, description: string];
  steps: [FlowStep, FlowStep, FlowStep, FlowStep];
};

export const workflows = [
  {
    name: "WhatsApp booking",
    layout: "booking",
    n8n: {
      before: ["Chat queue", "A table request waits in a busy inbox."],
      after: [
        "Automatic reply",
        "Check the calendar and confirm only when a table is reserved.",
      ],
      steps: [
        [
          "wa",
          "WhatsApp",
          "The webhook receives a request for four seats at 8 PM.",
        ],
        [
          "Search",
          "Check slots",
          "One table fits the party. A full house would route the request to the waitlist.",
        ],
        [
          "CalendarCheck",
          "Lock table",
          "The calendar reserves Table 07 for four at 8 PM.",
        ],
        [
          "Send",
          "Confirmation",
          "WhatsApp sends the table number and time to the guest.",
        ],
      ],
    },
    native: {
      before: ["Typed replies", "Staff retype the same booking questions."],
      after: [
        "Saved reply",
        "Check the diary, then send a WhatsApp Business quick reply.",
      ],
      steps: [
        ["wa", "Guest chat", "Read the guest’s message in WhatsApp Business."],
        [
          "Search",
          "Check diary",
          "Look up the 8 PM entries and find one free table.",
        ],
        [
          "NotebookPen",
          "Save slot",
          "Write the party size and time beside Table 07.",
        ],
        [
          "wa",
          "Quick reply",
          "Choose /table, fill in the booking details and tap Send.",
        ],
      ],
    },
  },
  {
    name: "AI lead reply",
    layout: "stock",
    n8n: {
      before: ["Blank draft", "Staff answer each size question from scratch."],
      after: [
        "AI draft",
        "An assistant checks live stock and drafts a reply for review.",
      ],
      steps: [
        [
          "MessagesSquare",
          "New lead",
          "A shopper asks about the blue shirt in medium.",
        ],
        [
          "Sparkle",
          "AI assistant",
          "The assistant extracts the colour and size, then requests a stock check.",
        ],
        [
          "ShoppingBag",
          "Stock lookup",
          "The inventory sheet returns three blue shirts in size M.",
        ],
        [
          "wa",
          "Draft reply",
          "The assistant includes the verified count in a draft for staff approval.",
        ],
      ],
    },
    native: {
      before: [
        "Chat history",
        "Finding a size means scrolling through old messages.",
      ],
      after: [
        "Sheet filter",
        "Filter the stock sheet and personalise a saved reply.",
      ],
      steps: [
        ["wa", "Size enquiry", "Read the request for a blue shirt in size M."],
        [
          "Search",
          "Filter Sheets",
          "Select blue and size M in the shop’s saved filter view.",
        ],
        [
          "ShoppingBag",
          "Check stock",
          "Read the matching row and verify three shirts remain.",
        ],
        [
          "Send",
          "Quick reply",
          "Insert /available and add the quantity before sending.",
        ],
      ],
    },
  },
  {
    name: "Invoice sync",
    layout: "billing",
    n8n: {
      before: [
        "Manual totals",
        "You calculate delivery and copy each bill by hand.",
      ],
      after: [
        "Linked records",
        "One order updates the sales sheet and creates a matching invoice.",
      ],
      steps: [
        [
          "ReceiptText",
          "New order",
          "The order webhook receives two items at ₹600 each.",
        ],
        ["CodeXml", "Add delivery", "n8n adds ₹50 to the ₹1,200 subtotal."],
        [
          "FileText",
          "Google Sheets",
          "The Sheets connector writes ₹1,250 to row 14.",
        ],
        [
          "CheckCheck",
          "Invoice ready",
          "The billing app issues invoice 014 for ₹1,250.",
        ],
      ],
    },
    native: {
      before: [
        "Copy and paste",
        "You transfer each total from a sheet to an invoice.",
      ],
      after: [
        "Sheet formula",
        "A form submission runs a formula and an Apps Script PDF template.",
      ],
      steps: [
        [
          "FileText",
          "Order form",
          "A Google Form records two items at ₹600 each.",
        ],
        [
          "ReceiptText",
          "Sheet formula",
          "The total column multiplies quantity by price and adds delivery.",
        ],
        [
          "CodeXml",
          "Apps Script",
          "An on-submit trigger reads the ₹1,250 total from row 14.",
        ],
        [
          "FileText",
          "PDF invoice",
          "The script fills the invoice template and saves a PDF to Drive.",
        ],
      ],
    },
  },
  {
    name: "Property visits",
    layout: "visit",
    n8n: {
      before: ["Call back", "Agents call buyers to compare calendars."],
      after: [
        "Calendar sync",
        "A buyer picks a free slot and the listing agent’s calendar updates.",
      ],
      steps: [
        [
          "MapPin",
          "Visit request",
          "The listing form passes Flat 4B and Friday to n8n.",
        ],
        [
          "Clock",
          "Free slots",
          "The buyer chooses 11 AM from the agent’s available times.",
        ],
        [
          "Calendar",
          "Add event",
          "The calendar connector blocks 11 to 11:30 AM on Friday.",
        ],
        [
          "Mail",
          "Send invite",
          "The email includes the address and a calendar invitation.",
        ],
      ],
    },
    native: {
      before: [
        "Back and forth",
        "A buyer waits for an agent to suggest times.",
      ],
      after: [
        "Booking link",
        "A Google Calendar booking page handles the slot and invitation.",
      ],
      steps: [
        [
          "Globe",
          "Booking page",
          "The buyer opens the Friday booking link for Flat 4B.",
        ],
        [
          "Clock",
          "Pick a time",
          "Calendar shows open times and the buyer selects 11 AM.",
        ],
        [
          "CalendarCheck",
          "Reserve slot",
          "The booking page removes the next 30 minutes from availability.",
        ],
        [
          "Mail",
          "Auto-invite",
          "Google Calendar sends the event to the buyer and agent.",
        ],
      ],
    },
  },
  {
    name: "Class sign-up",
    layout: "signup",
    n8n: {
      before: [
        "Paper list",
        "You copy sign-ups into a notebook and message the coach.",
      ],
      after: [
        "Two updates",
        "An accepted registration updates the roster and alerts the coach.",
      ],
      steps: [
        [
          "FileText",
          "Registration",
          "A form webhook receives Mira’s request for Monday yoga.",
        ],
        [
          "ListChecks",
          "Check seats",
          "18 of 20 seats are taken. Mira qualifies for a place.",
        ],
        [
          "Clipboard",
          "Update roster",
          "The roster connector adds Mira as student 19.",
        ],
        [
          "Mail",
          "Notify coach",
          "The coach receives Mira’s name and the remaining seat count.",
        ],
      ],
    },
    native: {
      before: [
        "Inbox checks",
        "The coach checks every message for new students.",
      ],
      after: [
        "Form trigger",
        "Forms feeds a sheet where Apps Script checks seats and emails the coach.",
      ],
      steps: [
        [
          "FileText",
          "Google Form",
          "Mira selects Monday yoga on the registration form.",
        ],
        [
          "CodeXml",
          "Apps Script",
          "The form trigger counts 18 confirmed rows against a limit of 20.",
        ],
        [
          "Clipboard",
          "Sheets roster",
          "The script marks Mira confirmed in the next roster row.",
        ],
        [
          "Mail",
          "Gmail alert",
          "A template emails the coach that one seat remains.",
        ],
      ],
    },
  },
] satisfies {
  name: string;
  layout: "booking" | "stock" | "billing" | "visit" | "signup";
  n8n: FlowMode;
  native: FlowMode;
}[];
