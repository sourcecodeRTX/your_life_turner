import { $, all, reduced } from "./base";
import { turns } from "./data";
import { gsap } from "gsap";
const knob = $("#knob"),
  stops = all(".stop"),
  examples = all(".scene");
const state = { angle: -135 };
let index = 0,
  draw: ((angle: number) => void) | undefined;
function paint() {
  knob.style.setProperty("--angle", state.angle + "deg");
  draw?.(state.angle);
}
function enableDepth() {
  if (reduced.matches || draw) return;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!gl) return;
  import("./knob")
    .then(({ createKnob }) => {
      if (reduced.matches || draw) return;
      draw = createKnob(knob, gl);
      paint();
    })
    .catch(() => knob.classList.remove("rendered"));
}
if ("requestIdleCallback" in window)
  window.requestIdleCallback(enableDepth, { timeout: 1500 });
else setTimeout(enableDepth, 200);
function animateScene(el: HTMLElement) {
  if (reduced.matches) return;
  const elements = all(".request,.confirmed,.readout", el);
  gsap.killTweensOf(elements);
  gsap.fromTo(
    elements,
    { y: 12, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: 0.32,
      stagger: 0.085,
      ease: "power2.out",
      clearProps: "transform,opacity",
    },
  );
}
if (!reduced.matches) {
  animateScene(examples[0]);
  gsap.fromTo(
    ".marked svg",
    { clipPath: "inset(0 100% 0 0)" },
    {
      clipPath: "inset(0 0% 0 0)",
      duration: 0.45,
      delay: 0.15,
      ease: "power2.out",
      clearProps: "clipPath",
    },
  );
}
const closest = (degrees: number) =>
  degrees + 360 * Math.round((state.angle - degrees) / 360);
function turn(k: number, animate = true) {
  const previous = index;
  index = (k + 4) % 4;
  gsap.killTweensOf(state);
  const target = closest(index * 90 - 135);
  if (reduced.matches || !animate) {
    state.angle = target;
    paint();
  } else
    gsap.to(state, {
      angle: target,
      duration: 0.46,
      ease: "power3.out",
      onUpdate: paint,
    });
  knob.setAttribute("aria-valuenow", String(index + 1));
  knob.setAttribute("aria-valuetext", turns[index].join(" → "));
  stops.forEach((s, n) => s.setAttribute("aria-pressed", String(n === index)));
  examples.forEach((d, n) => (d.hidden = n !== index));
  if (previous !== index) {
    $("#dialstate").textContent = turns[index].join(" → ");
    animateScene(examples[index]);
  }
}
stops.forEach((s, k) => (s.onclick = () => turn(k)));
knob.onkeydown = (e) => {
  const dir = ["ArrowUp", "ArrowRight"].includes(e.key)
    ? 1
    : ["ArrowLeft", "ArrowDown"].includes(e.key)
      ? -1
      : 0;
  if (dir || e.key === "Home" || e.key === "End") {
    e.preventDefault();
    turn(dir ? index + dir : e.key === "Home" ? 0 : 3);
  }
};
let downX = 0,
  downY = 0,
  moved = false;
knob.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  knob.focus({ preventScroll: true });
  knob.setPointerCapture(e.pointerId);
  gsap.killTweensOf(state);
  knob.classList.add("moving");
  downX = e.clientX;
  downY = e.clientY;
  moved = false;
};
knob.onpointermove = (e) => {
  if (!knob.hasPointerCapture(e.pointerId)) return;
  if (!moved && Math.hypot(e.clientX - downX, e.clientY - downY) < 3) return;
  moved = true;
  const r = knob.getBoundingClientRect(),
    x = e.clientX - r.x - r.width / 2,
    y = e.clientY - r.y - r.height / 2;
  if (Math.hypot(x, y) < 6) return;
  state.angle = closest((Math.atan2(x, -y) * 180) / Math.PI);
  paint();
};
knob.onpointercancel = () => {
  knob.classList.remove("moving");
  turn(index);
};
knob.onlostpointercapture = () => {
  if (!knob.classList.contains("moving")) return;
  knob.classList.remove("moving");
  turn(
    moved ? ((Math.round((state.angle + 135) / 90) % 4) + 4) % 4 : index + 1,
  );
};
const modal = $<HTMLDialogElement>("#booking");
const play = $("#play"),
  messages = all("[data-message]");
let paused = false,
  step = 4,
  timer: number;
function displayStep() {
  messages.forEach(
    (m, k) => (m.style.visibility = k <= step ? "visible" : "hidden"),
  );
  if (!reduced.matches && modal.open) {
    gsap.fromTo(
      messages[step],
      { y: 8, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.27,
        ease: "power2.out",
        clearProps: "opacity,transform",
      },
    );
  }
  $("#announce").innerText = messages[step].innerText;
}
function loop() {
  clearTimeout(timer);
  if (reduced.matches) {
    step = 4;
    displayStep();
    return;
  }
  if (!modal.open || document.hidden || paused) return;
  timer = window.setTimeout(
    () => {
      step = (step + 1) % 5;
      displayStep();
      loop();
    },
    step === 4 ? 4200 : 1250,
  );
}
$("#watch").onclick = () => {
  modal.showModal();
  step = reduced.matches ? 4 : 0;
  paused = false;
  play.setAttribute("aria-label", "Pause demo");
  displayStep();
  loop();
};
$("#dismiss").onclick = () => modal.close();
modal.onclose = () => clearTimeout(timer);
modal.onclick = (e) => {
  if (e.target === modal) modal.close();
};
play.onclick = () => {
  paused = !paused;
  play.setAttribute("aria-label", paused ? "Play demo" : "Pause demo");
  loop();
};
document.addEventListener("visibilitychange", loop);
reduced.addEventListener("change", () => {
  gsap.killTweensOf(state);
  turn(index, false);
  for (const el of all(
    ".request,.confirmed,.readout,[data-message],.marked svg",
  )) {
    gsap.killTweensOf(el);
    gsap.set(el, { clearProps: "transform,opacity,clipPath" });
  }
  loop();
  enableDepth();
});
const observer = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      if (e.isIntersecting) e.target.classList.add("shown");
      e.target.classList.toggle("away", !e.isIntersecting);
    }),
  { threshold: 0.12 },
);
all(".flip,.words strong,#workflows").forEach((el) => observer.observe(el));
const flows = all("[data-mode]");
let stopSimulation: (() => void) | undefined;
function updatePlayback() {
  stopSimulation?.();
  for (const label of all(".simulate span"))
    label.textContent = reduced.matches ? "Next step" : "Simulate flow";
}
reduced.addEventListener("change", updatePlayback);
if (reduced.matches) updatePlayback();

for (const flow of flows) {
  const nodes = all<HTMLButtonElement>(".node", flow);
  const simulate = $(".simulate", flow);
  const label = $("span", simulate);
  const counter = $(".runStatus b", flow);
  const detail = $(".runStatus span", flow);
  const prompt = detail.textContent;
  let current = -1;
  let timeout: number;
  function inspect(index: number) {
    nodes[current]?.removeAttribute("aria-current");
    current = index;
    nodes[index]?.setAttribute("aria-current", "step");
    counter.textContent =
      index < 0 ? "Flow ready" : `Step ${index + 1} / ${nodes.length}`;
    detail.textContent = nodes[index]?.dataset.detail ?? prompt;
  }
  function stop() {
    clearTimeout(timeout);
    stopSimulation = undefined;
    simulate.classList.remove("running");
    label.textContent = "Simulate flow";
    inspect(-1);
  }
  function advance(index: number) {
    inspect(index);
    const last = index === nodes.length - 1;
    timeout = window.setTimeout(
      last ? stop : () => advance(index + 1),
      last ? 1200 : 1800,
    );
  }
  nodes.forEach((node, index) => {
    node.disabled = false;
    node.onclick = () => {
      stopSimulation?.();
      inspect(index);
    };
  });
  simulate.onclick = () => {
    if (stopSimulation) return stopSimulation();
    if (reduced.matches) return inspect((current + 1) % nodes.length);
    stopSimulation = stop;
    simulate.classList.add("running");
    label.textContent = "Stop demo";
    advance(0);
  };
}
const modes = all<HTMLInputElement>(".modes input");
for (const radio of modes) {
  radio.onchange = () => {
    stopSimulation?.();
    for (const flow of flows) flow.hidden = flow.dataset.mode !== radio.value;
  };
  radio.onkeydown = (event) => {
    if (event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const target = modes[event.key === "Home" ? 0 : modes.length - 1];
    target.focus();
    target.click();
  };
}
for (const link of all("[data-need]"))
  link.onclick = () => {
    for (const checkbox of all<HTMLInputElement>('[name="need"]'))
      if (checkbox.value === link.dataset.need) checkbox.checked = true;
  };
const tabs = all("[role=tab]");
tabs.forEach((t, k) => {
  t.onclick = () => {
    stopSimulation?.();
    tabs.forEach((a, n) => {
      a.setAttribute("aria-selected", String(k === n));
      a.tabIndex = k === n ? 0 : -1;
      const panel = $("#wf" + n);
      panel.hidden = k !== n;
      if (k === n && !reduced.matches)
        panel.animate(
          [
            { opacity: 0.55, translate: "0 6px" },
            { opacity: 1, translate: "none" },
          ],
          { duration: 170, easing: "ease-out" },
        );
    });
  };
  t.onkeydown = (e) => {
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const tab = tabs[e.key === "Home" ? 0 : tabs.length - 1];
      tab.focus();
      tab.click();
    } else if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      let a =
        tabs[
          (k + (/Right|Down/.test(e.key) ? 1 : tabs.length - 1)) % tabs.length
        ];
      a.focus();
      a.click();
    }
  };
});
const form = $<HTMLFormElement>("form"),
  feedback = $("#feedback"),
  fallback = $<HTMLAnchorElement>("#fallback"),
  send = $<HTMLButtonElement>("[type=submit]");
function showWhatsApp(data: Record<string, any>) {
  fallback.hidden = false;
  const u = new URL(fallback.href);
  const get = (k: string) => {
    const v = data[k];
    return Array.isArray(v)
      ? v.map((x) => String(x).trim()).filter(Boolean).join(", ")
      : typeof v === "string"
        ? v.trim()
        : "";
  };
  const contactLines = [
    ["Name", get("name")],
    ["Phone / Email", get("contact")],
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
    contactLines.length ? "*Contact Details*\n" + contactLines.join("\n") : "",
    scopeLines.length ? "*Project Scope*\n" + scopeLines.join("\n") : "",
    message ? "*Message*\n" + message : "",
  ].filter(Boolean);
  u.searchParams.set("text", sections.join("\n\n"));
  fallback.href = u.href;
}
form.onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(form),
    data = Object.fromEntries(fd) as Record<string, any>;
  data.need = fd.getAll("need");
  let errors = 0;
  fallback.hidden = true;
  feedback.textContent = "";
  for (const name of ["name", "contact", "business", "type", "need"]) {
    const field = $(name === "contact" ? "#replyTo" : "#" + name),
      v = String(data[name]).trim();
    const msg = !v
      ? "Please complete this field."
      : name === "contact" &&
          !/^(?:[^\s@]+@[^\s@]+\.[^\s@]+|\+?[\d() .-]{7,24})$/.test(v)
        ? "Enter a valid phone or email."
        : "";
    $("#err" + name).textContent = msg;
    field.setAttribute("aria-invalid", String(!!msg));
    if (msg && !errors++) field.focus();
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
      "Your details have been saved. We will contact you within 1–2 business days.";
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
