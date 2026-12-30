/**
 * Structural regression tests for the quote PDF row renderer
 * (`src/lib/quotePdf.ts` → `drawTable`).
 *
 * Guards three fixes that keep regressing:
 *
 *   1. Product titles must wrap on " by <Designer>" so the second line
 *      ("by Sebastian Herkner") never overflows into the QTY column.
 *   2. When a finish swatch strip renders below the image, the row must
 *      carry a "FINISHES" caption + per-tile name labels AND must NOT
 *      duplicate the same labels as "Fabric: …" / "Selected finishes: …"
 *      meta text on the right side.
 *   3. No "Shipping: …" meta line renders when the user has not chosen a
 *      shipping mode for the line.
 *
 * The PDF is rendered via the production `buildQuotePdf` codepath and then
 * parsed back with pdfjs to inspect visible text items.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { buildQuotePdf, type QuotePdfArgs } from "../quotePdf";
import { quotePdfDownloadArgs } from "../quotePdfDownload";

// --- jsdom shims (fetch + Image + Blob.arrayBuffer) --------------------
// `buildQuotePdf` fetches product/swatch images via window.fetch and then
// decodes them with `new Image()`. jsdom has neither wired up, so we stub
// both to return a tiny valid JPEG synchronously.
const TINY_JPEG_B64 =
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKpgD//Z";

function makeJpegBlob(): Blob {
  const bin = atob(TINY_JPEG_B64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: "image/jpeg" });
}

class StubImage {
  public crossOrigin = "";
  public naturalWidth = 40;
  public naturalHeight = 40;
  public width = 40;
  public height = 40;
  public onload: (() => void) | null = null;
  public onerror: ((err?: unknown) => void) | null = null;
  private _src = "";
  get src() {
    return this._src;
  }
  set src(value: string) {
    this._src = value;
    setTimeout(() => this.onload?.(), 0);
  }
}

beforeAll(() => {
  // @ts-expect-error jsdom override
  globalThis.Image = StubImage;

  // Stub fetch → return a Response-shaped object with a tiny JPEG blob.
  // (`new Response(blob)` throws in jsdom because Blob.stream is missing, so
  // we hand-roll the minimal surface fetchImageDataUrl uses: `.ok` + `.blob()`.)
  globalThis.fetch = (async () => ({
    ok: true,
    status: 200,
    blob: async () => makeJpegBlob(),
  })) as unknown as typeof fetch;

  // Patch FileReader.readAsDataURL to synchronously resolve with a known
  // JPEG data URL. jsdom's default readAsDataURL sometimes yields an empty
  // base64 body for programmatic Blobs, which makes fetchImageDataUrl bail
  // and the swatch strip disappear — defeating the very assertions below.
  const dataUrl = `data:image/jpeg;base64,${TINY_JPEG_B64}`;
  (FileReader.prototype as unknown as { readAsDataURL: (b: Blob) => void }).readAsDataURL =
    function (this: FileReader) {
      queueMicrotask(() => {
        Object.defineProperty(this, "result", { value: dataUrl, configurable: true });
        const evt = new Event("load");
        this.onload?.(evt as ProgressEvent<FileReader>);
        this.dispatchEvent?.(evt);
      });
    };

  if (typeof Blob.prototype.arrayBuffer !== "function") {
    (Blob.prototype as unknown as { arrayBuffer: () => Promise<ArrayBuffer> }).arrayBuffer =
      function (this: Blob) {
        return new Promise<ArrayBuffer>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as ArrayBuffer);
          reader.onerror = () => reject(reader.error);
          reader.readAsArrayBuffer(this);
        });
      };
  }
});

// --- Fixture -----------------------------------------------------------

const BASE_ARGS: QuotePdfArgs = {
  quoteNumber: "QU-TEST-001",
  status: "priced",
  statusLabel: "Priced",
  createdAt: new Date("2026-07-01T12:00:00Z"),
  expiryAt: new Date("2026-07-31T12:00:00Z"),
  clientName: "Test Client",
  currency: "SGD",
  lines: [
    {
      productName: "Frenchmen Street Lounge Chair by Sebastian Herkner",
      brandName: "Man of Parts",
      quantity: 1,
      unitPriceCents: 707057,
      lineTotalCents: 707057,
      imageUrl: "https://example.com/chair.jpg",
      dimensions: "W 220 × D 100 × H 74 cm",
      finishSwatches: [
        { name: "Mist Oak", imageUrl: "https://example.com/mist-oak.jpg" },
        { name: "Aries Pietra", imageUrl: "https://example.com/aries-pietra.jpg" },
      ],
      finishSwatchLabel: "Mist Oak · Aries Pietra",
      fabricLabel: "Fabric: Aries Pietra",
      woodFinishLabel: null,
      // ship_mode intentionally omitted — nothing user-selected
      shipOriginCountry: null,
      shipMode: null,
      shipCbm: null,
      shipWeightKg: null,
    },
  ],
  subtotalCents: 707057,
  tradeDiscountPct: 0,
  tradeDiscountApplied: false,
  gstEnabled: false,
  gstRate: 0,
};

// --- Parser ------------------------------------------------------------

interface TextItem {
  str: string;
  x: number;
  y: number; // top-down
  pageIndex: number;
}

async function renderAndParse(args: QuotePdfArgs): Promise<TextItem[]> {
  const doc = await buildQuotePdf(args);
  const blob = doc.output("blob");
  const buf = new Uint8Array(await blob.arrayBuffer());

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const path = await import("node:path");
  const url = await import("node:url");
  const workerPath = path.resolve(
    process.cwd(),
    "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
  );
  (pdfjs as { GlobalWorkerOptions: { workerSrc: string } }).GlobalWorkerOptions.workerSrc =
    url.pathToFileURL(workerPath).href;

  const pdf = await pdfjs.getDocument({
    data: buf,
    useWorkerFetch: false,
    isEvalSupported: false,
  }).promise;

  const out: TextItem[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    for (const raw of content.items as Array<{ str: string; transform: number[] }>) {
      out.push({
        str: raw.str,
        x: raw.transform[4],
        y: viewport.height - raw.transform[5],
        pageIndex: i,
      });
    }
  }
  return out;
}

// --- Tests -------------------------------------------------------------

describe("quotePdf row layout — regression guards", () => {
  let items: TextItem[];

  beforeAll(async () => {
    items = await renderAndParse(BASE_ARGS);
  }, 30_000);

  it("keeps the designer above the clean product title without a duplicate by-line", () => {
    const main = items.find((it) => /Frenchmen Street Lounge Chair/.test(it.str));
    const designer = items.find((it) => /^SEBASTIAN HERKNER$/.test(it.str.trim()));
    expect(main, "main title line missing").toBeDefined();
    expect(designer, "designer credit missing").toBeDefined();
    if (!main || !designer) throw new Error("Missing product attribution");
    expect(designer.y).toBeLessThan(main.y);
    expect(Math.abs(designer.x - main.x)).toBeLessThan(2);
    expect(items.some((it) => /^by Sebastian Herkner/.test(it.str.trim()))).toBe(false);
  });

  it("renders a FINISHES caption plus each swatch name below the image", () => {
    const captions = items.filter((it) => /^Finishes:?$/i.test(it.str.trim()));
    expect(captions.length, "'Finishes:' caption missing above swatch strip").toBeGreaterThan(0);
    // pdfjs sometimes splits multi-word text into separate items — join and
    // regex-search so "Mist Oak" / "Aries Pietra" match either way.
    const joined = items.map((it) => it.str).join(" ");
    expect(joined).toMatch(/Mist\s+Oak/);
    expect(joined).toMatch(/Aries\s+Pietra/);
  });

  it("does not duplicate finish/fabric labels as right-side meta when the swatch strip renders", () => {
    // The "Fabric: Aries Pietra" and "Selected finishes: …" meta lines are
    // suppressed in favour of the swatch strip labels. Any occurrence here
    // means the duplicate the user complained about is back.
    const joined = items.map((it) => it.str).join(" | ");
    expect(joined).not.toMatch(/Fabric:\s*Aries Pietra/);
    expect(joined).not.toMatch(/Selected finishes:/i);
  });

  it("does not render a Shipping meta line when no ship_mode was chosen", () => {
    const shipping = items.find((it) => /^Shipping:/i.test(it.str.trim()));
    expect(shipping, `unexpected shipping meta rendered: ${shipping?.str}`).toBeUndefined();
  });

  it("renders metric and imperial dimensions on separate PDF lines", () => {
    const metric = items.find((it) => /Dimensions:\s*W 220 × D 100 × H 74 cm/.test(it.str));
    const imperial = items.find((it) => /W 86\.6 × D 39\.4 × H 29\.1 in/.test(it.str));

    expect(metric, "metric dimensions line missing").toBeDefined();
    expect(imperial, "imperial dimensions line missing").toBeDefined();
    expect(imperial!.y, "imperial dimensions must sit below metric dimensions").toBeGreaterThan(
      metric!.y,
    );
    expect(Math.abs(imperial!.x - metric!.x), "dimension lines should share the same left edge").toBeLessThan(2);
  });

  it("does render Shipping meta when the user has picked a mode", async () => {
    const withShipping = await renderAndParse({
      ...BASE_ARGS,
      lines: [
        {
          ...BASE_ARGS.lines[0],
          shipOriginCountry: "DE",
          shipMode: "sea_lcl",
          shipCbm: 0.5,
          shipWeightKg: 22,
        },
      ],
    });
    const shipping = withShipping.find((it) => /^Shipping:/i.test(it.str.trim()));
    expect(shipping, "Shipping meta should render when ship_mode is set").toBeDefined();
    expect(shipping!.str).toMatch(/DE/);
    expect(shipping!.str).toMatch(/SEA LCL/);
  });
});

// Language selection must not alter catalogue identity, quantity or prices.
it("preserves the same quote values when French is selected", async () => {
  const english = await renderAndParse(BASE_ARGS);
  const french = await renderAndParse({ ...BASE_ARGS, language: "fr" });
  for (const text of ["Frenchmen Street Lounge Chair", "SEBASTIAN HERKNER", "Mist Oak", "Aries Pietra"]) {
    expect(french.map(item => item.str).join(" ")).toContain(text);
  }
  const priceValues = (items: TextItem[]) => items.filter(item => /S\$.*\d/.test(item.str)).map(item => item.str.replace(/[^0-9]/g, ""));
  expect(priceValues(french)).toEqual(priceValues(english));
});

it("prints the separate private concession while preserving original unit prices", async () => {
  const parsed = await renderAndParse({ ...BASE_ARGS, currency: 'EUR',
    lines: [{ productName: 'Angelo M/R Dining Table', brandName: 'Alinea', quantity: 1, unitPriceCents: 2523800, lineTotalCents: 2523800 },
      { productName: 'Angelo M/LS 90 Lazy Susan', brandName: 'Alinea', quantity: 1, unitPriceCents: 250000, lineTotalCents: 250000 }],
    subtotalCents: 2773800, tradeDiscountPct: 0.05, tradeDiscountApplied: true, tradeDiscountCents: 138690,
    discountLabel: 'Special private-client discount (5%)', tierBreakdown: [], gstEnabled: false,
  });
  const text = parsed.map(item => item.str).join(' ');
  expect(text).toContain('Special private-client discount (5%)');
  expect(text).toContain('25,238.00');
  expect(text).toContain('2,500.00');
  expect(text).toContain('1,386.90');
  expect(text).toContain('26,351.10');
});

it("marks a provisional private-client billing name in the PDF, and omits the note once confirmed", async () => {
  const provisional = await renderAndParse({ ...BASE_ARGS, clientCompany: "Lee Kian Lian", billingNameToConfirm: true });
  expect(provisional.map((item) => item.str).join(" ")).toContain("Lee Kian Lian");
  expect(provisional.map((item) => item.str).join(" ")).toContain("Billing name to confirm");
  const confirmed = await renderAndParse({ ...BASE_ARGS, clientCompany: "Lee Kian Lian", billingNameToConfirm: false });
  expect(confirmed.map((item) => item.str).join(" ")).not.toContain("Billing name to confirm");
});

it("omits project notes and the original inquiry from customer downloads while retaining payment terms", async () => {
  const args = { ...BASE_ARGS, notes: "Auto-drafted from inquiry. Original message: confidential project context" };
  const items = await renderAndParse(quotePdfDownloadArgs(args, true));
  const text = items.map((item) => item.str).join(" ");
  expect(text).not.toMatch(/Project notes|Auto-drafted|confidential project context/i);
  expect(text).toMatch(/Payment terms/i);
  expect(args.notes).toContain("confidential project context");
});
