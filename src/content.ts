import { recipes, categories, type Block, type Translation } from "./data.ts";
const examples = [
  [
    "A request for four seats needs a time and a date.",
    "You’ll save a reusable reply and check the table before confirming.",
    "A WhatsApp Business account",
    "Your opening hours and booking diary",
    "The shortcut inserts the right question.",
    "The confirmed visit is in the diary.",
    "Can the saved reply send itself?",
    "No. You choose it in a chat. For automatic replies use a greeting or an away message.",
  ],
  [
    "You’ll make a booking page with the times you can show a property.",
    "Visitors can choose a slot and receive a calendar invite.",
    "A Google account with appointment scheduling",
    "A list of visit windows",
    "A test booking appears in your calendar.",
    "The same slot disappears from the page.",
    "Can I leave gaps between visits?",
    "Yes. Set a buffer in the schedule settings.",
  ],
  [
    "You’ll build a sheet that multiplies prices by quantities.",
    "When you change a quantity, the total will update.",
    "An empty Google Sheet",
    "Two sample items with prices",
    "Changing a quantity changes the amount.",
    "The total matches a manual calculation.",
    "How do I add more items?",
    "Copy the formula down and extend the range inside SUM to include every item.",
  ],
  [
    "You’ll put a readable menu online.",
    "Guests will scan a square code to see it.",
    "Your dishes and prices",
    "Google Docs and desktop Chrome",
    "The camera recognises the code.",
    "The menu opens without signing in.",
    "Can I change prices later?",
    "Yes. Edit the document without changing its shared link.",
  ],
  [
    "You’ll turn a stock list into a useful customer reply.",
    "You’ll catch errors before sending it.",
    "A recent stock count",
    "Access to an AI chat tool",
    "Each suggestion is in stock.",
    "Unknown sizes are flagged.",
    "Can I paste a customer chat?",
    "Use a made-up question. Keep names and personal details out.",
  ],
  [
    "You’ll build a short form for class requests.",
    "Each response will appear in a private roster.",
    "A Google account",
    "A sample timetable",
    "The test submission appears once.",
    "A visitor cannot see other people’s names.",
    "Does the form enforce class limits?",
    "No. Check the remaining places before confirming.",
  ],
  [
    "You’ll link a website button to your business chat.",
    "Customers can ask a question without saving your number.",
    "Access to your website editor",
    "Your WhatsApp business number",
    "The button opens the intended chat.",
    "The customer still controls sending.",
    "Do I need to install a plugin?",
    "No. A button that accepts a web address is enough.",
  ],
  [
    "You’ll draft a short message about a buyer’s question.",
    "You’ll check each fact before sending it.",
    "Your notes from the visit",
    "A verified answer",
    "Every factual statement has a source.",
    "The buyer has an easy way to reply.",
    "What if I still need an answer?",
    "Acknowledge the question and say when you will follow up.",
  ],
  [
    "You’ll test a form from a visitor’s point of view.",
    "You’ll follow the enquiry through to the inbox.",
    "Access to the destination inbox",
    "A phone and a desktop browser",
    "An empty required field shows an error.",
    "One valid test creates exactly one enquiry.",
    "What if mail is missing?",
    "Check spam and your form delivery log. Confirm the destination address before testing again.",
  ],
];
export const starter = recipes.map(
  ([slug, cat, name, , , , title, g, c, prompt, ...steps], k) => {
    const [one, two, a, b, e, f, q, answer] = examples[k];
    const blocks: Block[] = [
      {
        type: "callout",
        text: "Before you start",
        detail: "Use sample details for the first run.",
      },
      { type: "checklist", text: a + "\n" + b },
      { type: "heading", text: "Step by step" },
      ...steps.slice(0, 3).map((v, j) => {
        let [text, detail] = v.split("|");
        return {
          type: "step",
          text,
          detail,
          image: "/examples/" + slug + j,
          alt: "Worked example for " + text,
        };
      }),
      { type: "heading", text: "Copy and adapt this prompt" },
      {
        type: "paragraph",
        text: "A prompt is an instruction for an AI tool. Replace the brackets with your own details and review the answer.",
      },
      { type: "prompt", text: prompt },
      { type: "callout", text: "Common mistake", detail: steps[3] },
      { type: "heading", text: "How to know it works" },
      { type: "checklist", text: e + "\n" + f },
      { type: "divider", text: "" },
      { type: "heading", text: "Frequently asked questions" },
      { type: "faq", text: q, detail: answer },
      {
        type: "faq",
        text: "Do I need coding skills?",
        detail: "No. You can follow these steps with the tools listed above.",
      },
      {
        type: "faq",
        text: "Can I get help with this setup?",
        detail:
          "Yes. Send the step you reached and what happened. Remove any personal details first.",
      },
      { type: "cta", text: "Want this built for you?" },
    ];
    const translations: Record<string, Translation> = {
      en: { title, excerpt: one + " " + two, status: "Ready", blocks },
    };
    if (!k)
      for (const hi of [true, false]) {
        const texts = hi
          ? [
              "शुरू करने से पहले",
              "WhatsApp Business खाता\nरेस्टोरेंट का समय और बुकिंग डायरी",
              "एक-एक करके करें",
              "समय लिखें",
              "रेस्टोरेंट खुलने और बंद होने का समय लिखें। तय करें कि कौन बुकिंग पक्की करेगा।",
              "जवाब सेव करें",
              "WhatsApp Business में Business tools खोलें। Quick replies में + दबाएँ। जवाब लिखकर /table नाम से सेव करें।",
              "डायरी देखें",
              "चैट में /table लिखें और अपना जवाब चुनें। पहले खाली टेबल देखें, फिर डायरी में बुकिंग लिखें और पुष्टि भेजें।",
              "इस prompt को कॉपी करें",
              "मेरे रेस्टोरेंट के लिए छोटा WhatsApp जवाब लिखें। तारीख, समय और लोगों की संख्या पूछें। बताएं कि उपलब्धता जाँचकर बुकिंग पक्की करेंगे। समय: [समय]।",
              "आम गलती",
              "टेबल जाँचे बिना बुकिंग पक्की न करें।",
              "कैसे जाँचें",
              "सही जवाब खुल रहा है।\nबुकिंग डायरी में दिख रही है।",
              "अक्सर पूछे जाने वाले सवाल",
              "क्या जवाब खुद जाएगा?",
              "नहीं। चैट में आपको जवाब चुनकर भेजना है।",
              "क्या कोडिंग ज़रूरी है?",
              "नहीं। आप ये चरण फ़ोन पर कर सकते हैं।",
              "मदद कैसे मिलेगी?",
              "WhatsApp पर अपना सवाल भेजें।",
              "क्या आप इसे बनवाना चाहते हैं?",
            ]
          : [
              "Shuru karne se pehle",
              "WhatsApp Business account\nRestaurant timings aur booking diary",
              "Step by step",
              "Timing likhein",
              "Opening aur closing time likhein. Tay karein ki booking kaun confirm karega.",
              "Reply save karein",
              "WhatsApp Business mein Business tools kholein. Quick replies mein + dabayein. Reply likh kar /table ke naam se save karein.",
              "Diary check karein",
              "Chat mein /table likhein aur reply select karein. Table khaali hai toh diary mein booking likhein aur confirmation bhejein.",
              "Yeh prompt copy karein",
              "Mere restaurant ke liye chhota WhatsApp reply likho. Date, time aur kitne log hain poochho. Batao ki availability check karke confirmation bhejenge. Timings: [hours].",
              "Aam galti",
              "Table check kiye bina booking confirm na karein.",
              "Kaise check karein",
              "Sahi reply khulta hai.\nBooking diary mein hai.",
              "Aksar poochhe gaye sawaal",
              "Kya reply khud jaayega?",
              "Nahi. Chat mein aapko reply select karke bhejna hai.",
              "Coding chahiye?",
              "Nahi. Phone par yeh steps karein.",
              "Help kaise milegi?",
              "WhatsApp par sawaal bhejein.",
              "Setup karwana hai?",
            ];
        let n = 0;
        translations[hi ? "hi" : "en-IN"] = {
          title: hi
            ? "रेस्टोरेंट की बुकिंग के लिए WhatsApp पर जवाब तैयार करें"
            : "Restaurant booking ke liye WhatsApp reply banayein",
          excerpt: hi
            ? "चार लोगों के लिए टेबल बुक करने से पहले तारीख और समय पूछें। एक बार जवाब सेव करें और ज़रूरत पड़ने पर भेजें।"
            : "Table book karne se pehle date aur time poochhein. Reply ek baar save karein aur har enquiry mein use karein.",
          status: "Ready",
          blocks: blocks
            .filter((b) => b.type !== "paragraph")
            .map((b) =>
              b.type === "divider"
                ? b
                : {
                    ...b,
                    text: texts[n++],
                    detail:
                      (b.detail && b.type !== "callout") ||
                      b.text === "Common mistake"
                        ? texts[n++]
                        : "",
                  },
            ),
        };
      }
    return {
      slug,
      category: categories[c],
      translations,
      prompt: {
        slug,
        title: name,
        who: cat,
        use: one,
        text: prompt,
        group: g,
        note: steps[0].split("|")[1],
      },
    };
  },
);
