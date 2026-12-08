import { describe, expect, it } from "vitest";
import { interpolateFrenchTemplate } from "./frenchTemplate";
import { PUBLIC_TEXT_ID } from "./publicIndonesianTranslations";
import { resolvePublicLanguage, translatePublicControlText, translatePublicDimensionText, translatePublicText } from "./publicLanguage";
import { localizedPublicHref } from "./publicLocalizedRoutes";
import { publicLanguageMetadata } from "./publicSeoLanguage";

describe("Indonesian navigation preference", () => {
  it("restores Indonesian on English URLs while explicit Chinese URLs remain authoritative", () => {
    expect(resolvePublicLanguage("en", "id")).toBe("id");
    expect(resolvePublicLanguage(null, "id")).toBe("id");
    expect(resolvePublicLanguage("zh-CN", "id")).toBe("zh-CN");
  });

  it("uses the uploaded primary-navigation and category translations", () => {
    expect(translatePublicText("id", "Designers")).toBe("Desainer");
    expect(translatePublicText("id", "Our Gallery")).toBe("Galeri Kami");
    expect(translatePublicText("id", "Trade Program")).toBe("Program Profesional");
    expect(translatePublicText("id", "Are you a designer or architect?")).toBe("Apakah Anda seorang desainer atau arsitek?");
    expect(translatePublicText("id", "All Categories")).toBe("Semua Kategori");
  });

  it("imports exactly the 1224 changed interface entries from the five reviewed batches", () => {
    expect(Object.keys(PUBLIC_TEXT_ID)).toHaveLength(1224);
  });

  it("uses the second batch's checkout, quotation and finish copy", () => {
    expect(translatePublicText("id", "Back to cart")).toBe("Kembali ke keranjang");
    expect(translatePublicText("id", "Accepted payment methods")).toBe("Metode pembayaran yang diterima");
    expect(translatePublicText("id", "Confirm choice")).toBe("Konfirmasi pilihan");
    expect(translatePublicText("id", "Finish")).toBe("Finishing");
    expect(translatePublicText("id", "\nMessage: __MA_VALUE_0__")).toBe("\nPesan: __MA_VALUE_0__");
  });

  it("preserves source whitespace and opaque dynamic values", () => {
    expect(translatePublicText("id", " Accept")).toBe(" Terima");
    expect(interpolateFrenchTemplate(translatePublicText("id", "All __MA_VALUE_0__"), ["Desainer"])).toBe("Semua Desainer");
    expect(interpolateFrenchTemplate(translatePublicText("id", "Country: __MA_VALUE_0__"), ["Singapore"])).toBe("Negara: Singapore");
  });

  it("keeps placeholders and identities unchanged", () => {
    expect(translatePublicText("id", "__MA_VALUE_0__ pending quote request__MA_VALUE_1__")).toMatch(/^__MA_VALUE_0__ .+__MA_VALUE_1__$/);
    expect(translatePublicText("id", "Akar Dining Chair")).toBe("Akar Dining Chair");
    expect(translatePublicText("id", "Pierre Augustin Rose")).toBe("Pierre Augustin Rose");
  });

  it("translates control labels but leaves measurements unchanged", () => {
    expect(translatePublicControlText("id", "Select Your Oak Finish")).toBe("Pilih Finishing Oak");
    expect(translatePublicDimensionText("id", "W 172 x D 48 x H 81 cm")).toBe("W 172 x D 48 x H 81 cm");
    expect(translatePublicDimensionText("id", "4 Doors")).toBe("4 pintu");
  });

  it("uses Indonesian metadata and English URLs without creating dedicated ID routes", () => {
    expect(publicLanguageMetadata("id")).toEqual({ language: "id", locale: "id_ID" });
    expect(localizedPublicHref("/zh/products-category/seating?sort=new#catalogue", "id")).toBe("/products-category/seating?sort=new#catalogue");
    expect(localizedPublicHref("/trade/projects", "id")).toBe("/trade/projects");
  });
});

describe("Indonesian third batch", () => {
  it("translates quote copy while keeping amounts and placeholders", () => {
    expect(translatePublicText("id", " (incl.")).toBe(" (termasuk");
    expect(translatePublicText("id", " (+2% FX buffer). DDP — UK customs, duty & VAT included. Payments & deposits remain in ")).toContain("+2%");
  });
});

describe("Indonesian public coverage beyond the uploaded batches", () => {
  it("translates product controls and keeps prices and names", async () => {
    const { translatePublicText, translatePublicControlText, translatePublicPrice } = await import("./publicLanguage");
    expect(translatePublicText("id", "Place Order")).not.toBe("Place Order");
    expect(translatePublicText("id", "Price upon Request")).toBe("Harga atas Permintaan");
    expect(translatePublicControlText("id", "Select Your Base")).toMatch(/^Pilih /);
    expect(translatePublicControlText("id", "Handcrafted in Germany")).toMatch(/^Dibuat dengan tangan di /);
    expect(translatePublicControlText("id", "10-16 weeks")).toBe("10-16 minggu");
    expect(translatePublicPrice("id", "From S$6,643")).toBe("Mulai dari S$6,643");
    expect(translatePublicText("id", "View all 17 designers")).toBe("Lihat semua 17 desainer");
    expect(translatePublicText("en", "Place Order")).toBe("Place Order");
  });
});

  it("preserves amounts in generated edition and price labels", () => {
    expect(translatePublicText("id", "Limited Edition of 8 Pieces")).toMatch(/8/);
    expect(translatePublicText("en", "Limited Edition of 8 Pieces")).toBe("Limited Edition of 8 Pieces");
  });
