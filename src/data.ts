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
};
export type Translation = {
  title: string;
  excerpt: string;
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
export const workflows = [
  [
    "WhatsApp booking",
    "A table request waits in a busy chat.",
    "Check availability and confirm an open table.",
    [
      ["wa", "WhatsApp", "4 seats · 8 PM"],
      ["Search", "Check slots", "1 table free"],
      ["Calendar", "Book table", "Table 07"],
      ["Send", "Send reply", "Confirmed"],
    ],
  ],
  [
    "AI lead reply",
    "Staff answer each question from scratch.",
    "Draft a reply from verified shop information.",
    [
      ["MessagesSquare", "New lead", "Size M?"],
      ["Sparkle", "AI assistant", "Check inventory"],
      ["ShoppingBag", "Stock lookup", "3 in stock"],
      ["wa", "Draft reply", "M available"],
    ],
  ],
  [
    "Invoice sync",
    "You calculate each bill by hand.",
    "Update totals and log the sale in a spreadsheet.",
    [
      ["ReceiptText", "New order", "2 × ₹600"],
      ["CodeXml", "Add delivery", "+ ₹50"],
      ["FileText", "Google Sheets", "Row 14 added"],
      ["CheckCheck", "Invoice ready", "₹1,250"],
    ],
  ],
  [
    "Property visits",
    "You call back and compare calendars.",
    "Buyers choose a time and receive an invitation.",
    [
      ["Globe", "Visit request", "Friday"],
      ["Search", "Find slot", "11 AM free"],
      ["CalendarCheck", "Add event", "30 min"],
      ["Mail", "Send invite", "Delivered"],
    ],
  ],
  [
    "Class sign-up",
    "You copy requests into a notebook.",
    "Add each new student to the class roster.",
    [
      ["FileText", "New form", "Monday yoga"],
      ["ListChecks", "Check seats", "2 open"],
      ["Clipboard", "Update roster", "1 row added"],
      ["Mail", "Email coach", "Sent"],
    ],
  ],
] as const;

// Native equivalents use built-in tools or small scripts.
export const nativeFlows = [
  [
    "Staff retype the same booking questions.",
    "Use a saved WhatsApp Business reply and confirm after checking the diary.",
    [
      ["wa", "Quick reply", "/table"],
      ["Search", "Check diary", "8 PM open"],
      ["Calendar", "Save slot", "Table 07"],
      ["Send", "Confirm", "4 seats"],
    ],
  ],
  [
    "Finding a size means scrolling through old chats.",
    "Look up the live stock sheet and send a checked reply with a saved shortcut.",
    [
      ["wa", "Size enquiry", "Size M?"],
      ["FileText", "Sheets filter", "Size = M"],
      ["ShoppingBag", "Check stock", "3 left"],
      ["Send", "Quick reply", "/available"],
    ],
  ],
  [
    "You copy totals from the order sheet to an invoice.",
    "Sheet formulas and an Apps Script trigger create the invoice on submission.",
    [
      ["FileText", "Google Form", "2 × ₹600"],
      ["ReceiptText", "SUM + fee", "+ ₹50"],
      ["CodeXml", "Apps Script", "On submit"],
      ["CheckCheck", "PDF invoice", "₹1,250"],
    ],
  ],
  [
    "A buyer waits for your team to suggest times.",
    "A shared Google Calendar booking page offers free slots and sends the invite.",
    [
      ["Globe", "Booking link", "Friday"],
      ["Calendar", "Calendar", "Free slots"],
      ["Clock", "Pick a time", "11 AM"],
      ["Mail", "Auto-invite", "30 min"],
    ],
  ],
  [
    "A coach checks each message for new sign-ups.",
    "Link Forms to Sheets and use Apps Script to check capacity and notify the coach.",
    [
      ["FileText", "Google Form", "Yoga"],
      ["Clipboard", "Sheets row", "Monday"],
      ["CodeXml", "Apps Script", "Check seats"],
      ["Mail", "Email coach", "1 added"],
    ],
  ],
] as const;
