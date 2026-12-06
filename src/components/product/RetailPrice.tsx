import { cn } from "@/lib/utils";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { translatePublicPrice } from "@/lib/publicLanguage";

/** Client-facing price typography shared by product pages and workspaces. */
export default function RetailPrice({ label, className }: { label?: string | null; className?: string }) {
  const { language, t } = usePublicLanguage();
  const localized = translatePublicPrice(language, label ?? null);
  const normalized = label?.trim().toLowerCase();
  const hasPrice = Boolean(label && normalized !== "price upon request" && label.trim() !== "价格请咨询");
  return (
    <p data-retail-price className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-1 font-body font-light text-base md:text-lg leading-snug tabular-nums text-foreground", className)}>
      <span>{hasPrice ? localized : t("Price upon Request")}</span>
      {hasPrice && <span className="font-body text-[10px] font-normal uppercase text-muted-foreground">{t("Retail Price")}</span>}
    </p>
  );
}