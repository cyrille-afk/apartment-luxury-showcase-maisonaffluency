import { useEffect, useMemo, useRef, useState } from "react";
import { FrenchText } from "@/components/FrenchText";
import { useFrenchCopy } from "@/components/FrenchText";
import { createPortal } from "react-dom";
import { Link } from "@/lib/router-compat";
import { X, Loader2, Check, UploadCloud, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import Turnstile from "@/components/Turnstile";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { lockBodyScroll, unlockBodyScroll } from "@/lib/bodyScrollLock";
import { cn } from "@/lib/utils";
import PhoneDialField from "@/components/product/PhoneDialField";
import { buildBespokePlaceholder } from "@/lib/phonePlaceholder";
import { detectCountryCode } from "@/hooks/useShippingCountry";
import { pushBespokeSync } from "@/lib/bespokeSync";
import { cachePendingBespokeUpload } from "@/lib/pendingBespokeCache";

/**
 * BespokeConfigurationDialog — the wide, centred overlay opened by the
 * "Request a Bespoke Quote / Customisation" action on the product canvas.
 *
 * Strictly in-canvas: it never routes the visitor to the Trade Account
 * registration page. Submitted specifications are persisted through the
 * concierge inquiry pipeline and seeded into the Felix chat draft.
 */

export interface BespokeConfigurationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  productId?: string;
  productTitle?: string | null;
  designerName?: string | null;
  finishLabel?: string | null;
  imageUrl?: string | null;
  /** Verified trade member — routes the submission into the Felix workspace. */
  isTradeAuthorized?: boolean;
  /** Contact detail already captured by the 3-step intent panel. */
  prefillEmail?: string | null;
  prefillPhone?: string | null;
  /** Project notes already written in the 3-step intent panel. */
  prefillNotes?: string | null;
  /** Reference material already attached in the 3-step intent panel. */
  prefillAttachment?: File | null;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export default function BespokeConfigurationDialog({
  isOpen,
  onClose,
  productId,
  productTitle = null,
  designerName = null,
  finishLabel = null,
  imageUrl = null,
  isTradeAuthorized = false,
  prefillEmail = null,
  prefillPhone = null,
  prefillNotes = null,
  prefillAttachment = null,
}: BespokeConfigurationDialogProps) {
  const t = useFrenchCopy();
  const { toast, dismiss } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [specs, setSpecs] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [token, setToken] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Localized placeholder: active finish name woven into the sentence,
  // freight note matched to the session's geolocated region.
  const specsPlaceholder = useMemo(
    () => buildBespokePlaceholder(finishLabel, detectCountryCode()),
    [finishLabel]
  );

  useEffect(() => {
    if (!isOpen) return;
    // Clear any confirmation retained by the legacy header-notice flow.
    dismiss();
    // Fresh sheet on every open — the confirmation state belongs to the
    // banner (guests) or the Felix log (trade), not to a stale dialog.
    setSent(false);
    // Contact detail already given in the 3-step intent panel is carried over —
    // nobody types their email or phone twice in the same flow.
    if (prefillEmail) setEmail((prev) => prev || prefillEmail);
    if (prefillPhone) setPhone((prev) => prev || prefillPhone);
    if (prefillNotes) setSpecs((prev) => prev || prefillNotes);
    if (prefillAttachment) setAttachment((prev) => prev || prefillAttachment);
    lockBodyScroll();
    return () => unlockBodyScroll();
  }, [isOpen, prefillEmail, prefillPhone, prefillNotes, prefillAttachment]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const targetPiece = [productTitle || "Selected piece", designerName ? `by ${designerName}` : ""]
    .filter(Boolean)
    .join(" ");

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: t("File too large"),
        description: t("Attachments must be 10 MB or smaller."),
        variant: "destructive",
      });
      return;
    }
    setAttachment(file);
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const onDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const submit = async () => {
    if (sending) return;
    if (specs.trim().length < 10) {
      toast({
        title: t("Add a few details"),
        description: t("Describe the finishes, materials or scale you need."),
        variant: "destructive",
      });
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      toast({ title: t("Add a valid email"), description: t("Our concierge replies there."), variant: "destructive" });
      return;
    }
    setSending(true);

    let attachmentPath: string | undefined;
    if (attachment) {
      try {
        const ext = attachment.name.split(".").pop() || "bin";
        const safeName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
        const path = `${productId ?? "general"}/${safeName}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("bespoke-attachments")
          .upload(path, attachment, { cacheControl: "3600", upsert: false });
        if (uploadErr) throw uploadErr;
        attachmentPath = path;
      } catch (err) {
        console.error("Attachment upload failed:", err);
        toast({
          title: t("Attachment upload failed"),
          description: t("Please retry or submit without the file."),
          variant: "destructive",
        });
        setSending(false);
        return;
      }
    }

    const message = [
      `Target piece: ${targetPiece}`,
      finishLabel ? `Current configuration: ${finishLabel}` : "",
      "",
      "Bespoke specifications:",
      specs.trim(),
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const { error } = await supabase.functions.invoke("send-inquiry", {
        body: {
          name: email.split("@")[0] || "Website visitor",
          email: email.trim(),
          phone: phone.trim(),
          message,
          subject: `Bespoke Configuration — ${productTitle ?? "Product"}`,
          productName: productTitle ?? undefined,
          designerName: designerName ?? undefined,
          selectedFinish: finishLabel ?? undefined,
          productId: productId ?? undefined,
          source: "bespoke_configuration",
          attachmentPath,
          turnstileToken: token || undefined,
        },
      });
      if (error) throw error;
      if (isTradeAuthorized) {
        // Path B — map the annotations, swatch reference and product id into
        // the persistent workspace deck; Felix confirms it in the project log.
        pushBespokeSync({
          productId,
          productTitle: productTitle ?? "Selected piece",
          designerName,
          finishLabel,
          specs: specs.trim(),
          attachmentName: attachment?.name ?? null,
          attachmentPath: attachmentPath ?? null,
          submittedAt: new Date().toISOString(),
        });
        onClose();
      } else {
        // Path A — concierge inbox only. Felix must never mount or speak
        // for an unverified session. The payload is parked in the pending
        // upload cache in case this guest converts through the Trade Program
        // onboarding loop; it is merged only after the platform tour ends.
        cachePendingBespokeUpload({
          productId,
          productTitle: productTitle ?? "Selected piece",
          designerName,
          finishLabel,
          specs: specs.trim(),
          attachmentName: attachment?.name ?? null,
          attachmentPath: attachmentPath ?? null,
          submittedAt: new Date().toISOString(),
        });
         // Keep the request surface open and transition to its own confirmation;
         // guests should never rely on a detached global-header banner.
      }
      dismiss();
      setSent(true);
    } catch (err) {
      console.error("Bespoke specification submission failed:", err);
      toast({
        title: t("Could not send your specifications"),
        description: t("Please try again in a moment."),
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  return createPortal(
    <div
      className={cn("fixed inset-0 z-[10000]", isOpen ? "pointer-events-auto" : "pointer-events-none")}
      aria-hidden={!isOpen}
    >
      <div
        onClick={onClose}
        className={cn(
          "absolute inset-0 bg-foreground/45 transition-opacity duration-300",
          isOpen ? "opacity-100" : "opacity-0"
        )}
      />
      <div className="absolute inset-0 flex items-center justify-center p-4 overflow-y-auto">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("Bespoke configuration details")}
          className={cn(
            "relative w-full max-w-3xl border border-border/60 bg-background text-foreground",
            "shadow-[0_40px_90px_-40px_rgba(0,0,0,0.45)] transition-all duration-300 ease-out",
            isOpen ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
          )}
        >
          <header className="flex items-center justify-between border-b border-border/60 px-6 py-5 md:px-8">
            <h2 className="font-body text-[10px] font-medium uppercase tracking-[0.22em] text-foreground">
              {t("Bespoke Configuration Details")}
            </h2>
            <button
              type="button"
              aria-label={t("Close")}
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </header>

          {sent ? (
            <div className="relative flex min-h-[32rem] animate-in flex-col items-center justify-center fade-in px-7 pb-24 pt-14 text-center duration-300 md:px-12">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-primary/45 text-primary">
                <Check className="h-5 w-5" strokeWidth={1.4} />
              </span>
              <p className="mt-7 font-body text-[11px] font-medium uppercase tracking-[0.22em] text-foreground">
                <FrenchText text={"Specifications Recorded"} />
              </p>
              <p className="mx-auto mt-6 max-w-md font-body text-sm leading-7 text-muted-foreground">
                <FrenchText text={"Our Concierge desk has successfully registered your configuration and material parameters for the Aragon Coffee Table, 1928. A formal project proposal and logistics brief are being compiled by our Paris atelier and will be transmitted directly to your priority studio inbox."} />
              </p>
              <Button
                type="button"
                onClick={onClose}
                className="mt-10 h-12 w-full max-w-sm rounded-none font-body text-[10px] uppercase tracking-[0.18em]"
              >
                {t("[ Close Workspace Drawer ]")}
              </Button>
              <Link
                to="/trade-program"
                onClick={onClose}
                className="absolute inset-x-6 bottom-8 font-body text-[10px] lowercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-foreground"
              >
                {t("[ apply for the trade program to track project timelines in real-time ]")}
              </Link>
            </div>
          ) : (
            <div className="px-6 py-6 md:px-8 md:py-7">
              {/* Locked, read-only context badge */}
              <div className="flex items-center gap-4 border border-border/60 bg-muted/30 px-4 py-3">
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt={productTitle || "Selected piece"}
                    className="h-12 w-12 flex-none border border-border/40 bg-cream object-cover"
                    loading="lazy"
                  />
                )}
                <div className="min-w-0">
                  <p className="font-body text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                    <FrenchText text={"Target Piece"} />
                  </p>
                  <p className="mt-1 truncate font-body text-sm text-foreground">{targetPiece}</p>
                  {finishLabel && (
                    <p className="mt-0.5 truncate font-body text-[11px] text-muted-foreground">{finishLabel}</p>
                  )}
                </div>
              </div>

              <label className="mt-6 block">
                <span className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  <FrenchText text={"Your specifications"} />
                </span>
                <textarea
                  rows={6}
                  value={specs}
                  onChange={(e) => setSpecs(e.target.value)}
                  placeholder={specsPlaceholder}
                  className="mt-2 w-full resize-none border border-border/60 bg-background px-4 py-3 font-body text-sm leading-relaxed text-foreground placeholder:font-body placeholder:text-muted-foreground/60 focus:outline-hidden focus:ring-1 focus:ring-foreground/40"
                />
              </label>

              {/* Reference material / fabric swatch upload */}
              <div className="mt-5">
                <span className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  {t("Attach Reference Material / Fabric Swatch (Optional)")}
                </span>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDrop={onDrop}
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  className={cn(
                    "mt-2 flex cursor-pointer flex-col items-center justify-center border border-dashed px-6 py-5 transition-colors",
                    "border-border/60 bg-muted/30 hover:bg-muted/50",
                    isDragging && "border-foreground/40 bg-muted/50"
                  )}
                >
                  <UploadCloud className="h-4 w-4 text-muted-foreground" strokeWidth={1.25} />
                  <p className="mt-2 max-w-md text-center font-body text-xs leading-relaxed text-muted-foreground">
                    <FrenchText text="drag and drop fabric swatches, grain reference photos, or COM datasheets here, or browse local files (max 10MB)" />
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf,.doc,.docx"
                    className="sr-only"
                    onChange={(e) => handleFiles(e.target.files)}
                  />
                </div>

                {attachment && (
                  <div className="mt-3 inline-flex w-full items-center gap-3 border border-border/60 bg-muted/20 px-3 py-2 md:w-auto">
                    <span className="flex h-8 w-8 flex-none items-center justify-center border border-border/50 bg-background">
                      <FileText className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-body text-xs text-foreground" title={attachment.name}>
                        {attachment.name}
                      </p>
                      <p className="font-body text-[10px] text-muted-foreground">{formatBytes(attachment.size)}</p>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove attachment"
                      onClick={() => {
                        setAttachment(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="flex h-7 w-7 flex-none items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    <FrenchText text={"Email"} />
                  </span>
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@studio.com"
                    className="mt-2 h-11 w-full border border-border/60 bg-background px-3 font-body text-sm focus:outline-hidden focus:ring-1 focus:ring-foreground/40"
                  />
                </label>
                <label className="block">
                  <span className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    {t("Phone")} <span className="normal-case tracking-normal">{t("(optional)")}</span>
                  </span>
                  <PhoneDialField value={phone} onChange={setPhone} />
                </label>
              </div>

              <div className="mt-4">
                <Turnstile onVerify={setToken} onExpire={() => setToken("")} />
              </div>

              <div className="mt-6 flex items-center justify-end gap-5 border-t border-border/50 pt-5">
                <button
                  type="button"
                  onClick={onClose}
                  className="font-body text-[11px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-foreground"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="button"
                  onClick={submit}
                  disabled={sending}
                  className="inline-flex h-12 items-center justify-center gap-2 border border-foreground/70 bg-background px-7 font-body text-[11px] uppercase tracking-[0.18em] text-foreground transition-colors hover:bg-muted/60 disabled:opacity-60"
                >
                  {sending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  [ Submit Bespoke Specifications ]
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
