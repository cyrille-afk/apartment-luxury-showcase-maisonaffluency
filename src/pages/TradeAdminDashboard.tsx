import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { Helmet } from "react-helmet-async";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, useNavigate } from "@/lib/router-compat";
import { E2ETokenCopier } from "@/components/admin/E2ETokenCopier";
import { NewInquiriesAlert } from "@/components/trade/NewInquiriesAlert";
import { SalesFunnelCard } from "@/components/trade/SalesFunnelCard";
import AdminPriceHistory from "@/components/admin/AdminPriceHistory";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Shield, BarChart3, Newspaper, Award, Upload, DollarSign,
  FolderArchive, PenLine, Box, Presentation, Sparkles, History,
  AlertCircle, ChevronRight, Image, Package, Globe, Instagram,
  ClipboardList, Layers, Settings2, CalendarClock, Users, Truck, Percent, FileBox,
  Inbox, Sparkle, Search, MessageSquare, Send, ScanLine, MousePointerClick,
} from "lucide-react";

interface AdminCard {
  title: string;
  description: string;
  url: string;
  icon: React.ElementType;
  badge?: number;
  superAdminOnly?: boolean;
}

const contentGroup: AdminCard[] = [
  { title: "Journal", description: "Manage articles, pipeline, and editorial content", url: "/trade/journal", icon: Newspaper },
  { title: "Designer Editor", description: "Edit designer profiles, bios, and imagery", url: "/trade/designers/admin", icon: PenLine },
  { title: "Provenance", description: "Certificates of authenticity and timelines", url: "/trade/provenance", icon: Award },
  { title: "Documents", description: "Upload and manage trade catalogues and spec sheets", url: "/trade/documents-admin", icon: Upload },
  { title: "Media Library", description: "Browse and manage uploaded assets", url: "/trade/media", icon: FolderArchive },
  { title: "Presentations", description: "Create and share client presentations", url: "/trade/presentations", icon: Presentation },
  { title: "Developer Pitch", description: "Eight-slide partnership presentation — open it and download the PDF to share with prospective developers", url: "/developer-pitch", icon: Presentation },
];

const commerceGroup: AdminCard[] = [
  { title: "Quote Management", description: "Review and respond to submitted trade quotes", url: "/trade/quotes-admin", icon: DollarSign },
  { title: "Order Timeline", description: "Kanban view of orders from deposit to delivery", url: "/trade/order-timeline", icon: CalendarClock },
  { title: "Sample Requests", description: "Track sample shipments and returns", url: "/trade/admin", icon: Package },
  { title: "Trade Applications & Price Upon Request Submissions", description: "Review and approve new trade registrations, and reply to Price-upon-Request inquiries", url: "/trade/admin", icon: Shield },
  { title: "Registered Users", description: "View all sign-ups, roles, and application status", url: "/trade/registered-users", icon: Users },
  { title: "Studios", description: "Created studios, owners and member counts", url: "/trade/admin/studios", icon: Users },
  { title: "Custom Requests", description: "Concierge inbox — reply to bespoke requests inline", url: "/trade/custom-requests", icon: Inbox },
  { title: "Client Directory", description: "Studio address book — companies, billing addresses, staff contacts, and attached documents (NDA, T&Cs, counterparty forms)", url: "/trade/clients", icon: Users },
  { title: "Quote Request Inbox", description: "Every 'Request a Quote' submission — company, product, selected finish, and contact details", url: "/trade/admin/inquiries", icon: MessageSquare },
  { title: "WhatsApp Alert Log", description: "Delivery status of quote alerts sent to WhatsApp — sent, delivered, failed, with error codes", url: "/trade/admin/whatsapp-alerts", icon: Send },
  { title: "Trade Services Requests", description: "Incoming 'Request Affluency Trade Services' submissions — review, contact, and set status", url: "/trade/admin/service-requests", icon: ClipboardList },
];

const analyticsGroup: AdminCard[] = [
  { title: "Stage 3 Engagement", description: "Hotspot activations, alternative selections and completed swaps over time", url: "/trade/admin/stage-3-analytics", icon: MousePointerClick },
  { title: "Search to Trade", description: "Weekly search visits to designer and piece pages, and the Trade applications they led to", url: "/trade/admin/search-attribution", icon: BarChart3 },
  { title: "AR Experience", description: "Dated AR launch attempts, confirmed opens and fallback-rate trends", url: "/trade/admin/ar-analytics", icon: ScanLine },
  { title: "Directory Activity", description: "Search edits, A–Z selections, profile views and modal dismissals over time", url: "/trade/admin/directory-activity", icon: BarChart3 },
  { title: "Stripe Monitoring", description: "Live delivery health, signature errors, and processing delays", url: "/trade/admin/stripe-metrics", icon: BarChart3 },
  { title: "Insights", description: "Portal engagement, traffic, and usage analytics", url: "/trade/insights", icon: BarChart3 },
  { title: "Downloads by Country", description: "Track catalogue and spec sheet downloads per country", url: "/trade/downloads-by-country", icon: Globe },
  // Magazine Funnel card removed — AD free-download flow discontinued.
  { title: "Client Profiles", description: "AI-powered taste profiles and engagement scores", url: "/trade/client-profiles", icon: Sparkles },
  { title: "Felix Moodboard Usage", description: "One-Click Moodboard Generator submissions by day — keyword vs image/Pinterest link", url: "/trade/admin/felix-usage", icon: BarChart3 },
  { title: "Concierge Token Usage", description: "AI concierge token consumption per user (last 30 days) with cost estimate", url: "/trade/admin/concierge-usage", icon: Sparkles },
  { title: "AI Usage Dashboard", description: "Tokens, requests, and estimated cost by feature and day across all AI features", url: "/trade/admin/ai-usage", icon: BarChart3 },
  { title: "MCP Usage", description: "Public catalog MCP queries, clicks, and conversion analytics", url: "/trade/admin/mcp-usage", icon: Search },
  { title: "RAG Debug", description: "Top matched catalog items, similarity scores, and the context injected into each concierge answer", url: "/trade/admin/rag-debug", icon: Sparkles },
  { title: "Audit Log", description: "Track content changes and admin actions", url: "/trade/audit-log", icon: History },
];

const aiGroup: AdminCard[] = [
  { title: "Description Writer", description: "AI-generated product copy — editorial, technical, or SEO", url: "/trade/description-writer", icon: PenLine },
];

const systemGroup: AdminCard[] = [
  { title: "Admin Tools", description: "Concierge leads, Instagram audit, CAD/3D assets, hotspot mapping, onboarding, heroes, scrapers, OG rescrape, sample requests", url: "/trade/admin/tools", icon: Settings2 },
  { title: "AI Render Studio", description: "Transform 2D elevations and floor plans into stylised 3D axonometric renders using AI", url: "/admin/ai-render-studio", icon: Box },
  { title: "Instagram Audit", description: "Map and verify all designer Instagram accounts", url: "/trade/designers/instagram", icon: Instagram },
  { title: "Product Sheet Audit", description: "Compare Public + Trade product sheets side-by-side in synced iframes", url: "/trade/admin/product-audit", icon: Search },
  { title: "Section Heroes", description: "Manage hero banner images across the portal", url: "/trade/admin", icon: Image },
  { title: "Taxonomy Audit", description: "Find curator picks with non-canonical or mismatched categories", url: "/trade/admin/taxonomy-audit", icon: Layers },
  { title: "Sync Status", description: "Compare Designer Editor vs trade products — flag mismatches", url: "/trade/admin/sync-status", icon: AlertCircle },
  { title: "CAD & 3D Assets", description: "Upload .dwg, .rfa, .skp files per product and per variant", url: "/trade/admin/cad-assets", icon: FileBox },
  { title: "3D Models (GLB)", description: "Upload .glb/.gltf or .obj+.mtl+textures (auto-converted) — powers the interactive 3D viewer", url: "/trade/admin/glb-models", icon: Box },
  { title: "Fabrics & Finishes", description: "Manage upholstery, wood, leather, stone & metal swatches and link them to products", url: "/trade/admin/fabrics", icon: Layers },
  { title: "Bulk Finishes & Fabrics", description: "Edit available_finishes and fabric_options across many trade products at once (add/remove/replace)", url: "/trade/admin/bulk-finishes", icon: Layers },
  { title: "First-login Flow", description: "Edit welcome panel, Quick Tour steps, and replay onboarding for any user", url: "/trade/admin/onboarding", icon: Sparkle },
  { title: "Onboarding Funnel", description: "Step views, sub-step clicks, completes and skips — filterable by device", url: "/trade/admin/onboarding-funnel", icon: BarChart3 },
  { title: "Design Notes Research", description: "Research workspace for Form, Function, Texture & Colour product notes — autosaving drafts with cited sources", url: "/trade/admin/design-note-research", icon: PenLine },
  { title: "Design Note Coverage", description: "Which products have verified design notes — coverage counts, source links, missing-note filters and bulk actions", url: "/trade/admin/design-note-coverage", icon: Search },
  { title: "Duplicate Products", description: "Inspect and hide near-duplicate cards detected in the Trade catalog merge", url: "/trade/admin/duplicates", icon: Layers },
  
];

const shippingGroup: AdminCard[] = [
  { title: "Shipping Estimator", description: "Generate landed-cost quotes for trade users (Phase 1 TMS)", url: "/trade/shipping-estimator", icon: Truck },
  { title: "Shipping Rate Matrix", description: "Manage carrier lanes, rate brackets, and CSV imports", url: "/trade/admin/shipping-rates", icon: Settings2 },
  { title: "Shipping Surcharges", description: "Configure fuel, insurance, customs, and duty rates", url: "/trade/admin/shipping-surcharges", icon: Percent },
  { title: "Brand Lead Times", description: "Default availability + lead times per brand for stock badges", url: "/trade/admin/brand-lead-times", icon: Settings2 },
  { title: "Trade Tiers", description: "Edit Silver/Gold/Platinum discount % and 12-month spend thresholds", url: "/trade/admin/tiers", icon: Percent },
];

const groups = [
  { label: "Content & Editorial", items: contentGroup },
  { label: "Commerce & Operations", items: commerceGroup },
  { label: "Shipping & TMS (Phase 1)", items: shippingGroup },
  { label: "AI Content Studio", items: aiGroup },
  { label: "Analytics & Intelligence", items: analyticsGroup },
  { label: "System & Tools", items: systemGroup },
];

export default function TradeAdminDashboard() {
  const frenchCopy = useFrenchCopy();
  const { isAdmin, isSuperAdmin, loading } = useAuth();
  const navigate = useNavigate();

  // Fetch submitted quotes count for badge
  const { data: submittedCount = 0 } = useQuery({
    queryKey: ["admin-submitted-quotes"],
    queryFn: async () => {
      const { count } = await supabase
        .from("trade_quotes")
        .select("*", { count: "exact", head: true })
        .eq("status", "submitted");
      return count || 0;
    },
    enabled: isAdmin,
  });

  // Fetch pending applications count
  const { data: pendingApps = 0 } = useQuery({
    queryKey: ["admin-pending-apps"],
    queryFn: async () => {
      const { count } = await supabase
        .from("trade_accounts")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending_review");
      return count || 0;
    },
    enabled: isAdmin,
  });

  // Fetch missing IG count
  const { data: missingIg = 0 } = useQuery({
    queryKey: ["ig-missing-count"],
    queryFn: async () => {
      const { data } = await supabase
        .from("designers")
        .select("slug, links")
        .eq("is_published", true);
      if (!data) return 0;
      return data.filter((d) => {
        const links = d.links as any[] | null;
        if (!links || !Array.isArray(links)) return true;
        return !links.some((l: any) => l.type === "Instagram" || l.type === "instagram");
      }).length;
    },
    staleTime: 1000 * 60 * 5,
  });

  // Fetch open custom requests count (anything not resolved/closed)
  const { data: openCustomRequests = 0 } = useQuery({
    queryKey: ["admin-open-custom-requests"],
    queryFn: async () => {
      const { count } = await supabase
        .from("trade_custom_requests")
        .select("*", { count: "exact", head: true })
        .not("status", "in", "(resolved,closed,completed)");
      return count || 0;
    },
    enabled: isAdmin,
  });

  if (loading) return null;
  if (!isAdmin) return <Navigate to="/trade" replace />;

  // Assign badges dynamically
  const getBadge = (title: string) => {
    if (title === "Quote Management") return submittedCount;
    if (title === "Trade Applications & Price Upon Request Submissions") return pendingApps;
    if (title === "Instagram Audit") return missingIg;
    if (title === "Custom Requests") return openCustomRequests;
    return 0;
  };

  return (
    <>
      <Helmet><title>{frenchCopy("Admin Dashboard — Trade Portal — Maison Affluency")}</title></Helmet>

      <div className="max-w-6xl space-y-10">
        <NewInquiriesAlert />
        <SalesFunnelCard />
        <div>
          <h1 className="font-display text-2xl text-foreground"><FrenchText text={"Admin Dashboard"} /></h1>
          <p className="font-body text-sm text-muted-foreground mt-1"> <FrenchText text={"Manage content, operations, and system tools from a single hub."} /> </p>
        </div>

        <AdminPriceHistory />
        {groups.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.superAdminOnly || isSuperAdmin
          );
          if (visibleItems.length === 0) return null;

          return (
            <section key={group.label}>
              <h2 className="font-body text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-3">
                {frenchCopy(group.label)}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {visibleItems.map((card) => {
                  const badge = getBadge(card.title);
                  return (
                    <button
                      key={card.title}
                      onClick={() => navigate(card.url)}
                      className="group flex items-start gap-3 p-4 rounded-lg border border-border hover:border-foreground/30 bg-card text-left transition-all hover:shadow-sm"
                    >
                      <div className="w-9 h-9 rounded-md bg-muted flex items-center justify-center shrink-0 group-hover:bg-foreground/5 transition-colors">
                        <card.icon className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-sm text-foreground">{frenchCopy(card.title)}</span>
                          {badge > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-destructive text-destructive-foreground text-[9px] font-medium leading-none">
                              <AlertCircle className="h-2.5 w-2.5" />
                              {badge}
                            </span>
                          )}
                        </div>
                        <p className="font-body text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                          {frenchCopy(card.description)}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-foreground/60 shrink-0 mt-1 transition-colors" />
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
        {isSuperAdmin && (
          <section>
            <h2 className="font-body text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-3"> <FrenchText text={"Developer Tools"} /> </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <E2ETokenCopier />
            </div>
          </section>
        )}
      </div>
    </>
  );
}
