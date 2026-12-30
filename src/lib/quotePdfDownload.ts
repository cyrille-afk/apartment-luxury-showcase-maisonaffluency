import type { QuotePdfArgs } from "./quotePdf";

/** Downloading a quotation must not imply unconfirmed freight is included. */
export function quotePdfDownloadArgs(args: QuotePdfArgs, freightMissing: boolean): QuotePdfArgs {
  // Project notes are internal context, not customer-facing PDF content.
  const { notes: _notes, ...downloadArgs } = args;
  const manualFreight = args.extras?.some((row) => /freight|shipping|transport|delivery/i.test(row.label || "") && row.amountCents > 0);
  if (!freightMissing || (args.shippingEstimateCents ?? 0) > 0 || manualFreight) return downloadArgs;
  const { freightAudit: _audit, ...rest } = downloadArgs;
  return { ...rest, shippingQuotedSeparately: true };
}
