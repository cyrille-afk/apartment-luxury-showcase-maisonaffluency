/** Recipient-facing links use the public Maison name, never its legal entity; other studios stay white-labelled. */
export function sharedStudioDisplayName(studioName: string): string {
  const key = studioName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
  return key === "affluencyetcpteltd" ? "Maison Affluency" : studioName;
}
