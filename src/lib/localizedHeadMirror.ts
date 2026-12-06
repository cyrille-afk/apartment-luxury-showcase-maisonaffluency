/**
 * React 19 hoists legacy Helmet and router metadata independently. Mirror the
 * active, explicitly marked page values into existing duplicates without
 * detaching React-owned nodes or altering canonical/image/robots tags.
 */
export function mirrorLocalizedHead(head: HTMLHeadElement): void {
  const active = new Map<string, HTMLMetaElement>();
  for (const node of head.querySelectorAll<HTMLMetaElement>("meta[data-public-localized]")) {
    const attribute = node.hasAttribute("name") ? "name" : node.hasAttribute("property") ? "property" : "http-equiv";
    const key = node.getAttribute(attribute);
    if (key) active.set(`${attribute}:${key}`, node);
  }
  for (const [identity, source] of active) {
    const separator = identity.indexOf(":");
    const attribute = identity.slice(0, separator);
    const key = identity.slice(separator + 1);
    for (const node of head.querySelectorAll<HTMLMetaElement>("meta")) {
      if (node.getAttribute(attribute) === key && node.content !== source.content) node.content = source.content;
    }
  }
}