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
    <div role="group" data-language-switcher aria-label="Language / 语言" className={cn("flex shrink-0 items-center font-body text-[10px] font-medium tracking-[0.08em]", className)}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Choose language. Current language ${language === "en" ? "English" : "Simplified Chinese"}`}
            className="flex min-h-8 items-center gap-1 px-0.5 text-foreground transition-opacity hover:opacity-60"
          >
            <span lang={language === "en" ? "en" : "zh-CN"}>{language === "en" ? "EN" : "CN"}</span>
            <ChevronDown className="size-3" strokeWidth={1.5} aria-hidden="true" />
          </button>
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
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
