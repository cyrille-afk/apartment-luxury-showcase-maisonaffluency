import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState } from "react";
import { ArrowLeft, Check, Download, Loader2, Lock, Share2 } from "lucide-react";
import { Link } from "@/lib/router-compat";
import { Button } from "@/components/ui/button";
import { copyTextToClipboard } from "@/lib/clipboard";
import { buildSpecSheetUrl } from "@/lib/specSheetUrl";

import InlineSpecSheetDocument from "./InlineSpecSheetDocument";

interface Props {
  brand: string;
  product: string;
  sheetLabel: string;
  sheetIndex: number | null;
  pdfUrl: string | null;
  /** Remote (non-blob) URL for viewers that can't read blob: URLs (mobile gview). */
  remoteUrl?: string | null;
  /** True when the confidential trade cover sheet is page 1 of this document. */
  coverIncluded?: boolean;
  clientView?: boolean;
  loading: boolean;
  signedIn: boolean;
  isMobile: boolean;
  onSignIn: () => void;
  onDownload: () => Promise<void>;
}

export default function SpecSheetWorkspace({ brand, product, sheetLabel, sheetIndex, pdfUrl, remoteUrl, coverIncluded, clientView, loading, signedIn, isMobile, onSignIn, onDownload }: Props) {
  const frenchCopy = useFrenchCopy();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState("");
  const ready = signedIn && !loading && !!pdfUrl;
  const title = product || "Technical specification";
  const download = async () => {
    setBusy(true); setNotice("");
    try { await onDownload(); } catch { setNotice("The download could not start. Please try again."); }
    finally { setBusy(false); }
  };
  const share = async () => {
    if (!pdfUrl) return;
    const url = new URL(buildSpecSheetUrl(pdfUrl, brand, product, sheetLabel || undefined, sheetIndex ?? undefined));
    url.hostname = "www.maisonaffluency.com"; url.protocol = "https:"; url.port = "";
    // Client links request the clean retail sheet; the server never adds the trade cover in client mode.
    url.searchParams.set("view", "client");
    const success = await copyTextToClipboard(url.toString());
    setCopied(success);
    setNotice(success ? "Client link copied — it opens the clean spec sheet without your trade cover page. Recipients sign in to view." : "The link could not be copied. Please try again.");
  };
  return <div className="spec-sheet-workspace flex min-h-[100dvh] flex-col bg-background text-foreground">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border/20 bg-background px-5 py-4 md:px-10">
      <Link to="/trade/the-collection" className="group flex min-w-0 items-center" aria-label={frenchCopy("Maison Affluency — The Collection")}>
        <span className="font-brand text-xl lg:text-3xl font-normal tracking-[0.18em] text-foreground transition-opacity duration-300 group-hover:opacity-70">
          <FrenchText text={"MAISON AFFLUENCY"} /></span>
      </Link>
      <div className="flex flex-wrap items-center gap-1.5" aria-label={frenchCopy("Document actions")}>
        <Button variant="outline" size="sm" title={frenchCopy("Download Document")} disabled={!ready || busy} onClick={download} className="gap-2 text-xs">{busy ? <Loader2 className="animate-spin" /> : <Download />}<span className="hidden sm:inline"><FrenchText text={"Download Document"} /></span></Button>
        <Button variant="outline" size="sm" title={frenchCopy("Share Spec Sheet Link")} disabled={!ready} onClick={share} className="gap-2 text-xs">{copied ? <Check /> : <Share2 />}<span className="hidden sm:inline">{copied ? frenchCopy("Link copied") : frenchCopy("Share Spec Sheet Link")}</span></Button>
      </div>
    </header>
    <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col px-5 py-6 md:px-12 md:py-8">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div className="min-w-0"><p className="mb-2 font-body text-[10px] uppercase tracking-[0.18em] text-foreground">{brand} <FrenchText text={" / Technical documentation"} /></p><h1 className="break-words font-display text-2xl md:text-3xl">{title}</h1>{sheetLabel && <p className="mt-2 font-body text-xs text-muted-foreground">{sheetLabel}</p>}</div>
        <Button asChild variant="ghost" size="sm" className="shrink-0 text-muted-foreground"><Link to="/trade/the-collection"><ArrowLeft /><span className="hidden md:inline"><FrenchText text={"Collection"} /></span></Link></Button>
      </div>
      {notice && <p role="status" className="mb-4 font-body text-xs text-foreground">{notice}</p>}
      {ready && pdfUrl ? <InlineSpecSheetDocument url={pdfUrl} title={title} /> :
        <div className="flex min-h-[400px] flex-1 flex-col items-center justify-center gap-5 text-center">
          {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : !signedIn ? <Lock className="h-6 w-6" strokeWidth={1} /> : null}
          <p className="font-body text-sm text-muted-foreground">{loading ? frenchCopy("Preparing your document…") : !signedIn ? frenchCopy("Sign in to view and download this specification sheet.") : frenchCopy("No specification sheet was found for this piece.")}</p>
          {!loading && !signedIn && <Button onClick={onSignIn} className="gap-2"><Lock /><FrenchText text={"Sign in to view"} /></Button>}
        </div>}
      {ready && <div className="mt-4 font-body text-[10px] text-muted-foreground">{coverIncluded ? frenchCopy("PAGE 1 · CONFIDENTIAL TRADE COVER SHEET — NOT INCLUDED IN CLIENT LINKS") : clientView ? frenchCopy("CLIENT SPECIFICATION SHEET · PDF") : frenchCopy("SPECIFICATION SHEET · PDF")}</div>}
    </main>
    <footer className="border-t border-border/20 px-5 py-4 text-center font-body text-[9px] uppercase tracking-[0.16em] text-muted-foreground"><FrenchText text={"Maison Affluency · Technical Documents"} /></footer>
  </div>;
}