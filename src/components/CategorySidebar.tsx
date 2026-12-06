import React, { useState, useEffect } from "react";
import { ChevronRight, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { CATEGORY_ORDER, SUBCATEGORY_MAP } from "@/lib/productTaxonomy";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";

interface CategorySidebarProps {
  activeCategory: string | null;
  activeSubcategory: string | null;
  onSelect: (category: string | null, subcategory: string | null) => void;
  className?: string;
  itemCounts?: Record<string, number>;
  sectionLabel?: string;
  onOpenChange?: (open: boolean) => void;
  isOpen?: boolean;
  children?: React.ReactNode;
}

const CategorySidebar: React.FC<CategorySidebarProps> = ({ activeCategory, activeSubcategory, onSelect, className, itemCounts, sectionLabel, onOpenChange, isOpen: controlledOpen, children }) => {
  const { t } = usePublicLanguage();
  const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set());
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = (open: boolean) => {
    setInternalOpen(open);
    onOpenChange?.(open);
  };

  // Expand the active category's subcategory list (don't force sidebar open).
  useEffect(() => {
    const parentCat = activeCategory || (activeSubcategory
      ? CATEGORY_ORDER.find(cat => SUBCATEGORY_MAP[cat]?.includes(activeSubcategory))
      : null);

    if (parentCat) {
      setExpandedCats(prev => {
        const next = new Set(prev);
        next.add(parentCat);
        return next;
      });
    }
  }, [activeCategory, activeSubcategory]);

  const toggleExpand = (cat: string) => {
    setExpandedCats(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const handleClearAll = () => {
    onSelect(null, null);
  };

  const hasActiveFilter = activeCategory || activeSubcategory;
  const hasSubs = (cat: string) => (SUBCATEGORY_MAP[cat]?.length ?? 0) > 0;

  // Count active filters
  const activeCount = activeSubcategory ? 1 : (activeCategory ? 1 : 0);

  return (
    <aside
      aria-hidden={!isOpen}
      className={cn(
        "hidden md:flex flex-col shrink-0 sticky top-24 self-start max-h-[calc(100vh-7rem)] pt-4 transition-all duration-200",
        isOpen ? "w-44 lg:w-48 pr-1 overflow-y-auto opacity-100" : "w-0 pr-0 overflow-hidden opacity-0 pointer-events-none",
        className,
      )}
    >
      {/* Clear All (kept out of the Categories accordion so it's always reachable) */}
      <div className="flex items-center justify-end mb-2 pl-1 pr-0.5">
        <button
          onClick={handleClearAll}
          className={cn(
            "px-5 py-1.5 rounded-full border font-body text-xs transition-all duration-300",
            hasActiveFilter
              ? "bg-white border-[hsl(var(--gold))] shadow-[0_0_0_1px_hsl(var(--gold)/0.3)] hover:shadow-[0_0_0_2px_hsl(var(--gold)/0.5)] text-foreground"
              : "bg-white/60 border-border/40 text-muted-foreground/50 cursor-default"
          )}
        >
          {t("Clear All")}
        </button>
      </div>

      {/* Categories accordion — closed by default; opens automatically if a category is active */}
      <CategoriesAccordion defaultOpen={!!hasActiveFilter}>
      <nav className="flex flex-col animate-in slide-in-from-left-2 duration-200">

        {CATEGORY_ORDER.map(cat => {
          const isExpanded = expandedCats.has(cat);
          const isActiveCat = activeCategory === cat;
          const subs = SUBCATEGORY_MAP[cat] || [];
          const hasSubcats = hasSubs(cat);

          return (
            <div key={cat} className="border-b border-border/20 last:border-b-0">
              <div className="flex items-center gap-3 py-3 px-1">
                <Checkbox
                  checked={isActiveCat}
                  onCheckedChange={() => {
                    if (isActiveCat) {
                      onSelect(null, null);
                    } else {
                      onSelect(cat, null);
                    }
                  }}
                  className="h-[18px] w-[18px] rounded-none border-2 border-foreground/40 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
                <span
                  onClick={() => {
                    if (isActiveCat) {
                      onSelect(null, null);
                    } else {
                      onSelect(cat, null);
                    }
                  }}
                  className={cn(
                    "flex-1 font-body text-[11px] uppercase tracking-[0.2em] cursor-pointer transition-colors",
                    isActiveCat ? "text-foreground font-semibold" : "text-foreground hover:text-foreground"
                  )}
                >
                  {t(cat)}
                </span>
                {hasSubcats && (
                  <button
                    onClick={() => toggleExpand(cat)}
                    className="text-muted-foreground hover:text-foreground transition-colors p-0.5"
                  >
                    <ChevronRight
                      className={cn(
                        "h-4 w-4 transition-transform duration-200",
                        isExpanded && "rotate-90"
                      )}
                    />
                  </button>
                )}
              </div>

              {isExpanded && subs.length > 0 && (
                <div className="ml-8 pl-3 border-l border-border/30 flex flex-col gap-0.5 pb-3">
                  {subs.map(sub => {
                    const isActiveSub = activeSubcategory === sub && activeCategory === cat;
                    return (
                      <div key={sub} className="flex items-center gap-2.5 py-1.5">
                        <Checkbox
                          checked={isActiveSub}
                          onCheckedChange={() => {
                            if (isActiveSub) {
                              onSelect(cat, null);
                            } else {
                              onSelect(cat, sub);
                            }
                          }}
                          className="h-4 w-4 rounded-none border-2 border-foreground/30 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                        />
                        <span
                          onClick={() => {
                            if (isActiveSub) {
                              onSelect(cat, null);
                            } else {
                              onSelect(cat, sub);
                            }
                          }}
                          className={cn(
                            "flex min-w-0 flex-1 items-center justify-between gap-2 font-body text-[10px] tracking-[0.15em] cursor-pointer transition-colors",
                            isActiveSub
                              ? "text-[hsl(var(--accent))] font-semibold"
                              : "text-foreground hover:text-foreground"
                          )}
                        >
                          <span className="min-w-0 truncate">{t(sub)}</span>
                          {itemCounts && itemCounts[sub] !== undefined && (
                            <span className="shrink-0 text-[9px] text-muted-foreground/70 font-normal tabular-nums">
                              {itemCounts[sub]}
                            </span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      </CategoriesAccordion>
      {children}
    </aside>
  );
};

/** Collapsible "CATEGORIES" heading; closed by default so all sidebar sections start collapsed. */
const CategoriesAccordion: React.FC<{ defaultOpen?: boolean; children: React.ReactNode }> = ({ defaultOpen, children }) => {
  const { t } = usePublicLanguage();
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <div className="flex flex-col">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between py-2 px-1 text-left border-b border-border/20"
      >
        <span className="font-body text-[11px] uppercase tracking-[0.2em] text-foreground font-semibold">
          {t("Categories")}
        </span>
        <ChevronRight className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-90")} />
      </button>
      {open && children}
    </div>
  );
};

export default CategorySidebar;
