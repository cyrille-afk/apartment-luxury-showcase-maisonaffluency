import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, useEffect, useRef } from "react";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { User, Lock, Building, Phone, Mail, Save, Camera, Award, TrendingUp, Compass, Sparkles, Smartphone, RotateCcw } from "lucide-react";
import { saveName, sanitizeName, DEFAULT_NAME } from "@/components/trade/conciergeGreeting";
import { z } from "zod";
import { useNavigate } from "@/lib/router-compat";
import { useTradeDiscount } from "@/hooks/useTradeDiscount";
import StudioMemoryCard from "@/components/trade/StudioMemoryCard";
import { MobileHandoffDialog } from "@/components/trade/MobileHandoffDialog";
import GoogleIdentityStatusCard from "@/components/trade/GoogleIdentityStatusCard";
import { Button } from "@/components/ui/button";
import { resetSidebarOrder } from "@/lib/sidebarOrder";
import { clearRemoteSidebarOrder } from "@/lib/sidebarOrderSync";
import { replayFelixTour } from "@/components/trade/felixTourUtils";
import { Switch } from "@/components/ui/switch";
import { useSidebarFolderVisibility } from "@/hooks/useSidebarFolderVisibility";

const COUNTRIES = [
  "Singapore", "Australia", "Canada", "China", "France", "Germany", "Hong Kong",
  "India", "Indonesia", "Italy", "Japan", "Malaysia", "Netherlands", "New Zealand",
  "Philippines", "South Korea", "Spain", "Switzerland", "Taiwan", "Thailand",
  "United Arab Emirates", "United Kingdom", "United States", "Vietnam", "Other",
];

const profileSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(100, "Max 100 characters"),
  last_name: z.string().trim().min(1, "Last name is required").max(100, "Max 100 characters"),
  company: z.string().trim().max(200, "Max 200 characters"),
  business_reg_number: z.string().trim().max(120, "Max 120 characters"),
  tax_vat_id: z.string().trim().max(120, "Max 120 characters"),
  phone: z.string().trim().max(30, "Max 30 characters"),
  country: z.string().trim().max(100, "Max 100 characters").optional().or(z.literal("")),
});

const passwordSchema = z.object({
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((d) => d.newPassword === d.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

const TradeSettings = () => {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user, profile, refreshRoles } = useAuth();
  const { showEmptyFolders, setShowEmptyFolders } = useSidebarFolderVisibility(user?.id);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { tier, tierLabel, discountLabel, config: tierConfig } = useTradeDiscount();
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [spendCents, setSpendCents] = useState<number>(0);
  const [mobileSetupOpen, setMobileSetupOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    company: "",
    business_reg_number: "",
    tax_vat_id: "",
    phone: "",
    country: "",
  });

  const [passwords, setPasswords] = useState({
    newPassword: "",
    confirmPassword: "",
  });

  const [copilotName, setCopilotName] = useState("");
  const [savingCopilot, setSavingCopilot] = useState(false);
  const [copilotError, setCopilotError] = useState("");

  useEffect(() => {
    if (profile?.concierge_name) setCopilotName(profile.concierge_name);
  }, [profile?.concierge_name]);

  const handleSaveCopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingCopilot(true);
    const chosen = sanitizeName(copilotName) || DEFAULT_NAME;
    saveName(chosen);
    window.dispatchEvent(new CustomEvent("concierge:name-changed", { detail: chosen }));
    const { error } = await supabase
      .from("profiles")
      .update({ concierge_name: chosen === DEFAULT_NAME ? null : chosen } as any)
      .eq("id", user.id);
    if (error) {
      toast({ title: frenchCopy("Error"), description: error.message, variant: "destructive" });
    } else {
      setCopilotName(chosen);
      toast({ title: frenchCopy("Copilot updated"), description: `Your copilot will now introduce itself as ${chosen}.` });
    }
    setSavingCopilot(false);
  };

  useEffect(() => {
    if (profile) {
      setForm((f) => ({
        ...f,
        first_name: profile.first_name || "",
        last_name: profile.last_name || "",
        company: profile.company || "",
      }));
    }
  }, [profile]);

  // `phone` is column-restricted on profiles for table SELECT (PII not exposed
  // via the Data API). Load own phone via the `get_my_phone` SECURITY DEFINER
  // RPC, and the remaining fields from the table.
  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("avatar_url, country, trade_tier_12mo_spend_cents, business_reg_number, tax_vat_id")
      .eq("id", user.id)
      .single()
      .then(({ data }) => {
        if ((data as any)?.country) setForm((f) => ({ ...f, country: (data as any).country }));
        setForm((f) => ({
          ...f,
          business_reg_number: (data as any)?.business_reg_number || "",
          tax_vat_id: (data as any)?.tax_vat_id || "",
        }));
        if ((data as any)?.avatar_url) setAvatarUrl((data as any).avatar_url);
        if ((data as any)?.trade_tier_12mo_spend_cents != null) {
          setSpendCents((data as any).trade_tier_12mo_spend_cents);
        }
      });
    supabase.rpc("get_my_phone" as any).then(({ data }: any) => {
      if (typeof data === "string" && data) setForm((f) => ({ ...f, phone: data }));
    });
  }, [user]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: frenchCopy("Invalid file"), description: frenchCopy("Please select an image file"), variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: frenchCopy("File too large"), description: frenchCopy("Max 5 MB"), variant: "destructive" });
      return;
    }

    setUploadingAvatar(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${user.id}/avatar.${ext}`;

    // Upload (upsert)
    const { error: uploadErr } = await supabase.storage
      .from("avatars")
      .upload(path, file, { contentType: file.type, upsert: true });

    if (uploadErr) {
      toast({ title: frenchCopy("Upload failed"), description: uploadErr.message, variant: "destructive" });
      setUploadingAvatar(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
    const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`; // cache-bust

    // Save to profile
    await supabase.from("profiles").update({ avatar_url: publicUrl } as any).eq("id", user.id);
    setAvatarUrl(publicUrl);
    toast({ title: frenchCopy("Photo updated") });
    setUploadingAvatar(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErrors({});
    const result = profileSchema.safeParse(form);
    if (!result.success) {
      const errs: Record<string, string> = {};
      result.error.issues.forEach((i) => { errs[i.path[0] as string] = i.message; });
      setProfileErrors(errs);
      return;
    }
    if (!user) return;
    setSaving(true);

    const countryChanged = !!result.data.country;

    const { error } = await supabase
      .from("profiles")
      .update({
        ...result.data,
        business_reg_number: result.data.business_reg_number || null,
        tax_vat_id: result.data.tax_vat_id || null,
      })
      .eq("id", user.id);

    if (error) {
      toast({ title: frenchCopy("Error"), description: error.message, variant: "destructive" });
    } else {
      toast({ title: frenchCopy("Profile updated") });
      // Clear manual currency override so the new country drives the default.
      if (countryChanged) {
        try {
          window.localStorage.removeItem("trade.displayCurrency");
          window.localStorage.removeItem("trade.displayCurrency.manual");
          window.dispatchEvent(new CustomEvent("trade-display-currency-change", { detail: "original" }));
        } catch { /* ignore */ }
      }
      refreshRoles();
    }
    setSaving(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordErrors({});
    const result = passwordSchema.safeParse(passwords);
    if (!result.success) {
      const errs: Record<string, string> = {};
      result.error.issues.forEach((i) => { errs[i.path[0] as string] = i.message; });
      setPasswordErrors(errs);
      return;
    }

    setChangingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: result.data.newPassword });

    if (error) {
      toast({ title: frenchCopy("Error"), description: error.message, variant: "destructive" });
    } else {
      toast({ title: frenchCopy("Password updated") });
      setPasswords({ newPassword: "", confirmPassword: "" });
    }
    setChangingPassword(false);
  };

  const handleResetTour = async () => {
    try {
      localStorage.removeItem("trade_quick_tour_done");
      localStorage.removeItem("trade_quick_tour_step");
      localStorage.removeItem("ma:welcome-dismissed");
      localStorage.removeItem("ma:welcome-pending");
    } catch { /* ignore */ }
    if (user) {
      await supabase.from("profiles").update({ has_seen_trade_intro: false } as any).eq("id", user.id);
    }
    toast({ title: frenchCopy("Quick tour reset"), description: frenchCopy("Starting tour from the beginning…") });
    navigate("/trade");
    setTimeout(() => {
      window.dispatchEvent(new Event("trade-tour:start"));
    }, 150);
  };

  const inputClass =
    "w-full px-4 py-3 bg-background border border-border rounded-md font-body text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary/30 focus:border-primary/50 transition-colors";


  const errorInputClass = "border-destructive focus:ring-destructive/30 focus:border-destructive/50";

  const FieldError = ({ field, errors }: { field: string; errors: Record<string, string> }) =>
    errors[field] ? <p className="font-body text-[10px] text-destructive mt-1">{errors[field]}</p> : null;

  const initials = `${form.first_name?.[0] || ""}${form.last_name?.[0] || ""}`.toUpperCase() || "?";

  return (
    <>
      <Helmet><title>Settings — Trade Portal — Maison Affluency</title></Helmet>
    <div className="max-w-2xl">
      <h1 className="font-display text-2xl text-foreground mb-2"><FrenchText text={"Account Settings"} /></h1>
      <p className="font-body text-sm text-muted-foreground mb-6">
        <FrenchText text={"Manage your trade account details and preferences."} /></p>

      <GoogleIdentityStatusCard />
      <div className="mb-6 border-y border-border py-4">
        <div className="mb-4 flex items-center justify-between gap-4">
          <label htmlFor="sidebar-show-empty" className="font-body text-sm text-foreground cursor-pointer"><FrenchText text={"Show empty folders in sidebar"} /></label>
          <Switch id="sidebar-show-empty" checked={showEmptyFolders} onCheckedChange={setShowEmptyFolders} />
        </div>
        <Button variant="ghost" size="sm" className="gap-2 font-body text-xs text-muted-foreground" onClick={() => {
          try { resetSidebarOrder(user?.id); if (user?.id) void clearRemoteSidebarOrder(user.id).catch(() => {}); toast({ title: frenchCopy("Sidebar order reset") }); }
          catch { toast({ title: frenchCopy("Could not reset sidebar order"), description: frenchCopy("Your browser is blocking saved preferences."), variant: "destructive" }); }
        }}><RotateCcw className="h-3.5 w-3.5" /><FrenchText text={"Reset Sidebar Order"} /></Button>
      </div>

      {/* Trade tier badge */}
      <div className={`mb-8 flex items-center gap-3 px-4 py-3 rounded-lg border ${
        tier === "platinum" ? "bg-gradient-to-r from-zinc-100 via-white to-zinc-100 border-zinc-300" :
        tier === "gold" ? "bg-amber-50 border-amber-200" :
        tier === "silver" ? "bg-slate-50 border-slate-200" :
        "bg-muted/40 border-border"
      }`}>
        <div className={`h-9 w-9 rounded-full flex items-center justify-center ${
          tier === "platinum" ? "bg-zinc-200 text-zinc-900" :
          tier === "gold" ? "bg-amber-200 text-amber-900" :
          tier === "silver" ? "bg-slate-200 text-slate-800" :
          "bg-foreground/10 text-foreground"
        }`}>
          <Award className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <div className="font-display text-sm text-foreground">
            {tierLabel} <FrenchText text={" Trade Tier"} /></div>
          <div className="font-body text-xs text-muted-foreground">
            <FrenchText text={"You receive a "} />{discountLabel} <FrenchText text={" trade discount on all eligible products."} />{tier !== "platinum" && frenchCopy(" Tier upgrades are assigned by the Maison Affluency team based on your rolling 12-month confirmed spend.")}
          </div>
        </div>
      </div>

      {/* Tier upgrade callout */}
      {tier !== "platinum" && (() => {
        const SILVER_THRESHOLD = tierConfig.silver.min_spend_cents;
        const GOLD_THRESHOLD = tierConfig.gold.min_spend_cents;
        const PLATINUM_THRESHOLD = tierConfig.platinum.min_spend_cents;
        const nextCfg = tier === "silver" ? tierConfig.gold : tierConfig.platinum;
        const nextTier = nextCfg.label;
        const nextDiscount = `${(nextCfg.discount_pct * 100).toFixed(nextCfg.discount_pct * 100 % 1 === 0 ? 0 : 1)}%`;
        const nextThreshold = nextCfg.min_spend_cents;
        const prevThreshold = tier === "silver" ? SILVER_THRESHOLD : GOLD_THRESHOLD;
        const remainingCents = Math.max(0, nextThreshold - spendCents);
        const progressPct = Math.min(100, Math.max(0,
          ((spendCents - prevThreshold) / (nextThreshold - prevThreshold)) * 100
        ));
        const fmt = (cents: number) =>
          new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);
        const accent = tier === "silver" ? "text-amber-700" : "text-zinc-700";
        const bar = tier === "silver" ? "bg-amber-500" : "bg-zinc-700";

        return (
          <div className="mb-8 px-4 py-4 rounded-lg border border-border bg-card">
            <div className="flex items-start gap-3">
              <div className={`h-9 w-9 rounded-full flex items-center justify-center bg-foreground/5 ${accent}`}>
                <TrendingUp className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-3 flex-wrap">
                  <div className="font-display text-sm text-foreground">
                    <FrenchText text={"Unlock "} />{nextTier} — {nextDiscount} <FrenchText text={" trade discount"} /></div>
                  <div className="font-body text-[11px] text-muted-foreground tabular-nums">
                    {fmt(spendCents)} <span className="opacity-60">/ {fmt(nextThreshold)}</span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-3 h-1.5 w-full bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full ${bar} rounded-full transition-all`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <div className="mt-3 font-body text-xs text-muted-foreground leading-relaxed">
                  {remainingCents > 0 ? (
                    <>
                      <span className="text-foreground font-medium">{fmt(remainingCents)}</span> <FrenchText text={" of additional confirmed spend over the next 12 months will qualify you for"} />{" "}
                      <span className="text-foreground font-medium">{nextTier}</span> <FrenchText text={" status."} /></>
                  ) : (
                    <>
                      <FrenchText text={"You've crossed the "} />{nextTier} <FrenchText text={" threshold. Our team reviews tier upgrades weekly — your status will be promoted shortly."} /></>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Studio & team */}
      <a
        href="/trade/settings/studio"
        data-felix-target="settings-studio-team"
        className="mb-8 flex items-center gap-3 px-4 py-3 rounded-lg border border-border bg-muted/30 hover:bg-muted/50 transition-colors"
      >
        <div className="h-9 w-9 rounded-full bg-foreground/10 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/></svg>
        </div>
        <div className="flex-1">
          <div className="font-display text-sm text-foreground"><FrenchText text={"Studio & team"} /></div>
          <div className="font-body text-xs text-muted-foreground">
            <FrenchText text={"Manage your studio, invite teammates, assign roles."} /></div>
        </div>
        <span className="text-xs text-muted-foreground">→</span>
      </a>

      <div className="mb-10 border-y border-border py-5">
        <p className="trade-micro-label text-muted-foreground mb-2"><FrenchText text={"Mobile access"} /></p>
        <button
          type="button"
          onClick={() => setMobileSetupOpen(true)}
          className="inline-flex items-center gap-2 font-body text-xs text-foreground underline underline-offset-4 hover:text-muted-foreground transition-colors"
        >
          <Smartphone className="h-3.5 w-3.5" />
          <FrenchText text={"Configure the app on your phone"} /></button>
      </div>

      {/* Profile Photo */}
      <div className="mb-10">
        <div className="flex items-center gap-2 mb-5">
          <Camera className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-display text-base text-foreground"><FrenchText text={"Profile Photo"} /></h2>
        </div>
        <div className="flex items-center gap-5">
          <div className="relative group">
            <div className="w-20 h-20 rounded-full overflow-hidden bg-muted border border-border flex items-center justify-center">
              {avatarUrl ? (
                <img src={avatarUrl} alt={frenchCopy("Profile")} className="w-full h-full object-cover" />
              ) : (
                <span className="font-display text-xl text-muted-foreground">{initials}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              className="absolute inset-0 rounded-full bg-foreground/0 group-hover:bg-foreground/40 flex items-center justify-center transition-colors cursor-pointer"
            >
              {uploadingAvatar ? (
                <DotCircleLoader size="sm" className="text-background" />
              ) : (
                <Camera className="h-5 w-5 text-background opacity-0 group-hover:opacity-100 transition-opacity" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarUpload}
            />
          </div>
          <div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              className="font-body text-xs text-foreground hover:underline underline-offset-4 transition-colors"
            >
              {uploadingAvatar ? frenchCopy("Uploading…") : frenchCopy("Change photo")}
            </button>
            <p className="font-body text-[10px] text-muted-foreground mt-1"><FrenchText text={"JPG, PNG or WebP · Max 5 MB"} /></p>
          </div>
        </div>
      </div>

      {/* Profile Section */}
      <form onSubmit={handleSaveProfile} className="mb-10">
        <div className="flex items-center gap-2 mb-5">
          <User className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-display text-base text-foreground"><FrenchText text={"Profile Details"} /></h2>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="font-body text-xs text-muted-foreground uppercase tracking-wider mb-1.5 block">
                <FrenchText text={"First Name"} /></label>
              <input
                type="text"
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                className={`${inputClass} ${profileErrors.first_name ? errorInputClass : ""}`}
              />
              <FieldError field="first_name" errors={profileErrors} />
            </div>
            <div>
              <label className="font-body text-xs text-muted-foreground uppercase tracking-wider mb-1.5 block">
                <FrenchText text={"Last Name"} /></label>
              <input
                type="text"
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                className={`${inputClass} ${profileErrors.last_name ? errorInputClass : ""}`}
              />
              <FieldError field="last_name" errors={profileErrors} />
            </div>
          </div>

          <div>
            <label className="font-body text-xs text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <Building className="h-3 w-3" /> <FrenchText text={" Company"} /></label>
            <input
              type="text"
              value={form.company}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
              className={`${inputClass} ${profileErrors.company ? errorInputClass : ""}`}
            />
            <FieldError field="company" errors={profileErrors} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-reg-number" className="font-body text-xs text-muted-foreground uppercase tracking-wider mb-1.5 block">
                <FrenchText text={"Business Registration No."} /></label>
              <input
                id="settings-reg-number"
                type="text"
                value={form.business_reg_number}
                onChange={(e) => setForm({ ...form, business_reg_number: e.target.value })}
                className={`${inputClass} ${profileErrors.business_reg_number ? errorInputClass : ""}`}
              />
              <FieldError field="business_reg_number" errors={profileErrors} />
            </div>
            <div>
              <label htmlFor="settings-tax-id" className="font-body text-xs text-muted-foreground uppercase tracking-wider mb-1.5 block">
                <FrenchText text={"Tax ID / VAT"} /></label>
              <input
                id="settings-tax-id"
                type="text"
                value={form.tax_vat_id}
                onChange={(e) => setForm({ ...form, tax_vat_id: e.target.value })}
                className={`${inputClass} ${profileErrors.tax_vat_id ? errorInputClass : ""}`}
              />
              <FieldError field="tax_vat_id" errors={profileErrors} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="font-body text-xs text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Mail className="h-3 w-3" /> <FrenchText text={" Email"} /></label>
              <input
                type="email"
                value={user?.email || ""}
                disabled
                className={`${inputClass} opacity-60 cursor-not-allowed`}
              />
            </div>
            <div>
              <label className="font-body text-xs text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Phone className="h-3 w-3" /> <FrenchText text={" Phone"} /></label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={`${inputClass} ${profileErrors.phone ? errorInputClass : ""}`}
              />
              <FieldError field="phone" errors={profileErrors} />
            </div>
          </div>

          <div>
            <label className="font-body text-xs text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <Building className="h-3 w-3" /> <FrenchText text={" Country"} /></label>
            <select
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className={`${inputClass} appearance-none ${!form.country ? "text-muted-foreground" : ""}`}
            >
              <option value=""><FrenchText text={"— Select country —"} /></option>
              {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <p className="font-body text-[10px] text-muted-foreground/70 mt-1.5">
              <FrenchText text={"Used to set your default trade currency (GBP, EUR, USD, HKD, AED, …). You can still change it any time from the currency toggle."} /></p>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 bg-foreground text-background font-body text-xs uppercase tracking-[0.1em] rounded-md hover:bg-foreground/90 transition-colors disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? frenchCopy("Saving…") : frenchCopy("Save Changes")}
        </button>
      </form>

      {/* AI Guide Customization */}
      <form onSubmit={handleSaveCopilot} className="mb-10">
        <div className="flex items-center gap-2 mb-5">
          <Sparkles className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-display text-base text-foreground"><FrenchText text={"AI Guide Customization"} /></h2>
        </div>
        <div className="max-w-md">
          <label className="font-body text-[10px] text-muted-foreground uppercase tracking-[0.18em] mb-2 block">
            <FrenchText text={"Curator Assistant Profile Name"} /></label>
          <input
            type="text"
            value={copilotName}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/[^A-Za-z '’-]/g, "").slice(0, 15);
              setCopilotName(cleaned);
              setCopilotError(cleaned && cleaned.trim().length < 2 ? "Use at least 2 letters." : "");
            }}
            placeholder={frenchTemplate("__MA_VALUE_0__ (Default)", [DEFAULT_NAME])}
            maxLength={15}
            className={inputClass}
          />
          <div className="mt-1.5 flex items-start justify-between gap-4">
            <p className="font-body text-[10px] text-muted-foreground/70">
              {copilotError || frenchTemplate("Letters only, up to 15 characters. Leave blank to keep __MA_VALUE_0__.", [DEFAULT_NAME])}
            </p>
            <span className="font-body text-[10px] text-muted-foreground/50 shrink-0">
              {copilotName.length}/15
            </span>
          </div>
        </div>
        <button
          type="submit"
          disabled={savingCopilot || !!copilotError}
          className="mt-5 font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground underline underline-offset-4 decoration-border hover:text-foreground transition-colors disabled:opacity-40"
        >
          {savingCopilot ? frenchCopy("Saving…") : frenchCopy("[ Save Preferences ]")}
        </button>
      </form>

      {/* Password Section */}
      <form onSubmit={handleChangePassword}>
        <div className="flex items-center gap-2 mb-5">
          <Lock className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-display text-base text-foreground"><FrenchText text={"Change Password"} /></h2>
        </div>

        <div className="space-y-4">
          <div>
            <label className="font-body text-xs text-muted-foreground uppercase tracking-wider mb-1.5 block">
              <FrenchText text={"New Password"} /></label>
            <input
              type="password"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              placeholder={frenchCopy("Min. 8 characters")}
              className={`${inputClass} ${passwordErrors.newPassword ? errorInputClass : ""}`}
            />
            <FieldError field="newPassword" errors={passwordErrors} />
          </div>
          <div>
            <label className="font-body text-xs text-muted-foreground uppercase tracking-wider mb-1.5 block">
              <FrenchText text={"Confirm New Password"} /></label>
            <input
              type="password"
              value={passwords.confirmPassword}
              onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
              className={`${inputClass} ${passwordErrors.confirmPassword ? errorInputClass : ""}`}
            />
            <FieldError field="confirmPassword" errors={passwordErrors} />
          </div>
        </div>

        <button
          type="submit"
          disabled={changingPassword}
          className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 border border-foreground text-foreground font-body text-xs uppercase tracking-[0.1em] rounded-md hover:bg-foreground hover:text-background transition-colors disabled:opacity-50"
        >
          <Lock className="h-3.5 w-3.5" />
          {changingPassword ? frenchCopy("Updating…") : frenchCopy("Update Password")}
        </button>
      </form>

      {/* Onboarding / Quick Tour */}
      <div className="mt-12 pt-8 border-t border-border">
        <div className="flex items-center gap-2 mb-3">
          <Compass className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-display text-base text-foreground"><FrenchText text={"Onboarding"} /></h2>
        </div>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <p className="font-body text-xs text-muted-foreground max-w-md leading-relaxed">
            <FrenchText text={"Reset the guided Quick Tour of the Trade portal. Useful for a refresher or to walk a teammate through the workspace."} /></p>
          <Button variant="outline" size="sm" onClick={replayFelixTour} className="gap-2 font-body text-xs">
            <Compass className="h-3.5 w-3.5" /><FrenchText text={"Replay Onboarding Tour"} /></Button>
          <button
            type="button"
            onClick={handleResetTour}
            className="inline-flex items-center gap-2 px-4 py-2 border border-border text-foreground font-body text-xs uppercase tracking-[0.1em] rounded-md hover:bg-muted transition-colors"
          >
            <Compass className="h-3.5 w-3.5" />
            <FrenchText text={"Reset quick tour"} /></button>
        </div>
      </div>

      <StudioMemoryCard />

      <MobileHandoffDialog
        open={mobileSetupOpen}
        onOpenChange={setMobileSetupOpen}
        redirectTo={typeof window === "undefined" ? "" : `${window.location.origin}/trade`}
        targetLabel="your trade dashboard"
      />

    </div>
    </>
  );
};

export default TradeSettings;
