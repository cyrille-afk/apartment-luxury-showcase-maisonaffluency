import { useFrenchCopy } from "@/components/FrenchText";
import { FrenchText } from "@/components/FrenchText";
import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Copy, ExternalLink, RefreshCw } from "lucide-react";

const DOMAIN = "https://www.maisonaffluency.com";

const CORE_PATHS = [
  "/",
  "/designers",
  "/gallery",
  "/new-in",
  "/journal",
  "/contact",
  "/concierge",
  "/apartment-tour",
  "/studios",
  "/trade-program",
  "/trade/login",
  "/trade-program",
  "/favorites",
];

export default function TradePurgeCache() {
  const frenchCopy = useFrenchCopy();
  const [designerSlugs, setDesignerSlugs] = useState<string[]>([]);
  const [journalSlugs, setJournalSlugs] = useState<string[]>([]);
  const [studioSlugs, setStudioSlugs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const client = supabase as any;
      const [d, j, s] = await Promise.all([
        client.from("designers").select("slug").not("slug", "is", null),
        client.from("journal_articles").select("slug").eq("published", true).not("slug", "is", null),
        client.from("studios").select("slug").not("slug", "is", null),
      ]);
      setDesignerSlugs(((d.data as any[]) || []).map((r) => r.slug).filter(Boolean));
      setJournalSlugs(((j.data as any[]) || []).map((r) => r.slug).filter(Boolean));
      setStudioSlugs(((s.data as any[]) || []).map((r) => r.slug).filter(Boolean));
    } catch (e: any) {
      toast.error(`Failed to load slugs: ${e.message ?? e}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const fullList = useMemo(() => {
    const urls = [
      ...CORE_PATHS,
      ...designerSlugs.map((s) => `/designers/${s}`),
      ...journalSlugs.map((s) => `/journal/${s}`),
      ...studioSlugs.map((s) => `/studios/${s}`),
    ].map((p) => `${DOMAIN}${p}`);
    return Array.from(new Set(urls)).sort();
  }, [designerSlugs, journalSlugs, studioSlugs]);

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied (${text.split("\n").length} line${text.includes("\n") ? "s" : ""})`);
    } catch {
      toast.error(frenchCopy("Clipboard blocked"));
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">
      <Helmet>
        <title>Purge Cloudflare Cache · Trade Admin</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>

      <header className="space-y-2">
        <h1 className="text-3xl font-serif"><FrenchText text={"Purge Cloudflare Cache"} /></h1>
        <p className="text-muted-foreground">
          <FrenchText text={"Use this when published changes don't appear on "} /><code className="font-mono"><FrenchText text={"maisonaffluency.com"} /></code><FrenchText text={". Cloudflare's edge can hold stale HTML even when the Lovable origin serves the latest build."} /></p>
      </header>

      <section className="rounded-lg border border-border bg-card p-5 space-y-3">
        <h2 className="font-medium"><FrenchText text={"Quick steps"} /></h2>
        <ol className="list-decimal pl-5 space-y-1 text-sm">
          <li><FrenchText text={"Open "} /><a className="underline" href="https://dash.cloudflare.com/?to=/:account/:zone/caching/configuration" target="_blank" rel="noreferrer"><FrenchText text={"Cloudflare → Caching → Configuration "} /><ExternalLink className="inline h-3 w-3" /></a></li>
          <li><FrenchText text={"For a global fix: click "} /><strong><FrenchText text={"Purge Everything"} /></strong>.</li>
          <li><FrenchText text={"For a surgical fix: use "} /><strong><FrenchText text={"Custom Purge → URL"} /></strong> <FrenchText text={" and paste the list below."} /></li>
          <li><FrenchText text={"To prevent recurrence, add a Cache Rule for "} /><code className="font-mono"><FrenchText text={"maisonaffluency.com/*"} /></code> → <strong><FrenchText text={"Bypass cache"} /></strong> <FrenchText text={" for HTML (origin already sends "} /><code className="font-mono"><FrenchText text={"no-cache"} /></code>).</li>
        </ol>
      </section>

      <section className="rounded-lg border border-border bg-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="font-medium"><FrenchText text={"Critical URLs (always purge these)"} /></h2>
          <Button size="sm" variant="outline" onClick={() => copy(CORE_PATHS.map((p) => `${DOMAIN}${p}`).join("\n"), "Critical URLs")}>
            <Copy className="h-4 w-4 mr-1" /> <FrenchText text={" Copy"} /></Button>
        </div>
        <Textarea
          readOnly
          rows={8}
          className="font-mono text-xs"
          value={CORE_PATHS.map((p) => `${DOMAIN}${p}`).join("\n")}
        />
      </section>

      <section className="rounded-lg border border-border bg-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="font-medium"><FrenchText text={"Full URL list"} /></h2>
            <p className="text-xs text-muted-foreground">
              {fullList.length} <FrenchText text={" URLs · "} />{designerSlugs.length} <FrenchText text={" designers · "} />{journalSlugs.length} <FrenchText text={" journal · "} />{studioSlugs.length} <FrenchText text={" studios"} /></p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={load} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} /> <FrenchText text={" Reload"} /></Button>
            <Button size="sm" onClick={() => copy(fullList.join("\n"), "Full list")}>
              <Copy className="h-4 w-4 mr-1" /> <FrenchText text={" Copy all"} /></Button>
          </div>
        </div>
        <Textarea readOnly rows={16} className="font-mono text-xs" value={fullList.join("\n")} />
        <p className="text-xs text-muted-foreground">
          <FrenchText text={"Cloudflare's Custom Purge accepts up to 30 URLs per request on Free / 500 on Pro+. Split the list if needed."} /></p>
      </section>

      <section className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">
        <strong className="text-foreground"><FrenchText text={"Why this happens:"} /></strong> <FrenchText text={" the Lovable origin sends"} />{" "}
        <code className="font-mono"><FrenchText text={"cache-control: no-cache, must-revalidate, max-age=0"} /></code><FrenchText text={", but Cloudflare can still serve HTML from its edge if a Cache Rule or page rule overrides it. Hashed JS/CSS under"} />{" "}
        <code className="font-mono"><FrenchText text={"/assets/*"} /></code> <FrenchText text={" are safe to cache — only the HTML shells need purging."} /></section>
    </div>
  );
}
