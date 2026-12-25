import { ArrowRight } from "lucide-react";
import { Link } from "@/lib/router-compat";
import { getVisitEntry } from "@/lib/visitAttribution";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";

const copy = {
  en: {
    heading: "For architects & interior designers",
    lead: "Considering {name} for a residential project?",
    detail: "Bring your residential projects into a complete Trade workspace—from sourcing and specification to client presentations and procurement. Build project folders and mood boards, compare pieces and finishes, visualise rooms in 3D, and prepare branded specifications, FF&E schedules and quotations. Manage budgets, orders and delivery alongside Felix sourcing assistance, a dedicated advisor, material samples, bespoke requests and trade pricing.",
    explore: "Explore the Trade Program",
  },
  "zh-CN": {
    heading: "面向建筑师与室内设计师",
    lead: "正在为住宅项目考虑 {name}？",
    detail: "在完整的贸易工作空间中推进住宅项目，涵盖选品、规格编制、客户演示与采购。创建项目文件夹与情绪板，比较单品和饰面，以 3D 呈现空间，并制作带工作室品牌的规格文件、FF&E 清单与报价。管理预算、订单及交付，同时享有 Felix 选品协助、专属顾问、材料样品、定制服务与贸易价格。",
    explore: "探索贸易计划",
  },
  id: {
    heading: "Untuk arsitek & desainer interior",
    lead: "Mempertimbangkan {name} untuk proyek hunian?",
    detail: "Kembangkan proyek hunian Anda dalam ruang kerja Trade yang lengkap—mulai dari pencarian produk dan penyusunan spesifikasi hingga presentasi klien dan pengadaan. Buat folder proyek dan mood board, bandingkan produk dan finishing, visualisasikan ruang dalam 3D, serta siapkan spesifikasi beridentitas studio, jadwal FF&E dan penawaran. Kelola anggaran, pesanan dan pengiriman, didukung bantuan pencarian produk Felix, penasihat khusus, sampel material, permintaan khusus dan harga trade.",
    explore: "Jelajahi Trade Program",
  },
  fr: {
    heading: "Pour les architectes et décorateurs d’intérieur",
    lead: "Vous envisagez {name} pour un projet résidentiel ?",
    detail: "Développez vos projets résidentiels dans un espace Trade complet, de la recherche de pièces et des spécifications aux présentations clients et aux achats. Créez des dossiers de projet et des planches d’ambiance, comparez les pièces et les finitions, visualisez les espaces en 3D et préparez des spécifications à votre image, des tableaux FF&E et des devis. Gérez budgets, commandes et livraisons, avec l’aide de Felix pour la sélection, un conseiller dédié, des échantillons de matériaux, des demandes sur mesure et des tarifs professionnels.",
    explore: "Découvrir le Trade Program",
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
          <Link to={programPath} onClickCapture={() => { window.__lovableEvents?.track?.("project.trade_invitation_clicked", { page_type: "designer", entry_channel: getVisitEntry()?.channel ?? "direct" }); }} className="inline-flex items-center gap-2 border border-foreground/25 px-4 py-3 font-body text-xs text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {text.explore}<ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
