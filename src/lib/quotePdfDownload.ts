import type { QuotePdfArgs } from "./quotePdf";

/** Downloading a quotation must not imply unconfirmed freight is included. */
export function quotePdfDownloadArgs(args: QuotePdfArgs, freightMissing: boolean): QuotePdfArgs {
  const manualFreight = args.extras?.some((row) => /freight|shipping|transport|delivery/i.test(row.label || "") && row.amountCents > 0);
  if (!freightMissing || (args.shippingEstimateCents ?? 0) > 0 || manualFreight) return args;
  const { freightAudit: _audit, ...rest } = args;
  return { ...rest, shippingQuotedSeparately: true };
}
