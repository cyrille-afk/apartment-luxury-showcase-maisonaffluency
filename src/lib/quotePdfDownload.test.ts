import { expect, it } from "vitest";
import { quotePdfDownloadArgs } from "./quotePdfDownload";
import type { QuotePdfArgs } from "./quotePdf";
const base = { subtotalCents: 2843800, shippingEstimateCents: 0, extras: [], freightAudit: { destination: "MY" } } as unknown as QuotePdfArgs;
it("allows a freight-excluded download without inventing freight or changing prices", () => {
  const args = quotePdfDownloadArgs(base, true);
  expect(args.shippingQuotedSeparately).toBe(true);
  expect(args.freightAudit).toBeUndefined();
  expect(args.shippingEstimateCents).toBe(0);
  expect(args.subtotalCents).toBe(2843800);
  expect(base.shippingQuotedSeparately).toBeUndefined();
});
it("preserves confirmed estimates", () => {
  const args = { ...base, shippingEstimateCents: 50000 };
  expect(quotePdfDownloadArgs(args, true)).toEqual(args);
});
it("preserves manually quoted freight", () => {
  const args = { ...base, extras: [{ label: "Freight", amountCents: 50000 }] };
  expect(quotePdfDownloadArgs(args, true)).toEqual(args);
});
it("preserves fully resolved freight", () => expect(quotePdfDownloadArgs(base, false)).toEqual(base));
it.each([true, false])("omits project notes from downloads with freightMissing=%s without changing the saved context", (freightMissing) => {
  const args = { ...base, notes: "Auto-drafted from inquiry. Original message: private context" };
  const download = quotePdfDownloadArgs(args, freightMissing);
  expect(download).not.toHaveProperty("notes");
  expect(download.subtotalCents).toBe(args.subtotalCents);
  expect(args.notes).toBe("Auto-drafted from inquiry. Original message: private context");
});
