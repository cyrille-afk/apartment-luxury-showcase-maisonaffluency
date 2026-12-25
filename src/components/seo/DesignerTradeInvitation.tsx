import { ArrowRight } from "lucide-react";
import { Link } from "@/lib/router-compat";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";

const copy = {
  en: {
    heading: "For architects & interior designers",
    lead: "Considering {name} for a residential project?",
    detail: "Explore the Maison Affluency Trade Program: a curated collection of masterworks, reeditions and contemporary design, Felix mood boards and client presentations, and floor-plan-to-3D tools. Approved members can request trade pricing and bespoke quotations.",
    explore: "Explore the Trade Program", apply: "Apply for Trade access",
  },
  "zh-CN": {
    heading: "面向建筑师与室内设计师",
    lead: "正在为住宅项目考虑 {name}？",
    detail: "探索 Maison Affluency 贸易计划：甄选大师杰作、经典复刻与当代设计，使用 Felix 情绪板与客户演示，以及从平面图到 3D 的工具。获批会员可申请贸易价格与定制报价。",
    explore: "探索贸易计划", apply: "申请贸易权限",
  },
  id: {
    heading: "Untuk arsitek & desainer interior",
    lead: "Mempertimbangkan {name} untuk proyek hunian?",
    detail: "Jelajahi Trade Program Maison Affluency: koleksi terkurasi karya maestro, reedisi dan desain kontemporer, mood board Felix dan presentasi klien, serta alat denah-ke-3D. Anggota yang disetujui dapat meminta harga trade dan penawaran khusus.",
    explore: "Jelajahi Trade Program", apply: "Ajukan akses Trade",
  },
  fr: {
    heading: "Pour les architectes et décorateurs d’intérieur",
    lead: "Vous envisagez {name} pour un projet résidentiel ?",
    detail: "Découvrez le Trade Program Maison Affluency : une collection de chefs-d’œuvre, de rééditions et de design contemporain, les planches d’ambiance Felix et les présentations clients, ainsi que les outils de conversion de plans en 3D. Les membres agréés peuvent demander des tarifs professionnels et des devis sur mesure.",
    explore: "Découvrir le Trade Program", apply: "Demander un accès Trade",
  },
};

export default function DesignerTradeInvitation({ designerName }: { designerName: string }) {
  const { language } = usePublicLanguage();
  const text = copy[language];
  const programPath = language === "id" ? "/id/trade-program" : "/trade-program";
  return (
    <section aria-label={text.heading} className="my-5 border-y border-border py-5 md:py-6">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-8">
        <div className="min-w-0 max-w-3xl">
          <h2 className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{text.heading}</h2>
          <p className="mt-2 font-display text-lg md:text-xl text-foreground">{text.lead.replace("{name}", designerName)}</p>
          <p className="mt-2 font-body text-sm leading-relaxed text-muted-foreground">{text.detail}</p>
        </div>
        <div className="flex flex-col items-start gap-3">
          <Link to={programPath} className="inline-flex items-center gap-2 border border-foreground/25 px-4 py-3 font-body text-xs text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {text.explore}<ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </Link>
          <Link to={`${programPath}?intent=apply`} className="font-body text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{text.apply}</Link>
        </div>
      </div>
    </section>
  );
}
