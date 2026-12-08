import { FrenchText, useFrenchCopy, useFrenchTemplate } from "@/components/FrenchText";
import { Helmet } from "react-helmet-async";
import { Navigate, useNavigate } from "@/lib/router-compat";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { inquirySearchWhere, matchesInquirySearch } from "@/lib/inquirySearch";
import { deduplicateInquiryFinish } from "@/lib/inquiryMessage";
import { useEffect, useState, useMemo } from "react";
import { Inbox, Mail, Phone, Package, User, Clock, ExternalLink, FileText, X, CheckCircle2, MessageCircle, Send, Trash2, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow, type Locale } from "date-fns";
import { fr, zhCN } from "date-fns/locale";
import { usePublicLanguage } from "@/contexts/PublicLanguageValue";
import { Button } from "@/components/ui/button";
import { InquiryReplyDialog, type ReplyInquiry } from "@/components/trade/InquiryReplyDialog";

type InquiryRow = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  subject: string | null;
  message: string;
  source: string | null;
  product_id: string | null;
  product_slug: string | null;
  product_name: string | null;
  designer_name: string | null;
  status: string;
  linked_quote_id: string | null;
  admin_notes: string | null;
  assigned_admin_id: string | null;
  assigned_at: string | null;
  status_changed_at: string | null;
  concierge_lead_id: string | null;
};

const STATUS_OPTIONS = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "in_review", label: "In review" },
  { key: "quote_drafted", label: "Quote drafted" },
  { key: "ready_to_send", label: "Ready to send" },
  { key: "sent", label: "Sent" },
  { key: "resolved", label: "Resolved" },
  { key: "closed", label: "Closed" },
  { key: "rejected", label: "Rejected" },
];

const SOURCE_OPTIONS = [
  { key: "all", label: "All sources" },
  { key: "public_product", label: "Price upon Request" },
  { key: "concierge_lead", label: "Concierge chat" },
  { key: "contact_form", label: "Contact form" },
];

const whatsappHref = (phone: string | null) => {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, "");
  return digits ? `https://wa.me/${digits}` : null;
};

const STAGE_LABELS: Record<string, string> = {
  new: "New",
  in_review: "In progress",
  quote_drafted: "Quote drafted",
  ready_to_send: "Ready to send",
  sent: "Quote sent",
  resolved: "Resolved",
  closed: "Closed",
  rejected: "Declined",
};

let inquiryDateLocale: Locale | undefined;
const timeAgo = (iso: string | null) => (iso ? formatDistanceToNow(new Date(iso), { addSuffix: true, locale: inquiryDateLocale }) : null);

let stageCopy: (text: string) => string = (text) => text;
const stageLabel = (status: string) => stageCopy(STAGE_LABELS[status] || status.replace(/_/g, " "));

const STATUS_STYLES: Record<string, string> = {
  new: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  in_review: "bg-sky-500/10 text-sky-400 border-sky-500/20",
  quote_drafted: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
  ready_to_send: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  sent: "bg-emerald-600/10 text-emerald-500 border-emerald-600/20",
  resolved: "bg-emerald-600/10 text-emerald-500 border-emerald-600/20",
  closed: "bg-muted text-muted-foreground border-border",
  rejected: "bg-destructive/10 text-destructive border-destructive/20",
};

export default function TradeAdminInquiries() {
  const frenchCopy = useFrenchCopy();
  const frenchTemplate = useFrenchTemplate();
  const { language: inquiryLanguage } = usePublicLanguage();
  inquiryDateLocale = inquiryLanguage === "zh-CN" ? zhCN : inquiryLanguage === "fr" ? fr : undefined;
  stageCopy = frenchCopy;
  const { user, isAdmin, loading, rolesLoaded } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quoteKind, setQuoteKind] = useState<"public" | "trade">("public");
  const [notesDraft, setNotesDraft] = useState<string>("");
  const [replyInquiry, setReplyInquiry] = useState<ReplyInquiry | null>(null);

  // Debounce the box so typing doesn't fire a request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data: rows, isLoading } = useQuery({
    queryKey: ["admin-inquiries", statusFilter, sourceFilter, search],
    enabled: !!user && isAdmin,
    queryFn: async () => {
      let query = supabase
        .from("inquiries")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      if (statusFilter !== "all") query = query.eq("status", statusFilter);
      if (sourceFilter !== "all") query = query.eq("source", sourceFilter);
      // One or-group per term, applied server-side, so a match older than the
      // newest fetched page is still findable.
      for (const group of inquirySearchWhere(search)) query = query.or(group);
      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as InquiryRow[];
    },
  });

  const { data: stageCounts } = useQuery({
    queryKey: ["admin-inquiry-stage-counts"],
    enabled: !!user && isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("inquiries")
        .select("status")
        .limit(1000);
      if (error) throw error;
      const counts: Record<string, number> = {};
      (data || []).forEach((r: any) => {
        counts[r.status] = (counts[r.status] || 0) + 1;
      });
      return counts;
    },
  });

  // Names of the admins handling requests
  const { data: adminNames } = useQuery({
    queryKey: ["admin-inquiry-handlers", (rows || []).map((r) => r.assigned_admin_id).filter(Boolean).join(",")],
    enabled: !!user && isAdmin,
    queryFn: async () => {
      const ids = Array.from(new Set((rows || []).map((r) => r.assigned_admin_id).filter(Boolean))) as string[];
      if (ids.length === 0) return {} as Record<string, string>;
      const { data, error } = await supabase.from("profiles").select("id, first_name, last_name, email").in("id", ids);
      if (error) throw error;
      const map: Record<string, string> = {};
      (data || []).forEach((p: any) => {
        map[p.id] = [p.first_name, p.last_name].filter(Boolean).join(" ").trim() || p.email || "Admin";
      });
      return map;
    },
  });

  const handlerName = (id: string | null) => (id ? adminNames?.[id] || "Admin" : null);

  // The server already narrowed the inbox; this is the final guard so the list
  // and the count can never disagree with what was typed.
  const filtered = useMemo(
    () => (rows || []).filter((r) => matchesInquirySearch(r, search)),
    [rows, search],
  );

  const selected = filtered.find((r) => r.id === selectedId) || filtered[0] || null;

  const updateInquiry = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<InquiryRow> }) => {
      const stamped: Partial<InquiryRow> = { ...patch };
      if (patch.status) stamped.status_changed_at = new Date().toISOString();
      const { error } = await supabase.from("inquiries").update(stamped).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-inquiries"] });
      queryClient.invalidateQueries({ queryKey: ["admin-inquiry-stage-counts"] });
    },
    onError: (err: any) => toast({ title: frenchCopy("Update failed"), description: err.message, variant: "destructive" }),
  });

  const deleteInquiry = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.from("inquiries").delete().in("id", ids);
      if (error) throw error;
    },
    onSuccess: (_d, ids) => {
      setSelectedId(null);
      queryClient.invalidateQueries({ queryKey: ["admin-inquiries"] });
      queryClient.invalidateQueries({ queryKey: ["admin-inquiry-stage-counts"] });
      toast({ title: ids.length > 1 ? `${ids.length} inquiries deleted` : "Inquiry deleted" });
    },
    onError: (err: any) => toast({ title: frenchCopy("Delete failed"), description: err.message, variant: "destructive" }),
  });


  const draftQuote = useMutation({
    mutationFn: async ({ inquiryId, kind }: { inquiryId: string; kind: "public" | "trade" }) => {
      const { data, error } = await supabase.functions.invoke("draft-quote-from-inquiry", {
        body: { inquiryId, quoteKind: kind },
      });
      if (error) throw error;
      return data as { quoteId: string };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["admin-inquiries"] });
      queryClient.invalidateQueries({ queryKey: ["admin-inquiry-stage-counts"] });
      toast({ title: frenchCopy("Draft quote created"), description: frenchCopy("Opening quote for review…") });
      navigate(`/trade/quotes/${data.quoteId}`);
    },
    onError: (err: any) => toast({ title: frenchCopy("Draft failed"), description: err.message, variant: "destructive" }),
  });

  if (loading || (user && !rolesLoaded && !isAdmin)) return <div className="p-8 text-muted-foreground"><FrenchText text={"Loading…"} /></div>;
  if (!user || !isAdmin) return <Navigate to="/" replace />;

  const unread = rows?.filter((r) => r.status === "new").length || 0;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Helmet>
        <title>{frenchCopy("Inquiries Inbox — Maison Affluency Admin")}</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>

      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="flex items-center gap-2 font-heading text-2xl">
              <Inbox className="h-5 w-5 text-accent" /> <FrenchText text={"Inquiries"} /> {unread > 0 && (
                <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground">{unread}</span>
              )}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground"> <FrenchText text={"Price-upon-Request submissions, concierge leads, and contact-form messages. Draft a quote and mark it ready when reviewed."} /> </p>
          </div>
        </div>

        {/* Stage overview */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {STATUS_OPTIONS.filter((o) => o.key !== "all").map((o) => {
            const count = stageCounts?.[o.key] || 0;
            const active = statusFilter === o.key;
            return (
              <button
                key={o.key}
                onClick={() => setStatusFilter(active ? "all" : o.key)}
                className={`rounded-full border px-3 py-1 text-[11px] uppercase tracking-wider transition-colors ${active ? "border-accent text-accent" : STATUS_STYLES[o.key] || "border-border text-muted-foreground"} ${count === 0 ? "opacity-40" : ""}`}
                title={stageLabel(o.key)}
              >
                {stageLabel(o.key)} · {count}
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          >
            {STATUS_OPTIONS.map((o) => <option key={o.key} value={o.key}>{frenchCopy(o.label)}</option>)}
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          >
            {SOURCE_OPTIONS.map((o) => <option key={o.key} value={o.key}>{frenchCopy(o.label)}</option>)}
          </select>
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={frenchCopy("Search name, email, or message…")}
              aria-label={frenchCopy("Search inquiries")}
              className="w-full rounded-md border border-border bg-background py-1.5 pl-9 pr-8 text-sm focus:outline-hidden focus:ring-1 focus:ring-accent"
            />
            {searchInput && (
              <button
                onClick={() => setSearchInput("")}
                aria-label={frenchCopy("Clear search")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {!isLoading && (
          <p className="-mt-2 mb-3 text-[11px] text-muted-foreground">
            {search
              ? `${filtered.length} ${filtered.length === 1 ? frenchCopy("inquiry matches") : frenchCopy("inquiries match")} “${search}”`
              : `${filtered.length} ${filtered.length === 1 ? frenchCopy("inquiry") : frenchCopy("inquiries")}`}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(320px,380px)_1fr]">
          {/* List */}
          <div className="rounded-xl border border-border bg-card/40">
            <div className="max-h-[70vh] overflow-y-auto">
              {isLoading && <div className="p-6 text-sm text-muted-foreground"><FrenchText text={"Loading…"} /></div>}
              {!isLoading && filtered.length === 0 && (
                <div className="p-6 text-sm text-muted-foreground"><FrenchText text={"No inquiries match."} /></div>
              )}
              {filtered.map((r) => {
                const isSel = selected?.id === r.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => { setSelectedId(r.id); setNotesDraft(r.admin_notes || ""); }}
                    className={`block w-full border-b border-border/60 px-3 py-3 text-left text-sm transition-colors ${isSel ? "bg-accent/10" : "hover:bg-muted/40"}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-heading text-foreground">{r.name}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider ${STATUS_STYLES[r.status] || "border-border text-muted-foreground"}`}>
                        {stageLabel(r.status)}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-muted-foreground">
                      {r.product_name ? `${r.product_name}${r.designer_name ? ` · ${r.designer_name}` : ""}` : r.subject || r.email}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {timeAgo(r.created_at)}
                      <span>·</span>
                      <span>{frenchCopy(r.source?.replace(/_/g, " ") || "form")}</span>
                    </div>
                    <div className="mt-1 text-[11px]">
                      {r.assigned_admin_id ? (
                        <span className="text-emerald-500"> <FrenchText text={"Handled by"} /> {handlerName(r.assigned_admin_id)}
                          {r.assigned_at ? frenchTemplate(" · picked up __MA_VALUE_0__", [timeAgo(r.assigned_at)]) : ""}
                        </span>
                      ) : (
                        <span className="text-amber-500"><FrenchText text={"Unassigned — nobody has picked this up"} /></span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <Button type="button" variant="outline" size="sm"
                        onClick={() => setReplyInquiry(r)}
                        className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] text-muted-foreground hover:border-accent/50 hover:text-accent"
                      >
                        <Mail className="h-3 w-3" /> <FrenchText text={"Reply"} /> </Button>
                      {whatsappHref(r.phone) && (
                        <a
                          href={whatsappHref(r.phone)!}
                          target="_blank" rel="noreferrer"
                          className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] text-muted-foreground hover:border-accent/50 hover:text-accent"
                        >
                          <MessageCircle className="h-3 w-3" /> <FrenchText text={"WhatsApp"} /> </a>
                      )}
                      {r.linked_quote_id ? (
                        <button
                          onClick={() => navigate(`/trade/quotes/${r.linked_quote_id}`)}
                          className="flex items-center gap-1 rounded-md bg-accent/15 px-2 py-1 text-[11px] text-accent hover:bg-accent/25"
                        >
                          <FileText className="h-3 w-3" /> <FrenchText text={"Open quote"} /> </button>
                      ) : (
                        <button
                          disabled={draftQuote.isPending}
                          onClick={() => {
                            setSelectedId(r.id);
                            if (!r.assigned_admin_id) {
                              updateInquiry.mutate({ id: r.id, patch: { assigned_admin_id: user.id, assigned_at: new Date().toISOString() } });
                            }
                            draftQuote.mutate({ inquiryId: r.id, kind: quoteKind });
                          }}
                          className="flex items-center gap-1 rounded-md bg-accent px-2 py-1 text-[11px] text-accent-foreground hover:opacity-90 disabled:opacity-50"
                        >
                          <Send className="h-3 w-3" /> <FrenchText text={"Send Quote"} /> </button>
                      )}
                      <button
                        title={frenchCopy("Delete inquiry")}
                        disabled={deleteInquiry.isPending}
                        onClick={() => {
                          if (window.confirm(`Delete this inquiry from ${r.name}? This cannot be undone.`)) {
                            deleteInquiry.mutate([r.id]);
                          }
                        }}
                        className="ml-auto flex items-center gap-1 rounded-md border border-destructive/40 px-2 py-1 text-[11px] text-destructive hover:bg-destructive/10 disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detail */}
          <div className="rounded-xl border border-border bg-card/40 p-5">
            {!selected && <div className="text-sm text-muted-foreground"><FrenchText text={"Select an inquiry."} /></div>}
            {selected && (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-heading text-xl">{selected.name}</h2>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider ${STATUS_STYLES[selected.status] || "border-border text-muted-foreground"}`}>
                        {stageLabel(selected.status)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                      <a className="flex items-center gap-1 hover:text-foreground" href={`mailto:${selected.email}`}>
                        <Mail className="h-3.5 w-3.5" /> {selected.email}
                      </a>
                      {selected.phone && (
                        <a className="flex items-center gap-1 hover:text-foreground" href={`tel:${selected.phone}`}>
                          <Phone className="h-3.5 w-3.5" /> {selected.phone}
                        </a>
                      )}
                      {selected.company && (
                        <span className="flex items-center gap-1">
                          <User className="h-3.5 w-3.5" /> {selected.company}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] uppercase tracking-wider text-muted-foreground">
                      {timeAgo(selected.created_at)} · {frenchCopy(selected.source?.replace(/_/g, " ") || "form")}
                    </div>
                  </div>
                </div>

                {/* Primary actions */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm"
                    onClick={() => setReplyInquiry(selected)}
                    className="flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-xs font-heading text-accent-foreground hover:opacity-90"
                  >
                    <Mail className="h-3.5 w-3.5" /> <FrenchText text={"Reply by email"} /> </Button>
                  {whatsappHref(selected.phone) && (
                    <a
                      href={whatsappHref(selected.phone)!}
                      target="_blank" rel="noreferrer"
                      className="flex items-center gap-1.5 rounded-md border border-border px-3.5 py-2 text-xs hover:border-accent/50 hover:text-accent"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> <FrenchText text={"WhatsApp"} /> </a>
                  )}
                  {selected.linked_quote_id ? (
                    <button
                      onClick={() => navigate(`/trade/quotes/${selected.linked_quote_id}`)}
                      className="flex items-center gap-1.5 rounded-md border border-accent/40 px-3.5 py-2 text-xs text-accent hover:bg-accent/10"
                    >
                      <FileText className="h-3.5 w-3.5" /> <FrenchText text={"Open quote"} /> </button>
                  ) : (
                    <button
                      disabled={draftQuote.isPending}
                      onClick={() => draftQuote.mutate({ inquiryId: selected.id, kind: quoteKind })}
                      className="flex items-center gap-1.5 rounded-md border border-accent/40 px-3.5 py-2 text-xs text-accent hover:bg-accent/10 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" /> <FrenchText text={"Send Quote"} /> </button>
                  )}
                </div>

                {/* Product card */}
                {(selected.product_name || selected.designer_name) && (
                  <div className="mt-4 flex items-center gap-3 rounded-lg border border-border bg-background/50 p-3">
                    <Package className="h-4 w-4 text-accent" />
                    <div className="flex-1 text-sm">
                      <div className="font-heading">{selected.product_name || "Unnamed product"}</div>
                      {selected.designer_name && <div className="text-xs text-muted-foreground">{selected.designer_name}</div>}
                    </div>
                    {selected.product_slug && (
                      <a
                        href={`/designers/${(selected.designer_name || "").toLowerCase().replace(/\s+/g, "-")}/${selected.product_slug}`}
                        target="_blank" rel="noreferrer"
                        className="flex items-center gap-1 text-xs text-accent hover:underline"
                      > <FrenchText text={"View"} /> <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}

                {/* Message */}
                <div className="mt-4">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground"><FrenchText text={"Message"} /></div>
                  <div className="mt-1 whitespace-pre-wrap rounded-lg border border-border bg-background/50 p-3 text-sm">
                    {deduplicateInquiryFinish(selected.message)}
                  </div>
                </div>

                {/* Draft quote panel */}
                <div className="mt-5 rounded-xl border border-accent/40 bg-accent/5 p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-heading">
                    <FileText className="h-4 w-4 text-accent" /> <FrenchText text={"Draft quote"} /> </div>
                  {selected.linked_quote_id ? (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-muted-foreground"><FrenchText text={"A draft quote already exists."} /></span>
                      <button
                        onClick={() => navigate(`/trade/quotes/${selected.linked_quote_id}`)}
                        className="flex items-center gap-1 rounded-md border border-accent/40 px-3 py-1.5 text-xs text-accent hover:bg-accent/10"
                      > <FrenchText text={"Open quote"} /> <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2 text-sm">
                        <label className="flex items-center gap-1.5">
                          <input type="radio" name="qk" checked={quoteKind === "public"} onChange={() => setQuoteKind("public")} /> <FrenchText text={"Public (MSRP)"} /> </label>
                        <label className="flex items-center gap-1.5">
                          <input type="radio" name="qk" checked={quoteKind === "trade"} onChange={() => setQuoteKind("trade")} /> <FrenchText text={"Trade"} /> </label>
                      </div>
                      <button
                        disabled={draftQuote.isPending}
                        onClick={() => draftQuote.mutate({ inquiryId: selected.id, kind: quoteKind })}
                        className="rounded-md bg-accent px-3 py-1.5 text-xs font-heading text-accent-foreground hover:opacity-90 disabled:opacity-50"
                      >
                        {draftQuote.isPending ? frenchCopy("Creating…") : frenchCopy("Generate draft quote")}
                      </button>
                      {!selected.product_id && (
                        <span className="text-xs text-muted-foreground"> <FrenchText text={"No product linked — line items will be empty; add them in the quote page."} /> </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Notes */}
                <div className="mt-5">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground"><FrenchText text={"Admin notes"} /></div>
                  <textarea
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    onBlur={() => {
                      if (notesDraft !== (selected.admin_notes || "")) {
                        updateInquiry.mutate({ id: selected.id, patch: { admin_notes: notesDraft } });
                      }
                    }}
                    rows={3}
                    className="mt-1 w-full rounded-lg border border-border bg-background/50 px-3 py-2 text-sm focus:outline-hidden focus:ring-1 focus:ring-accent"
                    placeholder={frenchCopy("Internal notes about this inquiry…")}
                  />
                </div>

                {/* Ownership */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/40 px-3 py-2 text-xs">
                  <div>
                    {selected.assigned_admin_id ? (
                      <span className="text-foreground"> <FrenchText text={"Handled by"} /> <span className="font-medium">{handlerName(selected.assigned_admin_id)}</span>
                        {selected.assigned_at ? frenchTemplate(" · picked up __MA_VALUE_0__", [timeAgo(selected.assigned_at)]) : ""}
                      </span>
                    ) : (
                      <span className="text-amber-500"><FrenchText text={"Unassigned — nobody has picked this up yet"} /></span>
                    )}
                    {selected.status_changed_at && (
                      <span className="ml-2 text-muted-foreground"> <FrenchText text={"· stage &ldquo;"} />{stageLabel(selected.status)}<FrenchText text={"&rdquo; set"} /> {timeAgo(selected.status_changed_at)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {selected.assigned_admin_id !== user.id && (
                      <button
                        onClick={() => updateInquiry.mutate({ id: selected.id, patch: {
                          assigned_admin_id: user.id,
                          assigned_at: new Date().toISOString(),
                          ...(selected.status === "new" ? { status: "in_review" } : {}),
                        } })}
                        className="rounded-md bg-accent px-3 py-1.5 text-xs text-accent-foreground hover:opacity-90"
                      >
                        {selected.assigned_admin_id ? frenchCopy("Take over") : frenchCopy("I'll handle this")}
                      </button>
                    )}
                    {selected.assigned_admin_id && (
                      <button
                        onClick={() => updateInquiry.mutate({ id: selected.id, patch: { assigned_admin_id: null, assigned_at: null } })}
                        className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted/40"
                      > <FrenchText text={"Release"} /> </button>
                    )}
                  </div>
                </div>

                {/* Status actions */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 text-xs text-muted-foreground"> <FrenchText text={"Status"} /> <select
                      aria-label={frenchCopy("Inquiry status")}
                      value={selected.status}
                      onChange={(e) => updateInquiry.mutate({ id: selected.id, patch: { status: e.target.value } })}
                      className="rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground"
                    >
                      {(selected.source === "room_consultation"
                        ? ["new", "in_review", "resolved", "closed", "rejected"]
                        : STATUS_OPTIONS.filter((o) => o.key !== "all").map((o) => o.key)
                      ).map((k) => (
                        <option key={k} value={k}>{stageLabel(k)}</option>
                      ))}
                    </select>
                  </label>
                  {selected.status !== "in_review" && selected.status === "new" && (
                    <button
                      onClick={() => updateInquiry.mutate({ id: selected.id, patch: { status: "in_review" } })}
                      className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted/40"
                    > <FrenchText text={"Mark in review"} /> </button>
                  )}
                  {selected.linked_quote_id && selected.status !== "ready_to_send" && selected.status !== "sent" && (
                    <button
                      onClick={() => updateInquiry.mutate({ id: selected.id, patch: { status: "ready_to_send" } })}
                      className="flex items-center gap-1 rounded-md bg-emerald-600/90 px-3 py-1.5 text-xs text-white hover:bg-emerald-600"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> <FrenchText text={"Mark ready to send"} /> </button>
                  )}
                  {selected.status !== "rejected" && (
                    <button
                      onClick={() => updateInquiry.mutate({ id: selected.id, patch: { status: "rejected" } })}
                      className="flex items-center gap-1 rounded-md border border-destructive/40 px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10"
                    >
                      <X className="h-3.5 w-3.5" /> <FrenchText text={"Reject"} /> </button>
                  )}
                  {selected.status === "ready_to_send" && (
                    <button
                      onClick={() => updateInquiry.mutate({ id: selected.id, patch: { status: "sent" } })}
                      className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted/40"
                    > <FrenchText text={"Mark sent"} /> </button>
                  )}
                  <button
                    disabled={deleteInquiry.isPending}
                    onClick={() => {
                      if (window.confirm(`Permanently delete this inquiry from ${selected.name}?`)) {
                        deleteInquiry.mutate([selected.id]);
                      }
                    }}
                    className="ml-auto flex items-center gap-1 rounded-md border border-destructive/40 px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> <FrenchText text={"Delete"} /> </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <InquiryReplyDialog inquiry={replyInquiry} onClose={() => setReplyInquiry(null)} />
    </div>
  );
}
