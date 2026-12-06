import { afterEach, describe, expect, it } from "vitest";
import { mirrorLocalizedHead } from "./localizedHeadMirror";

afterEach(() => { document.head.innerHTML = ""; });

describe("active language metadata reconciliation", () => {
  it("updates existing locale values to Chinese and back to English", () => {
    document.head.innerHTML = '<meta property="og:locale" content="en_SG"><meta data-public-localized="true" property="og:locale" content="zh_CN">';
    mirrorLocalizedHead(document.head);
    const locales = [...document.head.querySelectorAll<HTMLMetaElement>('meta[property="og:locale"]')];
    expect(locales.map((node) => node.content)).toEqual(["zh_CN", "zh_CN"]);
    const active = locales[1];
    if (!active) throw new Error("Missing active locale");
    active.content = "en_SG";
    mirrorLocalizedHead(document.head);
    expect(locales.map((node) => node.content)).toEqual(["en_SG", "en_SG"]);
  });

  it("never detaches React-owned tags or changes unmarked image metadata", () => {
    document.head.innerHTML = '<meta property="og:locale" content="en_SG"><meta data-public-localized="true" property="og:locale" content="zh_CN"><meta property="og:image" content="https://www.maisonaffluency.com/photo.jpg">';
    const nodes = [...document.head.children];
    mirrorLocalizedHead(document.head);
    expect([...document.head.children]).toEqual(nodes);
    expect(document.head.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content).toBe("https://www.maisonaffluency.com/photo.jpg");
  });
});