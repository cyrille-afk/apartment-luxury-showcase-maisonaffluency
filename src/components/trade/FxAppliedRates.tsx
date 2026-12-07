import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText } from "@/components/FrenchText";
/**
 * FxAppliedRates
 *
 * Compact, auditable readout of the exact FX rates that were multiplied into
 * the visible converted total. Sits next to the currency toggle / FxSourceBadge
 * so a user can answer "what rate did we use, and from which currency?"
 * without opening devtools or digging through logs.
 *
 * Each pair renders as e.g. `EUR → SGD @ 1.4600` with a subtle tone hint that
 * matches the FxSourceBadge (ECB / fallback / offline). If there are no cross-
 * currency pairs (`identity`), nothing is rendered.
 */
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { describeFxSource, type FxSource } from "@/lib/fxRates";

export interface FxAppliedPair {
  src: string;
  tgt: string;
  rate: number;
  source: FxSource;
  /** Epoch ms when the rate was fetched/resolved. */
  fetchedAt?: number;
  /** Cache TTL in ms (how long this rate is reused before refetch). */
  cacheTtlMs?: number;
}

const formatFetchedAt = (ts: number) =>
  new Date(ts).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const formatTtl = (ms: number) => `${Math.round(ms / 60000)}-min cache`;

const toneClass: Record<string, string> = {
  live:      "text-emerald-700 dark:text-emerald-300 border-emerald-300/50",
  fallback:  "text-amber-700 dark:text-amber-300 border-amber-300/50",
  hardcoded: "text-orange-800 dark:text-orange-300 border-orange-300/50",
  none:      "text-muted-foreground border-muted-foreground/20",
};

export function FxAppliedRates({
  pairs,
  className = "",
}: {
  pairs: FxAppliedPair[];
  className?: string;
}) {
  const frenchTemplate = useFrenchTemplate();
  if (!pairs.length) return null;
  const latestFetch = Math.max(...pairs.map((p) => p.fetchedAt ?? 0));
  const ttlMs = pairs.find((p) => p.cacheTtlMs)?.cacheTtlMs;
  return (
    <div className={`flex flex-wrap items-center gap-1 ${className}`}>
      {pairs.map((p) => {
        const { label, tone, detail } = describeFxSource(p.source);
        // Show enough precision to reconstruct a total: 4dp handles the small
        // rates (JPY, AED) without truncation error on line-item cents.
        const rateStr = p.rate.toLocaleString(undefined, {
          minimumFractionDigits: 4,
          maximumFractionDigits: 4,
        });
        return (
          <Tooltip key={`${p.src}_${p.tgt}`}>
            <TooltipTrigger asChild>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-mono leading-none ${toneClass[tone]}`}
                aria-label={frenchTemplate("Applied rate: 1 __MA_VALUE_0__ = __MA_VALUE_1__ __MA_VALUE_2__, source __MA_VALUE_3____MA_VALUE_4__", [p.src, rateStr, p.tgt, label, p.fetchedAt ? `, fetched ${formatFetchedAt(p.fetchedAt)}` : ""])}
              >
                {p.src} → {p.tgt} @ {rateStr}
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-xs text-xs">
              1 {p.src} = {rateStr} {p.tgt}
              <br />
              <FrenchText text={"Source: "} />{label} — {detail}
              {p.fetchedAt ? (
                <>
                  <br />
                  <FrenchText text={"Fetched: "} />{new Date(p.fetchedAt).toLocaleString()}
                  {p.cacheTtlMs ? ` · ${formatTtl(p.cacheTtlMs)}` : ""}
                </>
              ) : null}
            </TooltipContent>
          </Tooltip>
        );
      })}
      {latestFetch > 0 && (
        <span
          className="text-[9px] font-body text-muted-foreground uppercase tracking-widest"
          aria-label={frenchTemplate("FX rates last fetched at __MA_VALUE_0____MA_VALUE_1__", [new Date(latestFetch).toLocaleString(), ttlMs ? `, reused for up to ${formatTtl(ttlMs)} before refresh` : ""])}
        >
          <FrenchText text={"· fetched "} />{formatFetchedAt(latestFetch)}{ttlMs ? ` · ${formatTtl(ttlMs)}` : ""}
        </span>
      )}
    </div>
  );
}

export default FxAppliedRates;
