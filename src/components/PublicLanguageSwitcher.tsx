import { Check, ChevronDown } from "lucide-react";
import { useLocation, useNavigate } from "@/lib/router-compat";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { type PublicLanguage } from "@/lib/publicLanguage";
import { hasChineseRoute, localizedPublicHref } from "@/lib/publicLocalizedRoutes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export default function PublicLanguageSwitcher({ className, onSelect }: { className?: string; onSelect?: () => void }) {
  const { language, setLanguage } = usePublicLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const select = (next: PublicLanguage) => {
    if (next === language) return;
    setLanguage(next);
    onSelect?.();
    if (hasChineseRoute(location.pathname)) {
      navigate(localizedPublicHref(`${location.pathname}${location.search || ""}${location.hash ? `#${location.hash.replace(/^#/, "")}` : ""}`, next), { state: { preserveScroll: true }, publicLanguage: next });
    }
  };

  return (
    <div role="group" data-language-switcher aria-label="Language / 语言 / Langue" className={cn("flex shrink-0 items-center font-body text-[10px] font-medium tracking-[0.08em]", className)}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            aria-label={`Choose language. Current language ${language === "en" ? "English" : language === "fr" ? "French" : "Simplified Chinese"}`}
            className={cn(
              "flex h-auto min-h-8 items-center rounded-none py-0 text-foreground transition-opacity hover:bg-transparent hover:opacity-60",
              language !== "en" ? "gap-2 px-1" : "gap-1 px-0.5"
            )}
          >
            {language !== "en" ? (
              <>
                <span className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="text-base lg:text-lg leading-none">{language === "fr" ? "🇫🇷" : "🇨🇳"}</span>
                  <span className="font-body text-[11px] font-normal uppercase tracking-[0.18em] whitespace-nowrap">{language === "fr" ? "FR" : "CN"}</span>
                </span>
                <span className="h-3 w-px bg-current opacity-35 shrink-0" aria-hidden="true" />
                <span className="flex items-center gap-1">
                  <span lang={language} className="text-[11px] font-medium tracking-normal whitespace-nowrap">{language === "fr" ? "Français" : "简体中文"}</span>
                  <ChevronDown className="size-3 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                </span>
              </>
            ) : (
              <>
                <span lang="en">EN</span>
                <ChevronDown className="size-3" strokeWidth={1.5} aria-hidden="true" />
              </>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={8} className="min-w-[190px] rounded-none border-border bg-background p-1 font-body text-foreground">
          <DropdownMenuItem
            lang="en"
            aria-label="Switch to English"
            onSelect={() => select("en")}
            className="flex min-h-11 cursor-pointer items-center gap-3 px-3 font-body text-xs tracking-[0.08em]"
          >
            <span className="w-5">EN</span>
            <span>English</span>
            {language === "en" && <Check className="ml-auto size-3.5" strokeWidth={1.5} aria-hidden="true" />}
          </DropdownMenuItem>
          <DropdownMenuItem
            lang="zh-CN"
            aria-label="切换为简体中文"
            onSelect={() => select("zh-CN")}
            className="flex min-h-11 cursor-pointer items-center gap-3 px-3 font-body text-xs tracking-[0.08em]"
          >
            <span aria-hidden="true" className="text-base leading-none">🇨🇳</span>
            <span>CN</span>
            <span lang="zh-CN" className="tracking-normal">简体中文</span>
            {language === "zh-CN" && <Check className="ml-auto size-3.5" strokeWidth={1.5} aria-hidden="true" />}
          </DropdownMenuItem>
          <DropdownMenuItem
            lang="fr"
            aria-label="Passer en français"
            onSelect={() => select("fr")}
            className="flex min-h-11 cursor-pointer items-center gap-3 px-3 font-body text-xs tracking-[0.08em]"
          >
            <span aria-hidden="true" className="text-base leading-none">🇫🇷</span>
            <span>FR</span>
            <span lang="fr" className="tracking-normal">Français</span>
            {language === "fr" && <Check className="ml-auto size-3.5" strokeWidth={1.5} aria-hidden="true" />}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
