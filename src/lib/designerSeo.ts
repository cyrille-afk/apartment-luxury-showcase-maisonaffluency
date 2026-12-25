/** Designer SEO title/description builders shared by the profile page and its server-rendered head. */

export function displayName(name: string): string {
  if (name.includes(" - ")) {
    const [brand, ...rest] = name.split(" - ");
    return `${brand.trim()} — ${rest.join(" - ").trim()}`;
  }
  return name;
}

/** Exact approved profile title, shared by server HTML and authorised client views. */
export function designerSeoTitle(name: string, _founder?: string | null, _isChildDesigner?: boolean, _slug?: string | null, _specialty?: string | null): string {
  return `${name.trim()} — Collectible Furniture & Lighting | Maison Affluency`;
}

export function designerSeoDescription(args: { name: string; founder?: string | null; specialty?: string | null; biography?: string | null; isChildDesigner?: boolean; slug?: string | null }) {
  const bio = (args.biography || "").replace(/^[ \t]*https?:\/\/[^\n]*$/gim, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim();
  const text = bio || `${args.name}${args.specialty ? ` — ${args.specialty}` : ""}. Explore the curated design collection at Maison Affluency.`;
  if (text.length <= 155) return text;
  const cut = text.slice(0, 154);
  const space = cut.lastIndexOf(" ");
  return (space > 0 ? cut.slice(0, space) : "").replace(/[.,;:\s]+$/, "") + "…";
}
