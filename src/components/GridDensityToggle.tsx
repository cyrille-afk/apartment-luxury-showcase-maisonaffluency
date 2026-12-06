import { Grid3X3, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";

/**
 * Pill-style 3/4-column grid density toggle — the same control used on the
 * room category pages (ProductGrid). Desktop only; the active icon shares
 * the filter capsule styling; no outer frame offsets the gallery edge.
 */
export default function GridDensityToggle({
  value,
  onChange,
  className,
  disabled = false,
}: {
  /** Currently active desktop column count (3 or 4). */
  value: 3 | 4;
  onChange: (next: 3 | 4) => void;
  className?: string;
  disabled?: boolean;
}) {
  const { language } = usePublicLanguage();
  return (
    <div
      className={cn(
        "hidden md:flex items-center gap-1",
        className,
      )}
    >
      {([3, 4] as const).map((cols) => {
        const active = value === cols;
        const Icon = cols === 4 ? LayoutGrid : Grid3X3;
        return (
          <Button
            variant={active ? "collection-active" : "ghost"}
            size="collection-capsule"
            key={cols}
            type="button"
            disabled={disabled}
            onClick={() => onChange(cols)}
            aria-label={language === "zh-CN" ? `以 ${cols} 列显示` : `Display ${cols} columns`}
            aria-pressed={active}
            title={language === "zh-CN" ? `以 ${cols} 列显示` : `Display ${cols} columns`}
            className={cn(
              "shrink-0 transition-all disabled:opacity-40",
              !active && "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon size={15} strokeWidth={1.5} />
          </Button>
        );
      })}
    </div>
  );
}
