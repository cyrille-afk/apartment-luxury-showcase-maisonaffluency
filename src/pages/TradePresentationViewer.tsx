import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, useRef, useEffect, useCallback } from "react";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { toast } from "sonner";
import { Helmet } from "react-helmet-async";
import { useExportCurrency } from "@/lib/displayMoney";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useRealtimeTables } from "@/contexts/RealtimeMultiplexerContext";
import { Navigate, useParams, useNavigate } from "@/lib/router-compat";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ChevronLeft, Download, Maximize2, Minimize2, MessageSquare, Send, FileDown, Loader2, Link2, Check } from "lucide-react";
import { format } from "date-fns";
import PresentationProductGrid from "@/components/trade/PresentationProductGrid";
import PresentationQuoteSummary from "@/components/trade/PresentationQuoteSummary";
import { LIABILITY_ANCHOR, slideIsQuoteBearing } from "@/lib/slideIsQuoteBearing";
import PresentationProductTooltip from "@/components/trade/PresentationProductTooltip";
// Lazy-loaded to avoid crash on module init
const loadPdfRenderer = () => import("@react-pdf/renderer");
const loadPresentationPDF = () => import("@/components/trade/PresentationPDF");

interface Slide {
  id: string;
  image_url: string;
  title: string;
  description: string | null;
  project_name: string | null;
  style_preset: string | null;
  sort_order: number;
  slide_type?: string;
  room_section?: string | null;
  linked_product_ids?: any;
  linked_quote_id?: string | null;
}

interface Comment {
  id: string;
  slide_id: string | null;
  user_id: string;
  content: string;
  created_at: string;
  user_email?: string;
  user_name?: string;
}

const TradePresentationViewer = () => {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { id } = useParams<{ id: string }>();
  const { isAdmin, loading, user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingPptx, setExportingPptx] = useState(false);
  const [pptxProgress, setPptxProgress] = useState<{ ratio: number; label: string } | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const commentsEndRef = useRef<HTMLDivElement>(null);

  const { data: presentation } = useQuery({
    queryKey: ["presentation", id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("presentations")
        .select("*")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  const { data: slides = [] } = useQuery({
    queryKey: ["presentation-slides", id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("presentation_slides")
        .select("*")
        .eq("presentation_id", id)
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return data as Slide[];
    },
    enabled: !!id,
  });

  const { data: comments = [] } = useQuery({
    queryKey: ["presentation-comments", id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("presentation_comments")
        .select("*")
        .eq("presentation_id", id)
        .order("created_at", { ascending: true });
      if (error) throw error;
      // Fetch user names
      const userIds = [...new Set((data || []).map((c: any) => c.user_id))] as string[];
      const { data: profiles } = await supabase.from("profiles").select("id, first_name, last_name, email").in("id", userIds);
      const profileMap = new Map((profiles || []).map(p => [p.id, p]));
      return (data || []).map((c: any) => ({
        ...c,
        user_email: profileMap.get(c.user_id)?.email || "",
        user_name: profileMap.get(c.user_id) ? `${profileMap.get(c.user_id)!.first_name} ${profileMap.get(c.user_id)!.last_name}`.trim() : "Unknown",
      })) as Comment[];
    },
    enabled: !!id,
  });

  // Realtime comments via the shared socket
  useRealtimeTables(
    "presentation_comments",
    (event) => {
      if (event.eventType !== "INSERT") return;
      const row = event.new as { presentation_id?: string } | null;
      if (row?.presentation_id && row.presentation_id !== id) return;
      queryClient.invalidateQueries({ queryKey: ["presentation-comments", id] });
    },
    !!id && !!user?.id,
  );

  // Auto-scroll comments
  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [comments]);

  const handleSubmitComment = async () => {
    if (!newComment.trim() || !user) return;
    setSubmitting(true);
    const slide = slides[currentSlide];
    const currentActualSlide = currentSlide === 0 ? null : slides[currentSlide - 1];
    await (supabase as any).from("presentation_comments").insert({
      presentation_id: id,
      slide_id: currentActualSlide?.id || null,
      user_id: user.id,
      content: newComment.trim(),
    });
    setNewComment("");
    setSubmitting(false);
    queryClient.invalidateQueries({ queryKey: ["presentation-comments", id] });
  };

  const toggleFullscreen = () => {
    if (!fullscreen) {
      containerRef.current?.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
    setFullscreen(!fullscreen);
  };

  // Every exported figure is restated in the member's declared base currency.
  const exportCurrency = useExportCurrency();
  const convertProductPrice = useCallback(
    (p: any) =>
      p?.trade_price_cents
        ? {
            trade_price_cents: exportCurrency.convert(p.trade_price_cents, p.currency),
            currency: exportCurrency.currency,
          }
        : {},
    [exportCurrency],
  );

  // Shared: convert slide images (main + linked product images) to base64
  // data URLs so both PDF and PPTX exports embed them without CORS issues.
  const prepareSlidesWithDataUrls = useCallback(async () => {
    return Promise.all(
      slides.map(async (slide) => {
        let image_url = slide.image_url;
        try {
          const res = await fetch(slide.image_url);
          if (res.ok) {
            const blob = await res.blob();
            image_url = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
          }
        } catch (imgErr) {
          console.warn("Failed to convert slide image to base64:", imgErr);
        }

        let linked_product_ids = slide.linked_product_ids;
        if (linked_product_ids && Array.isArray(linked_product_ids)) {
          linked_product_ids = await Promise.all(
            linked_product_ids.map(async (p: any) => {
              if (!p.image_url) return { ...p, ...convertProductPrice(p) };
              try {
                const res = await fetch(p.image_url);
                if (!res.ok) return p;
                const blob = await res.blob();
                const dataUrl = await new Promise<string>((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onloadend = () => resolve(reader.result as string);
                  reader.onerror = reject;
                  reader.readAsDataURL(blob);
                });
                return { ...p, image_url: dataUrl, ...convertProductPrice(p) };
              } catch {
                return { ...p, ...convertProductPrice(p) };
              }
            }),
          );
        }

        return { ...slide, image_url, linked_product_ids };
      }),
    );
  }, [slides, convertProductPrice]);

  const handleExportPdf = useCallback(async () => {
    if (!presentation || slides.length === 0) return;
    setExportingPdf(true);
    toast.info(frenchCopy("Preparing PDF export…"));
    try {
      const slidesWithDataUrls = await prepareSlidesWithDataUrls();

      const [{ pdf }, { default: PresentationPDF }] = await Promise.all([
        loadPdfRenderer(),
        loadPresentationPDF(),
      ]);

      // Filter out slides with no valid image to prevent renderer crashes
      const validSlides = slidesWithDataUrls.filter(s => s.image_url && s.image_url.length > 0);

      const blob = await pdf(
        <PresentationPDF
          title={presentation.title || ""}
          clientName={presentation.client_name || undefined}
          projectName={presentation.project_name || undefined}
          createdAt={presentation.created_at || new Date().toISOString()}
          slides={validSlides.length > 0 ? validSlides : slidesWithDataUrls}
        />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(presentation.title || "Presentation").replace(/[^a-zA-Z0-9 ]/g, "").replace(/\s+/g, "-")}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(frenchCopy("PDF downloaded successfully"));
    } catch (err) {
      console.error("PDF export failed:", err);
      const message = err instanceof Error ? err.message : "Unknown error";
      toast.error(`PDF export failed: ${message}`);
    } finally {
      setExportingPdf(false);
    }
  }, [presentation, slides, prepareSlidesWithDataUrls]);

  const handleExportPptx = useCallback(async () => {
    if (!presentation || slides.length === 0) return;
    if (exportingPptx || exportingPdf) return;
    setExportingPptx(true);
    setPptxProgress({ ratio: 0.01, label: "Preparing images…" });
    toast.info(frenchCopy("Preparing PPTX export…"));
    try {
      const slidesWithDataUrls = await prepareSlidesWithDataUrls();
      setPptxProgress({ ratio: 0.15, label: "Building deck…" });
      const { exportPresentationPptx } = await import("@/lib/exportPresentationPptx");
      await exportPresentationPptx({
        title: presentation.title || "Presentation",
        clientName: presentation.client_name || undefined,
        projectName: presentation.project_name || undefined,
        createdAt: presentation.created_at || new Date().toISOString(),
        slides: slidesWithDataUrls,
        onProgress: (p) => setPptxProgress(p),
      });
      toast.success(frenchCopy("PPTX downloaded — fully editable in PowerPoint or Keynote"));
    } catch (err) {
      console.error("PPTX export failed:", err);
      const message = err instanceof Error ? err.message : "Unknown error";
      toast.error(`PPTX export failed: ${message}`);
    } finally {
      setExportingPptx(false);
      setPptxProgress(null);
    }
  }, [presentation, slides, prepareSlidesWithDataUrls, exportingPptx, exportingPdf]);

  if (loading) return null;
  if (!user) return <Navigate to="/trade/login" replace />;

  // Slide 0 = cover page, then gallery slides, then disclaimer slide at the end
  const totalSlides = slides.length + 2; // +1 cover, +1 disclaimer
  const isCoverSlide = currentSlide === 0;
  const isDisclaimerSlide = currentSlide === totalSlides - 1;
  const actualSlide = (isCoverSlide || isDisclaimerSlide) ? null : slides[currentSlide - 1];
  const slideComments = comments.filter(c => actualSlide && c.slide_id === actualSlide.id);
  const generalComments = comments.filter(c => !c.slide_id);

  return (
    <>
      <Helmet><title>{presentation?.title || frenchCopy("Presentation")} — Maison Affluency</title></Helmet>
      <div ref={containerRef} className={`${fullscreen ? "fixed inset-0 z-50 bg-background" : "max-w-6xl"} flex`}>
        {/* Main content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top bar */}
          <div className="flex items-center justify-between p-4 border-b border-border">
            <div className="flex items-center gap-3">
              {!fullscreen && (
                <button onClick={() => navigate(isAdmin ? `/trade/presentations/${id}` : "/trade")} className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}
              <div>
                <h1 className="font-display text-lg text-foreground">{presentation?.title}</h1>
                <p className="font-body text-[10px] text-muted-foreground">
                  {presentation?.client_name && `${presentation.client_name} · `}
                  {presentation?.project_name && `${presentation.project_name} · `}
                  <FrenchText text={"Slide "} />{currentSlide + 1} <FrenchText text={" of "} />{totalSlides}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const url = `${window.location.origin}/trade/presentations/${id}/view`;
                  navigator.clipboard.writeText(url);
                  setLinkCopied(true);
                  toast.success(frenchCopy("Link copied to clipboard"));
                  setTimeout(() => setLinkCopied(false), 2000);
                }}
                className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                title={frenchCopy("Copy link")}
              >
                {linkCopied ? <Check className="w-4 h-4 text-primary" /> : <Link2 className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setShowComments(!showComments)}
                className={`p-2 rounded-md transition-colors relative ${showComments ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
                title={frenchCopy("Comments")}
              >
                <MessageSquare className="w-4 h-4" />
                {comments.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-primary text-primary-foreground rounded-full text-[9px] flex items-center justify-center font-body">
                    {comments.length}
                  </span>
                )}
              </button>
              {slides.length > 0 && (
                <button
                  onClick={handleExportPdf}
                  disabled={exportingPdf || exportingPptx}
                  className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-50"
                  title={frenchCopy("Export as PDF")}
                >
                  {exportingPdf ? <DotCircleLoader size="sm" /> : <FileDown className="w-4 h-4" />}
                </button>
              )}
              {slides.length > 0 && (
                <div className="relative flex flex-col items-stretch">
                  <button
                    onClick={handleExportPptx}
                    disabled={exportingPdf || exportingPptx}
                    aria-busy={exportingPptx}
                    aria-label={
                      exportingPptx
                        ? frenchTemplate("Exporting PPTX: __MA_VALUE_0__%", [Math.round((pptxProgress?.ratio ?? 0) * 100)])
                        : frenchCopy("Export as editable PowerPoint")
                    }
                    className="px-2 py-1 rounded-md text-[10px] font-body uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-wait flex items-center gap-1.5"
                    title={
                      exportingPptx
                        ? pptxProgress?.label ?? frenchCopy("Exporting…")
                        : frenchCopy("Export as editable PowerPoint (.pptx)")
                    }
                  >
                    {exportingPptx ? (
                      <>
                        <DotCircleLoader size="sm" />
                        <span className="tabular-nums">
                          {Math.round((pptxProgress?.ratio ?? 0) * 100)}%
                        </span>
                      </>
                    ) : (
                      <span><FrenchText text={"PPTX"} /></span>
                    )}
                  </button>
                  {exportingPptx && (
                    <div
                      className="mt-1 h-[2px] w-full bg-foreground/10 overflow-hidden rounded-full"
                      role="progressbar"
                      aria-valuenow={Math.round((pptxProgress?.ratio ?? 0) * 100)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={frenchCopy("Generating PPTX")}
                    >
                      <div
                        className="h-full bg-foreground/70 transition-[width] duration-200 ease-out"
                        style={{ width: `${Math.round((pptxProgress?.ratio ?? 0) * 100)}%` }}
                      />
                    </div>
                  )}
                  {/* Live status announced to screen readers as export progresses. */}
                  <span
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    className="sr-only"
                  >
                    {exportingPptx && pptxProgress
                      ? frenchTemplate("PPTX export __MA_VALUE_0__%: __MA_VALUE_1__", [Math.round(pptxProgress.ratio * 100), pptxProgress.label])
                      : ""}
                  </span>
                </div>
              )}
              {actualSlide?.image_url && (
                <button
                  onClick={async () => {
                    try {
                      const res = await fetch(actualSlide.image_url);
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `${(actualSlide.title || "slide").replace(/[^a-zA-Z0-9 ]/g, "").replace(/\s+/g, "-")}.png`;
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch {
                      window.open(actualSlide.image_url, "_blank");
                    }
                  }}
                  className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  title={frenchCopy("Download image")}
                >
                  <Download className="w-4 h-4" />
                </button>
              )}
              <button onClick={toggleFullscreen} className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {slides.length === 0 && !isCoverSlide ? (
            <div className="text-center py-16">
              <p className="font-body text-sm text-muted-foreground"><FrenchText text={"This presentation has no slides yet."} /></p>
            </div>
          ) : (
            <div className="flex flex-col items-center flex-1">
              {/* Main slide area */}
              <div className={`relative w-full ${fullscreen ? "flex-1" : ""} flex items-center justify-center p-6`}>
                {isCoverSlide ? (
                  /* Cover Page */
                  <div className={`w-full ${fullscreen ? "max-h-[calc(100vh-180px)]" : "max-h-[60vh]"} aspect-[16/9] max-w-4xl bg-foreground rounded-lg flex flex-col items-center justify-center text-center px-12 relative overflow-hidden`}>
                    {/* Subtle border frame */}
                    <div className="absolute inset-4 border border-background/20 rounded-md pointer-events-none" />
                    <span className="font-body text-[10px] text-background/40 uppercase tracking-[0.35em] mb-6"><FrenchText text={"Prepared by"} /></span>
                    <h2 className="font-display text-4xl md:text-5xl text-background tracking-wide mb-2"><FrenchText text={"Maison Affluency"} /></h2>
                    <div className="w-16 h-px bg-background/30 my-6" />
                    {presentation?.title && (
                      <h3 className="font-display text-xl md:text-2xl text-background/90 mb-3">{presentation.title}</h3>
                    )}
                    {presentation?.client_name && (
                      <p className="font-body text-sm text-background/60 mb-1"><FrenchText text={"For "} />{presentation.client_name}</p>
                    )}
                    {presentation?.project_name && (
                      <p className="font-body text-sm text-background/60 mb-4">{presentation.project_name}</p>
                    )}
                    <p className="font-body text-xs text-background/40 mt-4">
                      {format(new Date(presentation?.created_at || new Date()), "MMMM yyyy")}
                    </p>
                    {/* Disclaimer on cover */}
                    <p className="font-body text-[8px] text-background/25 mt-6 max-w-md leading-relaxed">
                      <FrenchText text={"This presentation contains AI-generated visualizations for concept reference only. All imagery is indicative and subject to final design review."} /></p>
                  </div>
                ) : isDisclaimerSlide ? (
                  /* Disclaimer Page */
                  <div className={`w-full ${fullscreen ? "max-h-[calc(100vh-180px)]" : "max-h-[60vh]"} aspect-[16/9] max-w-4xl bg-foreground rounded-lg flex flex-col items-center justify-center text-center px-16 relative overflow-hidden`}>
                    <div className="absolute inset-4 border border-background/20 rounded-md pointer-events-none" />
                    <h2 className="font-display text-2xl text-background/85 tracking-wider mb-6"><FrenchText text={"Disclaimer"} /></h2>
                    <div className="w-12 h-px bg-background/25 mb-8" />
                    <p className="font-body text-[11px] text-background/50 max-w-xl leading-relaxed">
                      <FrenchText text={"The architectural visualizations contained in this document have been generated using artificial intelligence and are intended for concept and design exploration purposes only. These renderings are indicative representations and do not constitute final design specifications. All materials, finishes, dimensions, and spatial configurations shown are approximate and remain subject to the owner's final review and approval. The architectural base layouts shown herein are for reference only and shall be verified against the latest coordinated and approved architectural drawings."} /></p>
                    <p className="font-body text-[9px] text-background/25 mt-8">
                      <FrenchText text={"© Maison Affluency "} />{new Date().getFullYear()}
                    </p>
                  </div>
                ) : (
                  /* Typed slides */
                  actualSlide?.slide_type === "product_grid" && actualSlide.linked_product_ids ? (
                    <PresentationProductGrid
                      products={Array.isArray(actualSlide.linked_product_ids) ? actualSlide.linked_product_ids : []}
                      roomSection={actualSlide.room_section}
                    />
                  ) : actualSlide?.slide_type === "quote_summary" && actualSlide.linked_product_ids ? (
                    <PresentationQuoteSummary
                      optionLabel={actualSlide.title?.replace(" — Quote Summary", "") || "Proposal"}
                      quoteRef={actualSlide.linked_quote_id ? `QU-${actualSlide.linked_quote_id.slice(0, 6).toUpperCase()}` : "Pending"}
                      products={(Array.isArray(actualSlide.linked_product_ids) ? actualSlide.linked_product_ids : []).map((p: any) => ({
                        product_name: p.product_name,
                        brand_name: p.brand_name,
                        price_label: p.price_label || null,
                      }))}
                      quoteId={actualSlide.linked_quote_id || undefined}
                    />
                  ) : actualSlide?.slide_type === "furnishing_option" && actualSlide.linked_product_ids ? (
                    <PresentationProductTooltip
                      products={Array.isArray(actualSlide.linked_product_ids) ? actualSlide.linked_product_ids : []}
                    >
                      <img
                        src={actualSlide?.image_url}
                        alt={actualSlide?.title}
                        className={`max-w-full ${fullscreen ? "max-h-[calc(100vh-180px)]" : "max-h-[60vh]"} object-contain rounded-lg`}
                      />
                    </PresentationProductTooltip>
                  ) : (
                    /* Default image slide */
                    <img
                      src={actualSlide?.image_url}
                      alt={actualSlide?.title}
                      className={`max-w-full ${fullscreen ? "max-h-[calc(100vh-180px)]" : "max-h-[60vh]"} object-contain rounded-lg`}
                    />
                  )
                )}
                {/* Liability anchor — displayed on any quote-bearing slide,
                    mirroring the exported deck (PresentationPDF.tsx). */}
                {!isCoverSlide && !isDisclaimerSlide && slideIsQuoteBearing(actualSlide as any) && (
                  <p className="absolute bottom-2 left-0 right-0 text-center font-body italic text-[10px] text-muted-foreground/70 px-6 pointer-events-none">
                    {LIABILITY_ANCHOR}
                  </p>
                )}
                {/* Nav arrows */}
                <button
                  onClick={() => setCurrentSlide(Math.max(0, currentSlide - 1))}
                  disabled={currentSlide === 0}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-3 rounded-full bg-background/80 border border-border text-muted-foreground hover:text-foreground transition-colors disabled:opacity-20"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setCurrentSlide(Math.min(totalSlides - 1, currentSlide + 1))}
                  disabled={currentSlide >= totalSlides - 1}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-3 rounded-full bg-background/80 border border-border text-muted-foreground hover:text-foreground transition-colors disabled:opacity-20"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>

              {/* Slide info (gallery slides only) */}
              {actualSlide && (actualSlide.title || actualSlide.description) && (
                <div className="text-center px-6 pb-4 max-w-2xl">
                  {actualSlide.title && <h2 className="font-display text-xl text-foreground mb-1">{actualSlide.title}</h2>}
                  {actualSlide.description && <p className="font-body text-sm text-muted-foreground">{actualSlide.description}</p>}
                  <div className="flex items-center justify-center gap-4 mt-2 text-[10px] text-muted-foreground/60 font-body">
                    {actualSlide.project_name && <span><FrenchText text={"Project: "} />{actualSlide.project_name}</span>}
                    {actualSlide.style_preset && <span><FrenchText text={"Style: "} />{actualSlide.style_preset}</span>}
                  </div>
                </div>
              )}

              {/* Thumbnail strip */}
              <div className="flex items-center gap-2 p-4 overflow-x-auto max-w-full border-t border-border">
                {/* Cover thumbnail */}
                <button
                  onClick={() => setCurrentSlide(0)}
                  className={`shrink-0 rounded-md overflow-hidden border-2 transition-all w-16 h-12 flex items-center justify-center ${
                    currentSlide === 0 ? "border-primary ring-2 ring-primary/20 bg-foreground" : "border-border hover:border-foreground/30 bg-foreground/80"
                  }`}
                >
                  <span className="font-display text-[8px] text-background tracking-wider"><FrenchText text={"MA"} /></span>
                </button>
                {slides.map((s, i) => (
                  <button
                    key={s.id}
                    onClick={() => setCurrentSlide(i + 1)}
                    className={`shrink-0 rounded-md overflow-hidden border-2 transition-all ${
                      i + 1 === currentSlide ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-foreground/30"
                    }`}
                  >
                    <img src={s.image_url} alt={s.title} className="w-16 h-12 object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Comments Panel */}
        {showComments && (
          <div className="w-80 border-l border-border flex flex-col bg-background shrink-0">
            <div className="p-4 border-b border-border">
              <h3 className="font-display text-sm text-foreground"><FrenchText text={"Comments"} /></h3>
              <p className="font-body text-[10px] text-muted-foreground mt-0.5">
                {isCoverSlide ? frenchCopy("Cover page") : actualSlide ? frenchTemplate("On slide __MA_VALUE_0__: __MA_VALUE_1__", [currentSlide, actualSlide.title || frenchCopy("Untitled")]) : frenchCopy("Select a slide")}
              </p>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {slideComments.length === 0 && generalComments.length === 0 && (
                <p className="font-body text-xs text-muted-foreground text-center py-8"><FrenchText text={"No comments yet. Be the first to share your thoughts."} /></p>
              )}
              {slideComments.map((c) => (
                <div key={c.id} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-body text-xs font-medium text-foreground">{c.user_name || c.user_email}</span>
                    <span className="font-body text-[9px] text-muted-foreground">{format(new Date(c.created_at), "d MMM, HH:mm")}</span>
                  </div>
                  <p className="font-body text-sm text-foreground/80">{c.content}</p>
                </div>
              ))}
              {generalComments.length > 0 && slideComments.length > 0 && (
                <div className="border-t border-border pt-3 mt-3">
                  <p className="font-body text-[9px] text-muted-foreground uppercase tracking-wider mb-2"><FrenchText text={"General"} /></p>
                </div>
              )}
              {generalComments.map((c) => (
                <div key={c.id} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-body text-xs font-medium text-foreground">{c.user_name || c.user_email}</span>
                    <span className="font-body text-[9px] text-muted-foreground">{format(new Date(c.created_at), "d MMM, HH:mm")}</span>
                  </div>
                  <p className="font-body text-sm text-foreground/80">{c.content}</p>
                </div>
              ))}
              <div ref={commentsEndRef} />
            </div>
            <div className="p-3 border-t border-border">
              <div className="flex gap-2">
                <input
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSubmitComment()}
                  placeholder={frenchCopy("Add a comment…")}
                  className="flex-1 px-3 py-2 rounded-lg border border-border bg-transparent font-body text-sm text-foreground outline-hidden focus:border-foreground transition-colors"
                />
                <button
                  onClick={handleSubmitComment}
                  disabled={!newComment.trim() || submitting}
                  className="p-2 rounded-lg bg-foreground text-background hover:opacity-90 transition-opacity disabled:opacity-30"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default TradePresentationViewer;
