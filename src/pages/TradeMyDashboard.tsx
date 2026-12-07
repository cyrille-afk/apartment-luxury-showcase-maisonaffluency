import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "@/lib/router-compat";
import { Helmet } from "react-helmet-async";
import { Heart, ArrowRight, MapPin, Sparkles, Eye, Lock, X, Clock, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { FavoriteFoldersGrid } from "@/components/trade/FavoriteFoldersGrid";
import { PendingInvitesBanner } from "@/components/trade/PendingInvitesBanner";
import { FfeUnlockTile } from "@/components/trade/FfeUnlockTile";
import { useTradeCredits } from "@/hooks/useTradeCredits";
import { useToast } from "@/hooks/use-toast";
import { MobileHandoffWidget } from "@/components/trade/MobileHandoffWidget";
import TradeVerificationTracker from "@/components/trade/TradeVerificationTracker";
import RegionalCurationBanner from "@/components/trade/RegionalCurationBanner";

interface FavPreview {
  favoriteId: string;
  productId: string;
  product_name: string;
  image_url: string | null;
}

interface ImpersonatedUser {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
}

export default function TradeMyDashboard() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user, profile, isAdmin, isTradeUser, applicationStatus: ownStatus } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const asUserId = searchParams.get("as");
  const isImpersonating = isAdmin && !!asUserId && asUserId !== user?.id;
  const effectiveUserId = isImpersonating ? asUserId! : user?.id;
  const [restrictedDismissed, setRestrictedDismissed] = useState(false);

  const [favs, setFavs] = useState<FavPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [impersonated, setImpersonated] = useState<ImpersonatedUser | null>(null);
  const [impersonatedStatus, setImpersonatedStatus] = useState<"none" | "pending" | "approved" | "rejected">("none");
  const [impersonatedIsTrade, setImpersonatedIsTrade] = useState(false);
  const { availableCents } = useTradeCredits(isImpersonating ? asUserId! : undefined);
  const { toast } = useToast();

  // Effective application status / trade flag for the dashboard being viewed
  const effStatus = isImpersonating ? impersonatedStatus : ownStatus;
  const hasTradeApplication = effStatus === "pending" || effStatus === "approved";
  const isPublicOnly = !hasTradeApplication && !(isImpersonating ? impersonatedIsTrade : false);
  const hasOwnTradeAccess = isAdmin || isTradeUser || ownStatus === "approved";
  const showRestricted = searchParams.get("restricted") === "1" && !hasOwnTradeAccess && !isImpersonating && !restrictedDismissed;

  useEffect(() => {
    if (searchParams.get("restricted") !== "1" || !hasOwnTradeAccess) return;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("restricted");
    setSearchParams(nextParams, { replace: true });
  }, [hasOwnTradeAccess, searchParams, setSearchParams]);

  useEffect(() => {
    const ffe = searchParams.get("ffe");
    if (ffe === "success") {
      toast({ title: frenchCopy("Payment received"), description: frenchCopy("Your FF&E unlock is being activated. Refresh in a moment if not visible yet.") });
      searchParams.delete("ffe");
      setSearchParams(searchParams, { replace: true });
    } else if (ffe === "cancelled") {
      toast({ title: frenchCopy("Checkout cancelled") });
      searchParams.delete("ffe");
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, toast]);

  useEffect(() => {
    if (!effectiveUserId) return;
    const load = async () => {
      const { data } = await supabase
        .from("trade_favorites")
        .select("id, product_id, trade_products(product_name, image_url)")
        .eq("user_id", effectiveUserId)
        .order("created_at", { ascending: false })
        .limit(8);
      setFavs((data || []).map((d: any) => ({
        favoriteId: d.id,
        productId: d.product_id,
        product_name: d.trade_products?.product_name || "Unknown",
        image_url: d.trade_products?.image_url || null,
      })));
      setLoading(false);
    };
    load();
  }, [effectiveUserId]);

  useEffect(() => {
    if (!isImpersonating) { setImpersonated(null); setImpersonatedStatus("none"); setImpersonatedIsTrade(false); return; }
    supabase
      .from("profiles")
      .select("id, first_name, last_name, email")
      .eq("id", asUserId!)
      .maybeSingle()
      .then(({ data }) => setImpersonated(data as ImpersonatedUser | null));
    supabase
      .from("trade_accounts")
      .select("status")
      .eq("user_id", asUserId!)
      .order("created_at", { ascending: false })
      .limit(1)
      .then(({ data }) => { const s = data?.[0]?.status; setImpersonatedStatus(((s === "pending_review" || s === "on_hold") ? "pending" : s) as any || "none"); });
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", asUserId!)
      .then(({ data }) => setImpersonatedIsTrade(!!data?.some((r: any) => r.role === "trade_user")));
  }, [isImpersonating, asUserId]);

  // Unified routing: approved trade accounts and admins always land on the
  // Curated Showroom dashboard. This alternate layout remains only for
  // restricted public accounts and admin impersonation.
  if (hasOwnTradeAccess && !isImpersonating && !searchParams.get("studioInvite")) {
    return <Navigate to="/trade" replace />;
  }

  return (
    <>
      <Helmet><title>{isImpersonating ? frenchCopy("Viewing user dashboard") : frenchCopy("My Dashboard")} — Maison Affluency</title></Helmet>
      <div className="container max-w-7xl mx-auto px-4 py-8">
        {showRestricted && (
          <div className="mb-6 flex items-start justify-between gap-3 px-4 py-3 rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/30">
            <div className="flex items-start gap-2 min-w-0">
              <Lock className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-body text-sm font-medium text-amber-900 dark:text-amber-100"><FrenchText text={"Access restricted"} /></p>
                <p className="font-body text-xs text-amber-900/80 dark:text-amber-100/80 mt-0.5">
                  <FrenchText text={"The Trade Portal is reserved for approved interior designers and architects. Your account has access to this personal dashboard only."} />{" "}
                  <Link to="/trade-program" className="underline underline-offset-2 font-medium hover:opacity-80">
                    <FrenchText text={"Apply for trade access"} /></Link>{" "}
                  <FrenchText text={"to unlock trade pricing, spec sheets, project folders and FF&E tools."} /></p>
              </div>
            </div>
            <button
              onClick={() => {
                setRestrictedDismissed(true);
                const nextParams = new URLSearchParams(searchParams);
                nextParams.delete("restricted");
                setSearchParams(nextParams, { replace: true });
              }}
              aria-label={frenchCopy("Dismiss")}
              className="shrink-0 p-1 rounded hover:bg-amber-100 dark:hover:bg-amber-900/30"
            >
              <X className="h-3.5 w-3.5 text-amber-900 dark:text-amber-100" />
            </button>
          </div>
        )}
        {isImpersonating && (
          <div className="mb-6 flex items-center justify-between gap-3 px-4 py-3 rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/30">
            <div className="flex items-center gap-2 min-w-0">
              <Eye className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0" />
              <p className="font-body text-xs text-amber-900 dark:text-amber-100 truncate">
                <FrenchText text={"Admin view — read-only dashboard for"} />{" "}
                <span className="font-medium">
                  {impersonated
                    ? `${impersonated.first_name || ""} ${impersonated.last_name || ""}`.trim() || impersonated.email || asUserId
                    : asUserId}
                </span>
                {hasTradeApplication && (
                  <span className="ml-2 text-amber-800/80"><FrenchText text={"· Trade application: "} />{effStatus}</span>
                )}
              </p>
            </div>
            <Button asChild size="sm" variant="outline" className="h-7 text-xs shrink-0">
              <Link to="/trade/registered-users"><FrenchText text={"Back to users"} /></Link>
            </Button>
          </div>
        )}
        <header className="mb-8">
          <h1 className="font-display text-3xl text-foreground">
            {isImpersonating
              ? `${impersonated?.first_name || ""} ${impersonated?.last_name || ""}`.trim() || impersonated?.email || frenchCopy("User dashboard")
              : frenchTemplate("Welcome__MA_VALUE_0__", [profile?.first_name ? `, ${profile.first_name}` : ""])}
          </h1>
          <p className="font-body text-sm text-muted-foreground mt-1">
            {isImpersonating
              ? frenchCopy("Read-only snapshot of this user's favorites, folders and tools.")
              : frenchCopy("Your favorites, folders and tools — all in one place.")}
          </p>
          {availableCents > 0 && (
            <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[hsl(var(--gold))]/10 border border-[hsl(var(--gold))]/30">
              <Sparkles className="h-3.5 w-3.5 text-[hsl(var(--gold))]" />
              <span className="font-body text-xs text-foreground">
                ${(availableCents / 100).toLocaleString()} <FrenchText text={" credit available"} />{isImpersonating ? "" : frenchCopy(" — applied automatically to your next quote")}
              </span>
            </div>
          )}
        </header>
        {!isImpersonating && <TradeVerificationTracker />}
        {!isImpersonating && !isPublicOnly && <RegionalCurationBanner />}
        {!isImpersonating && (
          <div className="mb-6">
            <PendingInvitesBanner />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
          <div className="lg:col-span-2 space-y-8">

            {/* Favorites preview */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-lg text-foreground flex items-center gap-2">
                  <Heart className="h-4 w-4" /> <FrenchText text={" Recent favorites"} /></h2>
                <Link to="/trade/favorites" className="font-body text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
                  <FrenchText text={"See all "} /><ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              {loading ? (
                <div className="text-xs text-muted-foreground"><FrenchText text={"Loading…"} /></div>
              ) : favs.length === 0 ? (
                <div className="border border-dashed border-border rounded-lg p-8 text-center">
                  <Heart className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                  <p className="font-body text-sm text-muted-foreground mb-3"><FrenchText text={"No favorites yet"} /></p>
                  <Button asChild size="sm" variant="outline"><Link to="/trade/designers"><FrenchText text={"Browse designers"} /></Link></Button>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {favs.map((f) => (
                    <Link key={f.favoriteId} to={`/trade/products/${f.productId}`}
                      className="block border border-border rounded-md overflow-hidden hover:border-foreground/30 transition-colors">
                      <div className="aspect-square bg-muted/30">
                        {f.image_url
                          ? <img src={f.image_url} alt={f.product_name} className="w-full h-full object-cover" loading="lazy" />
                          : <div className="w-full h-full flex items-center justify-center"><Heart className="h-4 w-4 text-muted-foreground/30" /></div>}
                      </div>
                      <p className="px-1.5 py-1 font-body text-[10px] text-foreground truncate">{f.product_name}</p>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Folders */}
            <section>
              <FavoriteFoldersGrid userId={isImpersonating ? asUserId! : undefined} readOnly={isImpersonating} />
            </section>
          </div>

          {/* Right rail */}
          <div className="space-y-6">
            {hasTradeApplication ? (
              <div className="border border-border rounded-lg p-5 bg-muted/20">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-md bg-foreground/5 flex items-center justify-center">
                    {effStatus === "approved"
                      ? <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      : <Clock className="h-5 w-5 text-amber-600" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-display text-base text-foreground">
                      {effStatus === "approved" ? frenchCopy("Trade access approved") : frenchCopy("Trade application pending")}
                    </h3>
                    <p className="font-body text-xs text-muted-foreground mt-0.5">
                      {effStatus === "approved"
                        ? frenchCopy("Full trade portal is available — pricing, spec sheets, project folders, FF&E and quoting tools.")
                        : frenchCopy("We review applications within 1–2 business days. Once approved, the full trade portal unlocks automatically — no need to purchase the FF&E tool separately.")}
                    </p>
                    {effStatus === "approved" && !isImpersonating && (
                      <Button asChild size="sm" className="mt-3 h-7 text-xs">
                        <Link to="/trade/dashboard"><FrenchText text={"Open trade portal"} /></Link>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <>
                <FfeUnlockTile userId={isImpersonating ? asUserId! : undefined} readOnly={isImpersonating} />

                <Link to="/showroom" className="block border border-border rounded-lg p-5 hover:border-foreground/30 transition-colors group">
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded-md bg-foreground/5 flex items-center justify-center">
                      <MapPin className="h-5 w-5 text-foreground" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-display text-base text-foreground"><FrenchText text={"Studios Gallery"} /></h3>
                      <p className="font-body text-xs text-muted-foreground mt-0.5"><FrenchText text={"Explore featured ateliers and studios"} /></p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                  </div>
                </Link>
              </>
            )}
            {!isImpersonating && <MobileHandoffWidget />}
          </div>
        </div>
      </div>
    </>
  );
}
