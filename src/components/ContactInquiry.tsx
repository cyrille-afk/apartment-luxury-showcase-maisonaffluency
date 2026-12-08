import { motion } from "framer-motion";
import { FrenchText } from "@/components/FrenchText";
import { useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "@/lib/router-compat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { trackCTA } from "@/lib/analytics";
import { inferCountryFromBrowser } from "@/lib/inferCountry";
import { PhoneInput } from "@/components/PhoneInput";
import { z } from "zod";
import Turnstile from "@/components/Turnstile";
import { X } from "lucide-react";

type PickerStudio = {
  id: string;
  name: string;
  tagline: string | null;
  location: string | null;
  country: string | null;
};

const buildStudioPrefill = (s: PickerStudio) => {
  const locationLine = [s.location, s.country].filter(Boolean).join(", ");
  const subject = `Introduction request — ${s.name}`;
  const messageLines = [
    `I would like to be introduced to ${s.name} via the Maison Affluency concierge.`,
    "",
    `Studio: ${s.name}`,
    locationLine ? `Based in: ${locationLine}` : null,
    s.tagline ? `Listing note: ${s.tagline}` : null,
    "",
    "Please share a little about my project below:",
    "",
  ].filter(Boolean) as string[];
  return { subject, message: messageLines.join("\n") };
};

const PROFESSION_OPTIONS = [
  "Interior Designer",
  "Architect",
  "Gallery",
  "FF&E Procurement Contractor",
  "Property Developer",
  "Other",
] as const;

const inquirySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Max 100 characters"),
  firm: z.string().trim().max(200, "Max 200 characters"),
  email: z.string().trim().email("Please enter a valid email").max(255, "Max 255 characters"),
  phone: z.string().trim().max(30, "Max 30 characters"),
  profession: z.string().trim().max(100, "Max 100 characters"),
  message: z.string().trim().min(1, "This field is required").max(2000, "Max 2000 characters"),
});

const ContactInquiry = () => {
  const ref = useRef(null);
  const isInView = useInView(ref, {
    once: true,
    margin: "-100px"
  });
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [turnstileToken, setTurnstileToken] = useState<string>("");
  // Defer Turnstile script load until the user actually engages with the form
  // (saves ~21KB of third-party JS on initial LCP for visitors who never submit).
  const [interacted, setInteracted] = useState(false);
  const inferredCountry = inferCountryFromBrowser();
  const EMPTY_FORM = {
    name: "",
    firm: "",
    email: "",
    phone: "",
    profession: "",
    message: "",
  };
  const [formData, setFormData] = useState(EMPTY_FORM);

  // Stable draft key per inquiry context — keyed by `studio` param when present
  // so different studio introductions don't share a draft, otherwise by the
  // subject/message combo so a "Bespoke inquiry" draft persists too.
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const urlSubject = params.get("subject");
  const urlMessage = params.get("message");
  const urlStudio = params.get("studio");
  // Product context — set by the public product page "Price upon Request" CTA
  // so the admin inquiry inbox can pre-fill a draft quote.
  const urlProductId = params.get("productId") || undefined;
  const urlProductSlug = params.get("productSlug") || undefined;
  const urlProductName = params.get("productName") || undefined;
  const urlDesignerName = params.get("designerName") || undefined;
  const draftKey = `contactInquiryDraft:${urlStudio || urlSubject || urlMessage || "default"}`;
  const composedPrefill = urlSubject && urlMessage
    ? `${urlSubject}\n\n${urlMessage}`
    : (urlMessage || urlSubject || "");

  // Restore a saved draft for this context, or fall back to URL-param prefill.
  // Runs whenever the URL search changes (back/forward navigation, refresh).
  useEffect(() => {
    let restored: typeof EMPTY_FORM | null = null;
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") restored = { ...EMPTY_FORM, ...parsed };
      }
    } catch {/* ignore corrupted draft */}

    setFormData((prev) => {
      if (restored) return restored;
      if (!composedPrefill) return prev;
      if (prev.message.trim()) return prev; // don't clobber active typing
      return { ...prev, message: composedPrefill };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  // Persist on every edit so a refresh or back-navigation preserves the draft.
  useEffect(() => {
    const hasContent = Object.values(formData).some((v) => v.trim().length > 0);
    try {
      if (hasContent) sessionStorage.setItem(draftKey, JSON.stringify(formData));
      else sessionStorage.removeItem(draftKey);
    } catch {/* storage may be unavailable (private mode) */}
  }, [formData, draftKey]);

  // Studio picker — only loaded when this inquiry already references a studio
  // (i.e. the visitor came from the studios directory). Lets them swap to a
  // different featured studio without losing per-studio drafts.
  const navigate = useNavigate();
  const [studios, setStudios] = useState<PickerStudio[]>([]);
  const showStudioPicker = !!urlStudio;
  useEffect(() => {
    if (!showStudioPicker) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("featured_studios_public")
        .select("id, name, tagline, location, country")
        .order("is_featured", { ascending: false })
        .order("name", { ascending: true });
      if (!cancelled && !error && data) setStudios(data as PickerStudio[]);
    })();
    return () => { cancelled = true; };
  }, [showStudioPicker]);

  const handleStudioChange = (newStudioId: string) => {
    if (newStudioId === urlStudio) return;
    const studio = studios.find((s) => s.id === newStudioId);
    const next = new URLSearchParams(location.search);
    next.set("studio", newStudioId);
    if (studio) {
      const { subject, message } = buildStudioPrefill(studio);
      next.set("subject", subject);
      next.set("message", message);
    }
    // Replace so the back button still returns to /studios rather than
    // accumulating one history entry per picker change. The location.search
    // change triggers the restore-or-prefill effect above, which loads the
    // saved draft for the new studio (or composes a fresh prefill).
    navigate(`${location.pathname}?${next.toString()}`, { replace: true });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { id, value } = e.target;
    setFormData(prev => ({ ...prev, [id]: value }));
    if (errors[id]) setErrors(prev => { const n = { ...prev }; delete n[id]; return n; });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = inquirySchema.safeParse(formData);
    if (!result.success) {
      const errs: Record<string, string> = {};
      result.error.issues.forEach((i) => { errs[i.path[0] as string] = i.message; });
      setErrors(errs);
      return;
    }
    if (urlProductId && !result.data.profession) {
      setErrors({ profession: "Please select your profession" });
      return;
    }

    if (!turnstileToken) {
      toast({
        title: "Verification required",
        description: "Please complete the bot check before submitting.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await supabase.functions.invoke("send-inquiry", {
        body: {
          ...result.data,
          turnstileToken,
          subject: urlSubject || undefined,
          productId: urlProductId,
          productSlug: urlProductSlug,
          productName: urlProductName,
          designerName: urlDesignerName,
          source: urlProductId || urlProductSlug ? "public_product" : "contact_form",
        },
      });

      if (error) throw error;

      // Track successful submission in Google Analytics
      if (typeof window !== 'undefined' && (window as any).gtag) {
        (window as any).gtag('event', 'generate_lead', {
          event_category: 'Contact',
          event_label: 'Contact Inquiry Form',
          value: 1,
        });
      }

      toast({
        title: "Inquiry Sent",
        description: "Thank you for your inquiry. We will be in touch shortly."
      });

      setFormData(EMPTY_FORM);
      try { sessionStorage.removeItem(draftKey); } catch {/* ignore */}
    } catch (error: any) {
      console.error("Error sending inquiry:", error);
      toast({
        title: "Error",
        description: "Failed to send inquiry. Please try again or email us directly.",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="contact" ref={ref} className="relative py-12 px-4 md:py-24 md:px-12 lg:px-20 bg-muted/30 scroll-header-offset">
      {urlProductId && (
        <button
          type="button"
          aria-label="Close and return to product"
          onClick={() => {
            const backParam = params.get("back");
            if (backParam && backParam.startsWith("/") && !backParam.startsWith("//")) {
              navigate(backParam);
              return;
            }
            if (window.history.length > 1) {
              navigate(-1);
            } else if (urlProductSlug && urlDesignerName) {
              navigate("/");
            } else {
              navigate("/");
            }
          }}
          className="absolute top-4 right-4 md:top-6 md:right-6 z-10 h-9 w-9 md:h-10 md:w-10 rounded-full bg-background border border-border shadow-sm flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      <div className="mx-auto max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
          className="text-center mb-12"
        >
          {urlProductId ? (
            <>
              <p className="mb-3 font-body text-sm uppercase tracking-[0.3em] text-primary">
                <FrenchText text={"Trade Account Inquiry"} />
              </p>
              <h2 className="mb-6 font-display text-4xl text-foreground md:text-5xl">
                <FrenchText text={"Open a Trade Account"} />
              </h2>
              <p className="font-body text-sm text-muted-foreground max-w-2xl mx-auto">
                <FrenchText text={"Thank you for your interest in establishing a Trade Account with us. We love working with new design partners."} />
              </p>
              <p className="mt-4 font-body text-sm text-muted-foreground max-w-2xl mx-auto">
                <FrenchText text={"To get started, please fill out the form below to help us get to know you and your studio."} />
              </p>
              <p className="mt-4 font-body text-sm text-muted-foreground max-w-2xl mx-auto">{""}<FrenchText text={"We reserve Trade Accounts for interior design and architect studios, Galleries and FF&amp;E procurement contractors."} />{""}</p>
            </>
          ) : (
            <>
              <p className="mb-3 font-body text-sm uppercase tracking-[0.3em] text-primary">
                <FrenchText text={"Professional Inquiries"} />
              </p>
              <h2 className="mb-6 font-display text-4xl text-foreground md:text-5xl">
                <FrenchText text={"Visit Us By Appointment"} />
              </h2>
              <p className="font-body text-lg text-muted-foreground max-w-2xl mx-auto">{""}<FrenchText text={"For architects, interior designers, and design connoisseurs interested in detailed and custom specifications, material sourcing, and/or collaborative opportunities."} />{""}</p>
              <div className="mt-10 grid gap-8 md:grid-cols-2 md:gap-12">
                <div className="text-center md:text-left">
                  <h3 className="mb-2 font-body text-xs uppercase tracking-[0.2em] text-primary">
                    <FrenchText text={"Singapore Atelier"} />
                  </h3>
                  <p className="font-body text-sm text-muted-foreground">{""}<FrenchText text={"1 Grange Garden, Singapore 249631"} />{""}</p>
                  <p className="mt-1 font-body text-sm text-muted-foreground">{""}<FrenchText text={"WhatsApp:"} />{""}{" "}
                    <a
                      href="https://wa.me/6591393850"
                      className="text-foreground hover:text-primary transition-colors"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackCTA.whatsapp("Contact Section — Singapore")}
                    >
                      +65 9139 3850
                    </a>
                  </p>
                </div>
                <div className="text-center md:text-left">
                  <h3 className="mb-2 font-body text-xs uppercase tracking-[0.2em] text-primary">
                    <FrenchText text={"Paris Atelier"} />
                  </h3>
                  <p className="font-body text-sm text-muted-foreground">
                    <FrenchText text={"Paris, France (By Appointment Only)"} />
                  </p>
                  <p className="mt-1 font-body text-sm text-muted-foreground">{""}<FrenchText text={"WhatsApp:"} />{""}{" "}
                    <a
                      href="https://wa.me/33616237460"
                      className="text-foreground hover:text-primary transition-colors"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackCTA.whatsapp("Contact Section — Paris")}
                    >
                      +33 6 1623 7460
                    </a>
                  </p>
                </div>
              </div>
            </>
          )}
        </motion.div>

        <motion.form
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="space-y-6"
          onSubmit={handleSubmit}
          onFocus={() => setInteracted(true)}
          onPointerDown={() => setInteracted(true)}
        >
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label htmlFor="name" className="mb-2 block font-body text-sm uppercase tracking-wider text-foreground">
                <FrenchText text={"Name"} />
              </label>
              <Input
                id="name"
                placeholder="Your full name"
                className={`border-border bg-background font-body rounded-lg ${errors.name ? "border-destructive" : ""}`}
                value={formData.name}
                onChange={handleInputChange}
              />
              {errors.name && <p className="font-body text-[10px] text-destructive mt-1">{errors.name}</p>}
            </div>
            <div>
              <label htmlFor="firm" className="mb-2 block font-body text-sm uppercase tracking-wider text-foreground">
                <FrenchText text={"Firm / Studio"} />
              </label>
              <Input
                id="firm"
                placeholder="Company name"
                className={`border-border bg-background font-body rounded-lg ${errors.firm ? "border-destructive" : ""}`}
                value={formData.firm}
                onChange={handleInputChange}
              />
              {errors.firm && <p className="font-body text-[10px] text-destructive mt-1">{errors.firm}</p>}
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label htmlFor="email" className="mb-2 block font-body text-sm uppercase tracking-wider text-foreground">
                <FrenchText text={"Email"} />
              </label>
              <Input
                id="email"
                type="email"
                placeholder="your@email.com"
                className={`border-border bg-background font-body rounded-lg ${errors.email ? "border-destructive" : ""}`}
                value={formData.email}
                onChange={handleInputChange}
              />
              {errors.email && <p className="font-body text-[10px] text-destructive mt-1">{errors.email}</p>}
            </div>
            <div>
              <label htmlFor="phone" className="mb-2 block font-body text-sm uppercase tracking-wider text-foreground">
                <FrenchText text={"Phone"} />
              </label>
              <PhoneInput
                id="phone"
                value={formData.phone}
                onChange={(value) => {
                  setFormData(prev => ({ ...prev, phone: value }));
                  if (errors.phone) setErrors(prev => { const n = { ...prev }; delete n.phone; return n; });
                }}
                inferredCountry={inferredCountry}
                placeholder="Phone number"
                hasError={!!errors.phone}
              />
              {errors.phone && <p className="font-body text-[10px] text-destructive mt-1">{errors.phone}</p>}
            </div>
          </div>

          {showStudioPicker && (
            <div>
              <label htmlFor="studio-picker" className="mb-2 block font-body text-sm uppercase tracking-wider text-foreground">
                <FrenchText text={"Studio"} />
              </label>
              <Select value={urlStudio ?? undefined} onValueChange={handleStudioChange}>
                <SelectTrigger
                  id="studio-picker"
                  className="border-border bg-background font-body rounded-lg"
                >
                  <SelectValue placeholder={studios.length ? "Choose a featured studio" : "Loading studios…"} />
                </SelectTrigger>
                <SelectContent>
                  {studios.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                      {s.location ? ` — ${s.location}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="font-body text-[11px] text-muted-foreground mt-1.5">
                <FrenchText text={"Switching studios swaps in a fresh introduction template. Drafts for each studio are saved separately."} />
              </p>
            </div>
          )}

          {urlProductId && (
            <div>
              <label htmlFor="profession" className="mb-2 block font-body text-sm uppercase tracking-wider text-foreground">{""}<FrenchText text={"Profession"} />{""}<span className="text-destructive">*</span>
              </label>
              <select
                id="profession"
                value={formData.profession}
                onChange={handleInputChange}
                className={`w-full h-11 px-3 rounded-lg border bg-background font-body text-sm text-foreground outline-hidden focus:border-foreground transition-colors ${errors.profession ? "border-destructive" : "border-border"} ${!formData.profession ? "text-muted-foreground/70" : ""}`}
              >
                <option value="" disabled>{""}<FrenchText text={"Select your profession"} />{""}</option>
                {PROFESSION_OPTIONS.map((p) => (
                  <option key={p} value={p} className="text-foreground bg-background">{p}</option>
                ))}
              </select>
              {errors.profession && <p className="font-body text-[10px] text-destructive mt-1">{errors.profession}</p>}
            </div>
          )}

          <div>
            <label htmlFor="message" className="mb-2 block font-body text-sm uppercase tracking-wider text-foreground">
              {urlProductId ? "Project Name" : "Message"}
            </label>
            {urlProductId ? (
              <Input
                id="message"
                placeholder="e.g. Villa Serena — Bali residence"
                className={`border-border bg-background font-body rounded-lg ${errors.message ? "border-destructive" : ""}`}
                value={formData.message}
                onChange={handleInputChange}
              />
            ) : (
              <Textarea
                id="message"
                placeholder="Please share details about your inquiry..."
                className={`min-h-[150px] border-border bg-background font-body rounded-lg ${errors.message ? "border-destructive" : ""}`}
                value={formData.message}
                onChange={handleInputChange}
              />
            )}
            {errors.message && <p className="font-body text-[10px] text-destructive mt-1">{errors.message}</p>}
          </div>

          <div className="flex flex-col items-center pt-4 gap-4">
            {interacted && <Turnstile onVerify={setTurnstileToken} onExpire={() => setTurnstileToken("")} />}
            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting || !turnstileToken}
              className="bg-white px-12 py-6 font-body text-sm uppercase tracking-widest text-foreground transition-all hover:bg-white/90 disabled:opacity-50 border border-[hsl(var(--gold))] shadow-[0_0_0_1px_hsl(var(--gold)/0.3)] hover:shadow-[0_0_0_2px_hsl(var(--gold)/0.5)] rounded-full"
            >
              {isSubmitting ? "Sending..." : "Submit Inquiry"}
            </Button>
          </div>
        </motion.form>

        <motion.div
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : {}}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="mt-16 border-t border-border pt-12"
        >
          <p className="mb-8 text-center font-body text-sm uppercase tracking-wider text-muted-foreground">
            <FrenchText text={"For immediate inquiries"} />
          </p>
          <div className="grid gap-8 md:grid-cols-2">
            <div className="text-center">
              <p className="mb-2 font-body text-xs uppercase tracking-wider text-muted-foreground">
                <FrenchText text={"General & Private Clients"} />
              </p>
              <a
                href="mailto:concierge@maisonaffluency.com"
                className="inline-block font-body text-lg text-primary hover:text-primary/80"
                onClick={() => trackCTA.email("Contact Section — Concierge")}
              >
                <FrenchText text={"concierge@maisonaffluency.com"} />
              </a>
            </div>
            <div className="text-center">
              <p className="mb-2 font-body text-xs uppercase tracking-wider text-muted-foreground">
                <FrenchText text={"Trade Program Members"} />
              </p>
              <a
                href="mailto:trade@maisonaffluency.com"
                className="inline-block font-body text-lg text-primary hover:text-primary/80"
                onClick={() => trackCTA.email("Contact Section — Trade")}
              >
                <FrenchText text={"trade@maisonaffluency.com"} />
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default ContactInquiry;
