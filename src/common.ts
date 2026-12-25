import { html, raw } from "hono/html";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowUp,
  BookOpen,
  Menu,
  X,
  Zap,
  Phone,
  CalendarCheck,
  ReceiptText,
  QrCode,
  ListChecks,
  MousePointerClick,
  CodeXml,
  Workflow,
  PanelsTopLeft,
  Sparkle,
  Signal,
  BatteryFull,
  Wifi,
  Video,
  EllipsisVertical,
  Plus,
  Camera,
  Mic,
  Smile,
  CheckCheck,
  Check,
  MessagesSquare,
  Clipboard,
  Clock,
  Mail,
  Globe,
  FileText,
  Store,
  Monitor,
  Smartphone,
  Send,
  Calendar,
  ShoppingBag,
  MapPin,
  Search,
  ExternalLink,
  Image,
  Settings,
  User,
  Star,
  NotebookPen,
  Utensils,
  SlidersHorizontal,
  ChevronDown,
  Play,
  Link,
  Pause,
} from "lucide";
import { wa, type Site } from "../site.config";
const icons = {
  ArrowRight,
  ArrowUpRight,
  ArrowUp,
  BookOpen,
  Menu,
  X,
  Zap,
  Phone,
  CalendarCheck,
  ReceiptText,
  QrCode,
  ListChecks,
  MousePointerClick,
  CodeXml,
  Workflow,
  PanelsTopLeft,
  Sparkle,
  Signal,
  BatteryFull,
  Wifi,
  Video,
  EllipsisVertical,
  Plus,
  Camera,
  Mic,
  Smile,
  CheckCheck,
  Check,
  MessagesSquare,
  Clipboard,
  Clock,
  Mail,
  Globe,
  FileText,
  Store,
  Monitor,
  Smartphone,
  Send,
  Calendar,
  ShoppingBag,
  MapPin,
  Search,
  ExternalLink,
  Image,
  Settings,
  User,
  Star,
  NotebookPen,
  Utensils,
  SlidersHorizontal,
  ChevronDown,
  Play,
  Link,
  Pause,
};
export type Icon = keyof typeof icons | "wa";
export function i(name: Icon, size = 20) {
  return html`<svg
    aria-hidden="true"
    width="${size}"
    height="${size}"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    ${
      name === "wa"
        ? raw(
            '<path d="M3 21l1.5-5a9.5 9.5 0 1 1 3.6 3.7Z"/><path fill="currentColor" stroke="none" d="M7.3 7.4c.5-.7 1.6-.8 1.9-.2l1.1 2.5c.2.5-.5 1.2-1 1.7a8 8 0 0 0 3.8 3.3l1.2-1.4c.2-.3.5-.3.8-.1l2.2 1.1c.7.4.2 1.9-.8 2.5-2.8 2-12.4-5.5-9.2-9.4"/>',
          )
        : raw(
            icons[name]
              .map(
                ([tag, a]) =>
                  "<" +
                  tag +
                  " " +
                  Object.entries(a)
                    .map(([k, v]) => k + '="' + v + '"')
                    .join(" ") +
                  "/>",
              )
              .join(""),
          )
    }
  </svg>`;
}
export const instagramIcon = html`<svg
  viewBox="0 0 24 24"
  width="20"
  height="20"
  fill="none"
  stroke="currentColor"
  stroke-width="2.2"
  aria-hidden="true"
>
  <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
  <circle cx="12" cy="12" r="4.5" />
  <circle cx="18" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
</svg>`;
export const youtubeIcon = html`<svg
  viewBox="0 0 24 24"
  width="21"
  height="21"
  fill="none"
  stroke="currentColor"
  stroke-width="2.1"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <rect x="2.2" y="5" width="19.6" height="14" rx="4" />
  <path d="M10 9l5.5 3-5.5 3Z" fill="currentColor" stroke="none" />
</svg>`;
const links = () =>
  [
    ["Home", "/#hero"],
    ["Guides", "/#guides"],
    ["Workflows", "/#workflows"],
    ["Services", "/#services"],
    ["Blog", "/blog"],
    ["About", "/#about"],
  ].map(([name, url]) => html`<a href="${url}">${name}</a>`);
const importantLinks = () =>
  [
    ["About Us", "/about"],
    ["Contact Us", "/contact"],
    ["Privacy Policy", "/privacy-policy"],
    ["Terms & Conditions", "/terms-and-conditions"],
  ].map(([name, url]) => html`<a href="${url}">${name}</a>`);
export const logo = html`<a
  class="logo"
  aria-label="Your Life Turner home"
  href="/"
  ><img width="44" height="44" src="/mark.svg" alt="" /><span
    >YOUR LIFE<br />TURNER</span
  ></a
>`;
export const talk = (
  s: Site,
  label = "Message on WhatsApp",
  message?: string,
) => html`<a class="btn" href="${wa(s, message)}">${i("wa", 23)}${label}</a>`;
export const progress = html`<div id="progress" aria-hidden="true"></div>`;
export const head = () =>
  html`<div id="top" aria-hidden="true"></div>
  <header id="siteHeader">
    <div class="wrap bar">
      ${logo}
      <nav id="nav">${links()}</nav>
      <a class="btn talk" href="/#contact">Let’s talk ${i("ArrowUpRight")}</a
      ><button
        class="toggle"
        aria-controls="nav"
        aria-expanded="false"
        aria-label="Menu"
      >
        ${i("Menu", 26)}
      </button>
    </div>
  </header>`;
export const foot = (s: Site) =>
  html`<footer>
    <div class="wrap">
      <div class="footerTop">
        ${logo}
        <nav class="footerConnect" aria-label="Connect and contact">
          ${s.instagram ? html`<a class="footerPill" href="${s.instagram}" target="_blank" rel="noopener">${instagramIcon}<span>Instagram</span></a>` : ""}
          ${s.youtube ? html`<a class="footerPill" href="${s.youtube}" target="_blank" rel="noopener">${youtubeIcon}<span>YouTube</span></a>` : ""}
          ${s.facebook ? html`<a class="footerPill" href="${s.facebook}" target="_blank" rel="noopener"><span>Facebook</span></a>` : ""}
          ${s.email ? html`<a class="footerPill" href="mailto:${s.email}">${i("Mail", 18)}<span>Email</span></a>` : ""}
          <a class="footerPill" href="${wa(s)}" target="_blank" rel="noopener">${i("wa", 18)}<span>WhatsApp</span></a>
        </nav>
        <a class="btn" href="#top" aria-label="Return to top"
          >${i("ArrowUp")}</a
        >
      </div>
      <div class="footerBottom">
        <span
          >© ${new Date().getFullYear()} ${s.name}${s.location ? " · " + s.location : ""}</span
        >
        <nav class="footerLegalLinks" aria-label="Important pages">
          ${importantLinks()}
        </nav>
      </div>
    </div>
  </footer>`;
export const faq = (q: string, a: string) =>
  html`<details>
    <summary>${q}${i("Plus", 26)}</summary>
    <p>${a}</p>
  </details>`;
export const copy = (text: string, label = "Copy the prompt") =>
  html`<button class="btn light" data-copy="${text}">
    ${i("Clipboard", 17)}<span aria-live="polite">${label}</span>
  </button>`;
export const tag = (n: string, label: string) =>
  html`<div class="tag"><b>${n}</b> ${label}</div>`;
