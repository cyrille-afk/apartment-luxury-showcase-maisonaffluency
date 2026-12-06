import { splitDimensionQualifier, toImperialLine } from "@/lib/formatDimensions";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { translatePublicDimensionText } from "@/lib/publicLanguage";

/** Units must belong to a numeric measurement, not ordinary prose such as "in oak". */
export function hasDimensionMeasurement(text: string): boolean {
  const measurement = /\d+(?:[.,]\d+)?\s*(?:[WDLH]\.?\s*)?(?:\([^)]*\)\s*)?/;
  const metric = new RegExp(`${measurement.source}(?:cm|mm|m)\\b`, "i");
  // "in" is a unit only at a measurement boundary. A following prose word
  // or count ("woven in 2026 in Italy", "2 in 1") makes it a preposition.
  const inches = new RegExp(`${measurement.source}in(?:ches?)?\\b(?=\\s*(?:$|[|/;,()×″”]|\\s[-–—]\\s|[xX]\\s*\\d|(?:W|D|H|L|SH|AH|AR)\\b\\s*\\d|(?:wide|high|deep|long|diameter)\\b))`, "i");
  return metric.test(text) || inches.test(text);
}

/** Preserve each measurement row and keep auxiliary chair heights together. */
export function splitDimensionHeights(text: string): { main: string; heights: string } {
  const match = text.match(/\s*(?:\/|;|·|,|[-–—])\s*(?=(?:SH|AH|AR|Seat\s+Height|Arm\s+Height)\b)/i);
  if (!match || match.index === undefined) return { main: text.trim(), heights: "" };
  return { main: text.slice(0, match.index).trim(), heights: text.slice(match.index + match[0].length).trim() };
}

export default function DimensionText({ text, inlineHeights = false }: { text: string; inlineHeights?: boolean }) {
  const { language } = usePublicLanguage();
  if (!hasDimensionMeasurement(text)) return <>{translatePublicDimensionText(language, text)}</>;
  const { dim, qual } = splitDimensionQualifier(text);
  const [metric, suppliedImperial] = dim.split(/\s*\|\s*/);
  const imperial = suppliedImperial || toImperialLine(metric);
  const rows = [metric, imperial].filter((line): line is string => Boolean(line));
  return <span className="block" data-dimension-lines>
    {rows.map((row, index) => {
      const { main, heights } = splitDimensionHeights(row);
      const localizedMain = translatePublicDimensionText(language, main);
      const localizedHeights = translatePublicDimensionText(language, heights);
      return <span key={index} className={index ? "mt-1 block text-xs text-muted-foreground" : "block"}>
        {inlineHeights ? <span className="block">
          <span className="whitespace-nowrap">{localizedMain}</span>
          {localizedHeights && <span className="whitespace-nowrap">{` / ${localizedHeights}`}</span>}
        </span> : <>
          <span className="block whitespace-normal break-words">{localizedMain}</span>
          {localizedHeights && <span className="block whitespace-normal break-words">{localizedHeights}</span>}
        </>}
      </span>;
    })}
    {qual && <span className="mt-1 block text-xs text-muted-foreground">{translatePublicDimensionText(language, qual)}</span>}
  </span>;
}