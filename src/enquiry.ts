const form = document.querySelector<HTMLFormElement>(
  'form[action="/api/enquiry"]',
);

if (form) {
  const q = <T extends HTMLElement = HTMLElement>(sel: string) =>
    form.querySelector<T>(sel)!;
  const feedback = q<HTMLElement>("#feedback");
  const fallback = q<HTMLAnchorElement>("#fallback");
  const send = q<HTMLButtonElement>("[type=submit]");

  function formData() {
    const fd = new FormData(form!);
    return { ...Object.fromEntries(fd), need: fd.getAll("need") } as Record<
      string,
      unknown
    >;
  }

  function showWhatsApp(data: Record<string, unknown>) {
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

  form.addEventListener("input", () => {
    if (!fallback.hidden) showWhatsApp(formData());
  });

  form.onsubmit = async (e) => {
    e.preventDefault();
    const data = formData();
    let errors = 0;
    for (const name of ["name", "contact", "business", "type", "need"]) {
      const field = q(name === "contact" ? "#replyTo" : "#" + name);
      const v = String(data[name] ?? "").trim();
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
    fallback.hidden = true;
    feedback.textContent = "";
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
    }
  };
}
