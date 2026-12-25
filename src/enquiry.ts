const form = document.querySelector<HTMLFormElement>(
  'form[action="/api/enquiry"]',
);

if (form) {
  const q = <T extends HTMLElement = HTMLElement>(sel: string) =>
    form.querySelector<T>(sel)!;
  const feedback = q<HTMLElement>("#feedback");
  const fallback = q<HTMLAnchorElement>("#fallback");
  const send = q<HTMLButtonElement>("[type=submit]");
  const widget = form.querySelector<HTMLElement>("[data-lazy-turnstile]");

  let turnstileLoaded = false;
  function loadTurnstile() {
    if (!widget || turnstileLoaded) return;
    turnstileLoaded = true;
    if (document.querySelector('script[src*="turnstile/v0/api.js"]')) return;
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    s.async = true;
    s.defer = true;
    document.head.append(s);
  }

  if (widget) {
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            loadTurnstile();
            io.disconnect();
          }
        },
        { rootMargin: "600px 0px" },
      );
      io.observe(form);
    } else {
      loadTurnstile();
    }
    form.addEventListener("focusin", loadTurnstile, { once: true });
    form.addEventListener("pointerenter", loadTurnstile, { once: true });
  }

  function showWhatsApp(data: Record<string, any>) {
    fallback.hidden = false;
    const u = new URL(fallback.href);
    const get = (k: string) => {
      const v = data[k];
      return Array.isArray(v)
        ? v
            .map((x) => String(x).trim())
            .filter(Boolean)
            .join(", ")
        : typeof v === "string"
          ? v.trim()
          : "";
    };
    const contactLines = [
      ["Name", get("name")],
      ["Phone / WhatsApp", get("contact")],
      ["Email", get("email")],
      ["Business", get("business")],
      ["Business Type", get("type")],
    ]
      .filter(([, v]) => v)
      .map(([k, v]) => `• *${k}:* ${v}`);
    const scopeLines = [
      ["Interested In", get("need")],
      ["Budget", get("budget")],
      ["Timeline", get("timeline")],
    ]
      .filter(([, v]) => v)
      .map(([k, v]) => `• *${k}:* ${v}`);
    const message = get("message");
    const sections = [
      "*New Business Enquiry — Your Life Turner*",
      contactLines.length
        ? "*Contact Details*\n" + contactLines.join("\n")
        : "",
      scopeLines.length ? "*Project Scope*\n" + scopeLines.join("\n") : "",
      message ? "*Message*\n" + message : "",
    ].filter(Boolean);
    u.searchParams.set("text", sections.join("\n\n"));
    fallback.href = u.href;
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    loadTurnstile();
    const fd = new FormData(form);
    const data = Object.fromEntries(fd) as Record<string, any>;
    data.need = fd.getAll("need");
    let errors = 0;
    fallback.hidden = true;
    feedback.textContent = "";
    for (const name of ["name", "contact", "business", "type", "need"]) {
      const field = q(name === "contact" ? "#replyTo" : "#" + name);
      const v = String(data[name]).trim();
      const msg = !v
        ? "Please complete this field."
        : name === "contact" &&
            !/^(?:[^\s@]+@[^\s@]+\.[^\s@]+|\+?[\d() .-]{7,24})$/.test(v)
          ? "Enter a valid phone or email."
          : "";
      q("#err" + name).textContent = msg;
      field.setAttribute("aria-invalid", String(!!msg));
      if (msg && !errors++) field.focus();
    }
    const emailField = form.querySelector<HTMLInputElement>("#email");
    const emailVal = String(data.email || "").trim();
    const emailErr =
      emailVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)
        ? "Enter a valid email address."
        : "";
    if (emailField) {
      const errEl = form.querySelector("#erremail");
      if (errEl) errEl.textContent = emailErr;
      emailField.setAttribute("aria-invalid", String(!!emailErr));
      if (emailErr && !errors++) emailField.focus();
    }
    if (errors) return;
    send.disabled = true;
    data.source = location.pathname + location.search;
    try {
      const response = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const res = await response.json();
      if (!response.ok || !res.saved)
        throw Error(res.error || "Unable to save your enquiry.");
      feedback.textContent =
        res.message ||
        (res.replyWindow
          ? `Your details have been saved. We will contact you within 1–2 business days (${res.replyWindow}).`
          : "Your details have been saved. We will contact you within 1–2 business days.");
      fallback.hidden = true;
      form.reset();
    } catch (err) {
      feedback.textContent = (err as Error).message.startsWith("Please")
        ? (err as Error).message
        : "Details are not saved. Please directly message on WhatsApp.";
      showWhatsApp(data);
    } finally {
      send.disabled = false;
      (window as any).turnstile?.reset();
    }
  };
}
