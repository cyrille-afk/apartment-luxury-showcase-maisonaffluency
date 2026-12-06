import { useLocation, useNavigate } from "@/lib/router-compat";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { isPublicHomePath, type PublicLanguage } from "@/lib/publicLanguage";
import { cn } from "@/lib/utils";

export default function PublicLanguageSwitcher({ className, onSelect }: { className?: string; onSelect?: () => void }) {
  const { language, setLanguage } = usePublicLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const select = (next: PublicLanguage) => {
    if (next === language) return;
    setLanguage(next);
    onSelect?.();
    if (isPublicHomePath(location.pathname)) {
      navigate(next === "zh-CN" ? "/zh" : "/", { state: { preserveScroll: true } });
    }
  };

  return (
    <div role="group" data-language-switcher aria-label="Language / 语言" className={cn("flex shrink-0 items-center gap-1 font-body text-[10px] font-medium tracking-[0.08em]", className)}>
      <button
        type="button"
        lang="en"
        aria-label="Switch to English"
        aria-pressed={language === "en"}
        onClick={() => select("en")}
        className={cn("min-h-8 px-0.5 transition-opacity hover:opacity-60", language === "en" ? "text-foreground underline underline-offset-4" : "text-muted-foreground")}
      >
        EN
      </button>
      <span aria-hidden="true" className="text-border">/</span>
      <button
        type="button"
        lang="zh-CN"
        aria-label="切换为简体中文"
        aria-pressed={language === "zh-CN"}
        onClick={() => select("zh-CN")}
        className={cn("min-h-8 px-0.5 tracking-normal transition-opacity hover:opacity-60", language === "zh-CN" ? "text-foreground underline underline-offset-4" : "text-muted-foreground")}
      >
        中文
      </button>
    </div>
  );
}
