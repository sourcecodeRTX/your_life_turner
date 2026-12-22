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
export const languages = { en: "English", "en-IN": "Hinglish", hi: "हिन्दी" };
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
export type Post = {
  id: number;
  slug: string;
  category: string;
  level: string;
  publish: number | null;
  trash: number | null;
  featured?: number;
  updated: number;
  translations: Record<string, Translation>;
};
export const recipes = [
  [
    "table",
    "Restaurant",
    "Table reservations",
    "A booking message",
    "A checked reservation",
    "Message|Check slot|Book",
    "Set up a WhatsApp booking reply for your restaurant",
    1,
    2,
    "Write a short WhatsApp reply to a table request. Ask for date, time and party size. Say that staff will check availability before confirming. Opening hours: [hours].",
    "Check hours|Write down opening times and the largest table size. Decide who can confirm seats.",
    "Save your reply|In WhatsApp Business open Business tools, then Quick replies. Tap +, paste your edited reply and save it as /table.",
    "Check the diary|In a test chat type /table and select the reply. Check the requested time in your diary, add the booking and send a separate confirmation.",
    "Never promise a table in an automatic greeting. A quick reply needs someone to send it.",
  ],
  [
    "visit",
    "Real estate",
    "Property visit planner",
    "A buyer’s preferred time",
    "A visit on the calendar",
    "Enquiry|Find slot|Visit",
    "Let buyers book a property visit online",
    0,
    1,
    "Write a booking page description for [property type] in [area]. Include visit length, meeting point and what to bring. Do not include a private address.",
    "Set visit windows|Choose days when the property is open. Leave time between visits for travel.",
    "Create a schedule|On a computer open Google Calendar. Choose Create, then Appointment schedule. Enter a title, duration and your available hours.",
    "Share a link|Save and open the booking page. Copy its link into a test message and use a second email to reserve a time.",
    "Avoid sharing your private calendar. Use the public booking page link.",
  ],
  [
    "bill",
    "Software",
    "Invoice calculator",
    "Items and prices",
    "An itemised invoice",
    "Items|Calculate|Invoice",
    "Build an invoice calculator in Google Sheets",
    2,
    2,
    "Make a four-column sample invoice for [shop type] with item, quantity, rate and amount. Include Google Sheet formulas and a total. Leave taxes out of this practice sheet.",
    "Label the sheet|In a blank Google Sheet, put Item, Quantity, Rate and Amount in cells A1 through D1. Add two sample items below.",
    "Multiply each row|In D2 enter =B2*C2 and press Enter. Drag the small corner of D2 down to D3.",
    "Add the total|Enter =SUM(D2:D3) in D4. Set columns C and D to your currency using Format, then Number.",
    "This is a calculation exercise. Check local invoice and tax rules before issuing bills.",
  ],
  [
    "menu",
    "Restaurant",
    "QR menu",
    "Your dishes and prices",
    "A menu guests can scan",
    "Menu|Publish|QR code",
    "Make a QR menu guests can open on a phone",
    0,
    1,
    "Group these dishes by course for a small mobile menu. Preserve all prices. Flag missing prices and unknown allergens instead of guessing: [dishes].",
    "Prepare the menu|Check prices with the kitchen. In Google Docs, use a heading for each course and one line per dish.",
    "Make it readable|Share the menu with Anyone with the link as Viewer. Open that link in a private browser tab to check access.",
    "Create a QR code|In desktop Chrome open your shared menu link. Under Cast, save and share choose Create QR code. Download it and print a test copy.",
    "A QR code is a picture that opens a link when scanned. Check the link before printing a full batch.",
  ],
  [
    "stock",
    "Clothing",
    "Size and stock replies",
    "A size enquiry",
    "A stock-checked reply",
    "Question|Stock|Reply",
    "Write a size enquiry reply without guessing stock",
    1,
    3,
    "Answer this size question using only the stock list below. If a size is missing, say you will check. Suggest only sizes marked available. [question] [stock list]",
    "List the options|Create a row for each colour and size. Include units available and the time of the latest count.",
    "Draft a reply|Paste the prompt into your AI chat. Replace both brackets with a fictional question and your list. Leave customer information out.",
    "Compare the answer|Match each suggested size to the stock list. Ask again about a size you left out and check that it stays unconfirmed.",
    "An AI chat tool writes text from your instructions. It cannot see changes in the shop unless you supply them.",
  ],
  [
    "trial",
    "Gym",
    "Trial class sign-up",
    "A trial request",
    "A class sign-up sheet",
    "Form|Record|Roster",
    "Collect trial class requests in a Google Sheet",
    2,
    0,
    "Draft a short trial class request form for [classes]. Ask for first name, contact method and class choice. Include a privacy note and explain that places need confirmation.",
    "Pick your classes|List available sessions and who will manage the roster. Set a limit for each class.",
    "Build the form|In Google Forms add required questions for name, contact and class. Use multiple choice for the class. Add a note about how you will use the details.",
    "Connect the sheet|In Responses select Link to Sheets and create a new sheet. Publish the form, open the responder link and submit a test response.",
    "Restrict access to the response sheet. Give students only the form link.",
  ],
  [
    "site",
    "Websites",
    "Website enquiries",
    "A service page",
    "A WhatsApp enquiry",
    "Page|Tap|Chat",
    "Add a WhatsApp enquiry link to your website",
    0,
    1,
    "Write three clear labels for a WhatsApp button on a [business] website. Each must say what the visitor can ask for in six words or fewer.",
    "Prepare the number|Write the country code followed by the business number. Remove spaces, the plus sign and any punctuation.",
    "Make the link|Append those digits to https://wa.me/ and open it on your phone. Check that the correct chat opens.",
    "Add the button|In your website editor add a button. Use a clear label, paste the link in the URL field and publish. Test from another device.",
    "Opening a chat does not send a message. The visitor chooses when to send.",
  ],
  [
    "follow",
    "Real estate",
    "Visit follow-ups",
    "A completed visit",
    "A personal follow-up",
    "Visit|Draft|Send",
    "Write a helpful follow-up after a property visit",
    1,
    3,
    "Write a 50-word follow-up for someone who toured [property type]. Answer [question] using [verified fact]. Invite a reply without pressure. Omit missing facts.",
    "Take notes|Record one question the buyer asked. Confirm the answer with the owner.",
    "Write the draft|Replace the brackets in the prompt and paste it into an AI chat. Remove names and contact details first.",
    "Review and send|Compare the answer with your source. Add your name and send through the agreed contact channel.",
    "Do not imply competing offers or deadlines you cannot verify.",
  ],
  [
    "check",
    "Websites",
    "Enquiry form check",
    "Your contact form",
    "A list of fixes",
    "Form|Test|Report",
    "Check that your website receives enquiries",
    3,
    4,
    "Turn these contact form test notes into a short list of fixes. Put lost messages first. Include test device, expected result and actual result: [notes].",
    "Prepare a test|Open the form on a phone using a private tab. Use your own contact details.",
    "Check errors|Leave a required field empty and submit. Check that the error appears by that field and you can correct it.",
    "Trace delivery|Submit a valid enquiry marked TEST. Check the inbox and the saved record. Record the time, device and anything missing.",
    "A confirmation on the page alone does not prove your inbox received the message.",
  ],
] as const;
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
