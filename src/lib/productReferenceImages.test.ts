import { afterEach, describe, expect, it, vi } from "vitest";
import { fitWithin, prepareAvailableReferenceImages, prepareRoomReferenceImage, productReferenceSourceUrl, ROOM_REFERENCE_JPEG_QUALITY, ROOM_REFERENCE_MAX_PX } from "./productReferenceImages";
import { buildReferenceManifest, requireBrowserReferences, verifyReferenceManifest } from "../../supabase/functions/_shared/productReferenceManifest";

const jpeg = (tag: string) => `data:image/jpeg;base64,${btoa(tag)}`;
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("product reference images", () => {
  it("resizes to at most 1024px on the long edge without upscaling", () => {
    expect(fitWithin(4000, 2000)).toEqual({ width: 1024, height: 512 });
    expect(fitWithin(600, 900)).toEqual({ width: 600, height: 900 });
  });

  it("replaces Cloudinary thumbnail sizes with a large source", () => {
    const url = productReferenceSourceUrl("https://res.cloudinary.com/x/image/upload/w_200,h_200,c_fill/v17/rift.jpg");
    expect(url).toBe("https://res.cloudinary.com/x/image/upload/c_limit,w_2048,h_2048,q_auto:best/v17/rift.jpg");
  });

  it("refuses a request where any piece lacks its prepared photo (no text-only fallback)", () => {
    expect(() => requireBrowserReferences([{ product_name: "Rift CTS", reference_image_data: jpeg("a") }, { product_name: "OUM Armchair" }])).toThrow(/OUM Armchair/);
    expect(() => requireBrowserReferences([{ product_name: "Rift CTS", reference_image_data: "https://example.com/a.jpg" }])).toThrow(/Rift CTS/);
  });

  it("numbers product references from 2 and verifies only exact matches", async () => {
    const sent = await buildReferenceManifest([{ id: "a", product_name: "Yoma CLW Console", reference_image_data: jpeg("yoma") }, { id: "b", product_name: "Rift CTS", reference_image_data: jpeg("rift") }]);
    expect(sent.map(e => e.reference)).toEqual([2, 3]);
    expect(verifyReferenceManifest(sent, sent)).toEqual([true, true]);
    expect(verifyReferenceManifest(sent, [sent[0], { ...sent[1]!, digest: "other" }])).toEqual([true, false]);
    expect(verifyReferenceManifest(sent, undefined)).toEqual([false, false]);
  });

  it("compresses the shell and every available card to 512px JPEG at 0.75 quality while skipping only broken cards", async () => {
    const goodDataUrl = jpeg("ok");
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.includes("broken")
      ? { ok: false, status: 404 }
      : { ok: true, status: 200, blob: async () => ({ type: "image/jpeg" }) }));
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() })));
    const fakeCtx = { fillStyle: "", imageSmoothingQuality: "", fillRect: vi.fn(), drawImage: vi.fn() };
    const toDataURL = vi.fn(() => goodDataUrl);
    const canvas = { width: 0, height: 0, getContext: () => fakeCtx, toDataURL } as unknown as HTMLCanvasElement;
    vi.spyOn(document, "createElement").mockImplementation(((tag: string) => tag === "canvas"
      ? canvas
      : document.createElementNS("http://www.w3.org/1999/xhtml", tag)) as typeof document.createElement);
    const result = await prepareAvailableReferenceImages([
      { product_name: "Rift CTS", image_url: "https://example.com/rift.jpg" },
      { product_name: "Broken Lamp", image_url: "https://example.com/broken.jpg" },
      { product_name: "No Photo Piece", image_url: null },
    ]);
    expect(result.pieces).toEqual([{ product_name: "Rift CTS", image_url: "https://example.com/rift.jpg", reference_image_data: goodDataUrl }]);
    expect(result.skipped).toEqual(["Broken Lamp", "No Photo Piece"]);
    expect(ROOM_REFERENCE_MAX_PX).toBe(512);
    expect(ROOM_REFERENCE_JPEG_QUALITY).toBe(0.75);
    expect(canvas.width).toBe(512);
    expect(canvas.height).toBe(384);
    expect(toDataURL).toHaveBeenCalledWith("image/jpeg", 0.75);
    expect(await prepareRoomReferenceImage("https://example.com/shell.jpg")).toBe(goodDataUrl);
    expect(toDataURL).toHaveBeenLastCalledWith("image/jpeg", 0.75);
  });
});
