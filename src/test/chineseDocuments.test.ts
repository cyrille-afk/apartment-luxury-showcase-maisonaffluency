import { describe, expect, it } from "vitest";
import { buildQuotePdf, type QuotePdfArgs } from "@/lib/quotePdf";
import { buildPurchaseOrderPdf } from "@/lib/purchaseOrderPdf";
import { pdfCopy, pdfTemplate, setPdfLanguage } from "@/lib/frenchDocumentCopy";
import { buildPricedQuoteEmail } from "../../supabase/functions/_shared/pricedQuoteEmail";

async function pdfText(data: Uint8Array): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const path = await import("node:path");
  const url = await import("node:url");
  pdfjs.GlobalWorkerOptions.workerSrc = url.pathToFileURL(path.resolve(process.cwd(), "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs")).href;
  const pdf = await pdfjs.getDocument({ data, useSystemFonts: false }).promise;
  let text = "";
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    text += (await page.getTextContent()).items.map((item) => "str" in item ? item.str : "").join(" ");
  }
  return text;
}

const quote: QuotePdfArgs = {
  quoteNumber: "QU-ZH-001", status: "priced", statusLabel: "Priced",
  createdAt: new Date("2026-10-05T12:00:00Z"), expiryAt: new Date("2026-11-04T12:00:00Z"),
  clientName: "Cyrille Delval", currency: "USD", lines: [], subtotalCents: 182104,
  tradeDiscountPct: 0, tradeDiscountApplied: false, gstEnabled: false, gstRate: 0,
};

describe("Chinese PDFs and priced emails", () => {
  it("keeps Chinese template values opaque and leaves English as the default", () => {
    const chinese = {}, english = {};
    setPdfLanguage(chinese, "zh-CN"); setPdfLanguage(english);
    const source = "Quote valid until __MA_VALUE_0__. Pricing in __MA_VALUE_1__ unless otherwise stated.";
    expect(pdfCopy(chinese, "QUOTE")).toBe("报价单");
    const result = pdfTemplate(chinese, source, ["2026-11-04", "USD"]);
    expect(result).toContain("2026-11-04");
    expect(result).toContain("USD");
    expect(result).not.toContain("__MA_VALUE_");
    expect(pdfCopy(english, "QUOTE")).toBe("QUOTE");
    expect(pdfCopy(chinese, "Akar Dining Chair")).toBe("Akar Dining Chair");
  });

  it("embeds readable Chinese quote glyphs without changing the client, currency or amount", async () => {
    const doc = await buildQuotePdf({ ...quote, language: "zh-CN" });
    const text = await pdfText(new Uint8Array(await doc.output("blob").arrayBuffer()));
    expect(text).toContain("报价单");
    expect(text).toContain("客户");
    expect(text).toContain("Cyrille Delval");
    expect(text).toContain("QU-ZH-001");
    expect(text).toContain("1,821.04");
  }, 30_000);

  it("embeds readable Chinese purchase-order labels while preserving product and price values", async () => {
    const doc = buildPurchaseOrderPdf({
      language: "zh-CN", poNumber: "PO-ZH-001", quoteRef: "QU-ZH-001", currency: "USD",
      issuedAt: new Date("2026-10-05T12:00:00Z"), productName: "Akar Dining Chair", brandName: "Anthony Guerrée",
      quantity: 6, unitCents: 182104,
    });
    const text = await pdfText(new Uint8Array(await doc.output("blob").arrayBuffer()));
    expect(text).toContain("采购订单");
    expect(text.replace(/\s+/g, "")).toContain("贸易采购");
    expect(text.replace(/\s+/g, "")).toContain("采购订单");
    expect(text).toContain("Akar Dining Chair");
    expect(text).toContain("Anthony Guerrée");
    expect(text).toContain("10,926.24");
  }, 30_000);

  it("translates priced-email copy but preserves names, priced rows, notes and totals", () => {
    const input = { quoteNumber: "QU-ZH-001", userName: "Cyrille & Elsa", currency: "USD", adminNotes: "<script>unsafe</script>", itemRows: "<tr><td>Akar Dining Chair</td><td>6</td><td>USD 1821.04</td></tr>", subtotalStr: "USD 10926.24" };
    const en = buildPricedQuoteEmail(input);
    const zh = buildPricedQuoteEmail({ ...input, language: "zh-CN" });
    expect(zh.subject).toContain("QU-ZH-001");
    expect(zh.subject).toContain("已核定");
    expect(zh.html).toContain("您的报价已核定");
    expect(zh.html).toContain('lang="zh-CN"');
    for (const output of [en, zh]) {
      expect(output.html).toContain(input.itemRows);
      expect(output.html).toContain(input.subtotalStr);
      expect(output.html).toContain("Cyrille &amp; Elsa");
      expect(output.html).toContain("&lt;script&gt;unsafe&lt;/script&gt;");
      expect(output.html).not.toContain("<script>unsafe");
    }
    expect(buildPricedQuoteEmail({ ...input, language: "en" })).toEqual(en);
  });
});
