// Empty fields are placeholders. Use full HTTPS URLs for the domain and social pages.
export const site = {
  name: "Your Life Turner",
  owner: "Ratty Ram",
  role: "Web & AI Developer",
  whatsapp: "919056331196",
  email: "hello@yourlifeturner.in",
  domain: "https://yourlifeturner.in",
  instagram: "https://www.instagram.com/your_life_turner/",
  youtube: "https://youtube.com/@yourlifeturnerr",
  facebook: "",
  location: "India",
  shareImage: "",
  analytics: "off",
  gaMeasurementId: "",
  featuredReel: "",
  featuredReelPoster: "",
  featuredReelCaption: "",
};
export type Site = typeof site;
export const phone = (s: Site) =>
  s.whatsapp.replace(/^(91)(\d{5})(\d{5})$/, "+$1 $2 $3");
export const wa = (
  s: Site,
  msg = "Hi, I'd like to discuss my business setup.",
) => "https://wa.me/" + s.whatsapp + "?text=" + encodeURIComponent(msg);
