import { describe, expect, it, vi } from "vitest";
import { fetchStudioPhoto, fullResolutionStudioUrl, multimodalConditioningClause, proposalRefinementInputs, safePrivateRoomFurnitureInputs, studioFurnitureInputs } from "../../supabase/functions/_shared/studioFurnitureReferences";
import type { RoomFurnitureReference } from "../../supabase/functions/_shared/roomFurnitureEditing";

const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 20, 30, 40, 50]);
const response = () => new Response(bytes, { headers: { "content-type": "image/png" } });
const pieces: RoomFurnitureReference[] = ["Yoma CLW Console", "Rift CTS", "Mono STS", "GUM left", "GUM right"].map((product_name, i) => ({ product_name, image_url: `https://res.cloudinary.com/studio/image/upload/c_fill,w_200,h_200,q_auto/v1/piece-${i}.png` }));

describe("original studio photo references", () => {
  for (const action of ["Move Furniture", "Remove Furniture", "Refine"]) {
    it(`${action} keeps the active render first and all five original product references including both chairs`, async () => {
      const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => response());
      const activeRender = "data:image/png;base64,aWNvbg==";
      const inputs = await proposalRefinementInputs(activeRender, pieces, fetcher);
      expect(inputs.filter(p => p.type === "image_url")[0]).toEqual({ type: "image_url", image_url: { url: activeRender } });
      expect(inputs.filter(p => p.type === "image_url")).toHaveLength(6);
      expect(fetcher.mock.calls.map(call => call[0])).toEqual(pieces.map(p => fullResolutionStudioUrl(p.image_url)));
    });
  }
  it("refinement stops before inference when any placed reference or the active render is missing", async () => {
    await expect(proposalRefinementInputs("", pieces)).rejects.toThrow("active proposal image");
    await expect(proposalRefinementInputs("active.png", [{ product_name: "Rift CTS", image_url: "" }])).rejects.toThrow("reference photo");
  });
  it("removes thumbnail delivery transforms without changing the asset, version or material edits", () => {
    expect(fullResolutionStudioUrl(pieces[0]?.image_url ?? "")).toBe("https://res.cloudinary.com/studio/image/upload/v1/piece-0.png");
    expect(fullResolutionStudioUrl("https://res.cloudinary.com/studio/image/upload/c_fill,w_200/e_grayscale/v7/chairs/gum.png")).toBe("https://res.cloudinary.com/studio/image/upload/e_grayscale/v7/chairs/gum.png");
    expect(fullResolutionStudioUrl("https://res.cloudinary.com/studio/image/upload/kerstens_rift_cts/photo.jpg")).toBe("https://res.cloudinary.com/studio/image/upload/kerstens_rift_cts/photo.jpg");
  });
  it("embeds the original fetched bytes without resizing or recompressing", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => response());
    const encoded = await fetchStudioPhoto(pieces[0]?.image_url ?? "", "Yoma", fetcher);
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://res.cloudinary.com/studio/image/upload/v1/piece-0.png");
    expect(Uint8Array.from(atob(encoded.split(",")[1] ?? ""), char => char.charCodeAt(0))).toEqual(bytes);
  });
  it("attaches every one of five selected primary images before any finish or angle image", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => response());
    const swatch = "https://res.cloudinary.com/studio/image/upload/c_crop,x_20,y_40,w_70,h_70/v1/linen.png";
    const inputs = await studioFurnitureInputs(pieces.map((p, i) => i ? p : { ...p, selected_finishes: [{ axis: "Fabric", name: "Linen", image_url: swatch }], secondary_image_urls: ["https://example.com/side.png"] }), fetcher);
    const images = inputs.filter(p => p.type === "image_url");
    expect(images).toHaveLength(7);
    expect(fetcher.mock.calls.slice(0, 5).map(call => call[0])).toEqual(pieces.map(p => fullResolutionStudioUrl(p.image_url)));
    expect(fetcher.mock.calls[5]?.[0]).toBe(swatch); // Preserve the selected crop, not the whole supplier sheet.
    expect(fetcher.mock.calls[6]?.[0]).toBe("https://example.com/side.png");
    expect(inputs.slice(0, 10).map(p => p.type)).toEqual(Array.from({ length: 5 }, () => ["text", "image_url"]).flat());
  });
  it("keeps all ten selected references, including repeated instances of the same piece", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => response());
    const inputs = await studioFurnitureInputs([...pieces, ...pieces], fetcher);
    expect(inputs.filter(p => p.type === "image_url")).toHaveLength(10);
    expect(fetcher).toHaveBeenCalledTimes(5);
  });
  it("single-item correction attaches only the chosen piece and its selected finish", async () => {
    const target = pieces[1];
    if (!target) throw new Error("Missing Rift test fixture");
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => response());
    const inputs = await studioFurnitureInputs([{ ...target, selected_finishes: [{ axis: "Top", name: "Oak", image_url: "https://example.com/oak.png" }] }], fetcher);
    expect(inputs.filter(p => p.type === "image_url")).toHaveLength(2);
    expect(fetcher.mock.calls.map(call => call[0])).toEqual([fullResolutionStudioUrl(target.image_url), "https://example.com/oak.png"]);
  });
  it("fails on an unavailable product photo rather than falling back to its text name", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response("missing", { status: 404 }));
    await expect(studioFurnitureInputs(pieces, fetcher)).rejects.toThrow("studio photo could not be loaded");
    await expect(studioFurnitureInputs([{ product_name: "Generic chair", image_url: "" }], fetcher)).rejects.toThrow();
  });
  it("fails on an unavailable selected swatch rather than silently omitting it", async () => {
    const target = pieces[0];
    if (!target) throw new Error("Missing Yoma test fixture");
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async url => String(url).includes("missing") ? new Response("missing", { status: 404 }) : response());
    await expect(studioFurnitureInputs([{ ...target, selected_finishes: [{ axis: "Wood", name: "Elm", image_url: "https://example.com/missing.png" }] }], fetcher)).rejects.toThrow("studio photo could not be loaded");
  });
  it("rejects non-image bytes and private/redirected URLs", async () => {
    await expect(fetchStudioPhoto("http://127.0.0.1/a.png", "Chair")).rejects.toThrow("public HTTPS");
    await expect(fetchStudioPhoto("https://example.com/a", "Chair", vi.fn<typeof fetch>().mockResolvedValue(new Response("html")))).rejects.toThrow("not a supported product image");
    await expect(fetchStudioPhoto("https://example.com/a", "Chair", vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 302 })))).rejects.toThrow("could not be loaded");
  });
  it("private-room fallback skips a single broken thumbnail and keeps contiguous reference numbering", async () => {
    const prepare = vi.fn(async (src: string) => {
      if (src.includes("broken")) throw new Error("HTTP 404");
      return `data:image/jpeg;base64,OK_${src.slice(-5)}`;
    });
    const result = await safePrivateRoomFurnitureInputs([
      { product_name: "Rift CTS", brand_name: "Kerstens", image_url: "https://example.com/rift.jpg" },
      { product_name: "Broken Lamp", brand_name: "Studio", image_url: "https://example.com/broken.jpg" },
      { product_name: "Mono STS", brand_name: "Kerstens", image_url: "https://example.com/mono.jpg", reference_image_data: "data:image/jpeg;base64,CACHED" },
    ], prepare);
    expect(result.resolvedPieces.map(p => p.product_name)).toEqual(["Rift CTS", "Mono STS"]);
    expect(result.skipped).toEqual([{ product_name: "Broken Lamp", reason: "HTTP 404" }]);
    const labels = result.inputs.filter(i => i.type === "text").map(i => i.text);
    expect(labels[0]).toContain("REFERENCE IMAGE 2 (IMAGE 2): PRODUCT 1 — Rift CTS");
    expect(labels[0]).toContain("thick rough-hewn carved grey travertine stone slab top");
    expect(labels[0]).toContain("NOT a round wooden bowl");
    expect(labels[1]).toContain("REFERENCE IMAGE 3 (IMAGE 3): PRODUCT 2 — Mono STS");
    expect(labels[1]).toContain("exact sculptural side table shown in its attached studio photo");
  });
  it("attaches all unique room product photos without slicing at 4, 5, or 10 and pairs structural callouts", async () => {
    const manyPieces: RoomFurnitureReference[] = [
      ...Array.from({ length: 10 }, (_, i) => ({ product_name: `Piece ${i + 1}`, brand_name: "Atelier", image_url: `https://example.com/piece-${i + 1}.jpg` })),
      { product_name: "Rift CTS", brand_name: "Kerstens", image_url: "https://example.com/rift.jpg", dimensions: "W 108 × D 108 × H 28 cm" },
      { product_name: "Moco STS", brand_name: "Kerstens", image_url: "https://example.com/moco.jpg", dimensions: "W 34 × D 26 × H 40 cm" },
    ];
    const prepare = vi.fn(async (src: string) => `data:image/jpeg;base64,ENC_${src.split("/").pop()}`);
    const result = await safePrivateRoomFurnitureInputs(manyPieces, prepare);
    expect(result.resolvedPieces).toHaveLength(12);
    expect(result.inputs.filter(i => i.type === "image_url")).toHaveLength(12);
    const labels = result.inputs.filter(i => i.type === "text").map(i => i.text);
    expect(labels[10]).toContain("REFERENCE IMAGE 12 (IMAGE 12): PRODUCT 11 — Rift CTS");
    expect(labels[10]).toContain("NOT a round wooden bowl");
    expect(labels[11]).toContain("REFERENCE IMAGE 13 (IMAGE 13): PRODUCT 12 — Moco STS");
    expect(labels[11]).toContain("exact sculptural side table shown in its attached studio photo");
    const clause = multimodalConditioningClause(result.resolvedPieces, "the empty room shell (IMAGE 1)");
    expect(clause).toContain("Reference Image 12 = Rift CTS");
    expect(clause).toContain("Reference Image 13 = Moco STS");
    expect(clause).toContain("NOT a round wooden bowl");
  });
  it("private-room fallback fails with actionable details when every thumbnail breaks", async () => {
    const prepare = vi.fn(async () => { throw new Error("HTTP 404"); });
    await expect(safePrivateRoomFurnitureInputs([
      { product_name: "Broken Chair", image_url: "https://example.com/missing.jpg" },
    ], prepare)).rejects.toThrow("None of the active room product thumbnails could be loaded: Broken Chair (HTTP 404)");
  });
});