import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { UkCrnField, isUkCountry } from "@/components/trade/UkCrnField";
import { useEffect, useState, useCallback, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { Plus, Search, Trash2, Star, Building2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useStudio } from "@/hooks/useStudio";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import ClientDocumentsSection from "@/components/trade/ClientDocumentsSection";
import { useTradePriceMode } from "@/components/trade/TradePriceToggle";
import { useClientTierUpgrades, tierUpgradeLabel } from "@/hooks/useClientTierUpgrades";
import { Link } from "@/lib/router-compat";
import { SHIPPING_COUNTRIES } from "@/lib/shippingDestination";
import { clientLocationDetails, currencyForClientCountry as currencyForCountry } from "@/lib/clientLocation";

type ClientType = "company" | "studio" | "individual";

type Client = {
  id: string;
  studio_id: string;
  created_by: string;
  name: string;
  type: ClientType;
  website: string | null;
  tax_id: string | null;
  company_registration_number?: string | null;
  default_currency: string | null;
  ip_detected_country?: string | null;
  ip_detected_currency?: string | null;
  ip_detected_at?: string | null;
  billing_address_line1: string | null;
  billing_address_line2: string | null;
  billing_city: string | null;
  billing_region: string | null;
  billing_postal_code: string | null;
  billing_country: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  onboarding_details?: Record<string, string | boolean | null> | null;
  onboarding_synced_at?: string | null;
  onboarding_account_id?: string | null;
};

type Contact = {
  id: string;
  client_id: string;
  first_name: string;
  last_name: string;
  role_title: string | null;
  email: string | null;
  phone: string | null;
  is_primary: boolean;
  notes: string | null;
};

const emptyClient = (studio_id: string, user_id: string): Partial<Client> => ({
  studio_id, created_by: user_id, name: "", type: "company",
  website: "", tax_id: "", default_currency: "",
  billing_address_line1: "", billing_address_line2: "", billing_city: "",
  billing_region: "", billing_postal_code: "", billing_country: "", notes: "",
});

const emptyContact = (client_id: string): Partial<Contact> => ({
  client_id, first_name: "", last_name: "", role_title: "",
  email: "", phone: "", is_primary: false, notes: "",
});

// --- Draft autosave -------------------------------------------------------
// The preview environment can hard-refresh mid-edit (deploys, chunk reloads).
// Persist the open dialog's content to sessionStorage so nothing is lost.
type ClientDraft = {
  editing: Partial<Client>;
  contacts: Partial<Contact>[];
  currencyManuallyEdited: boolean;
};

const draftKey = (id?: string) => `ma_client_draft_${id || "new"}`;

function saveDraft(id: string | undefined, draft: ClientDraft) {
  try { sessionStorage.setItem(draftKey(id), JSON.stringify(draft)); } catch { /* noop */ }
}

function loadDraft(id: string | undefined): ClientDraft | null {
  try {
    const raw = sessionStorage.getItem(draftKey(id));
    return raw ? (JSON.parse(raw) as ClientDraft) : null;
  } catch { return null; }
}

function clearDraft(id: string | undefined) {
  try { sessionStorage.removeItem(draftKey(id)); } catch { /* noop */ }
}

export default function TradeClients() {
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const { currentStudio, canEdit } = useStudio();
  const { toast } = useToast();
  const { showTradePrice } = useTradePriceMode();
  const { flags: upgradeFlags } = useClientTierUpgrades(currentStudio?.id);
  const isClientMode = !showTradePrice;

  const [projectsByClient, setProjectsByClient] = useState<Record<string, { id: string; name: string }>>({});

  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<Client[]>([]);
  const [ipCountryByClient, setIpCountryByClient] = useState<Record<string, string>>({});
  const [contactsByClient, setContactsByClient] = useState<Record<string, Contact[]>>({});
  const [docCountsByClient, setDocCountsByClient] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Partial<Client> | null>(null);
  const [editingContacts, setEditingContacts] = useState<Partial<Contact>[]>([]);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Client | null>(null);
  const [attemptedSave, setAttemptedSave] = useState(false);
  const [currencyManuallyEdited, setCurrencyManuallyEdited] = useState(false);

  // ---------- Validation ----------
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  // Allow digits, spaces, +, -, (), min 6 digits
  const PHONE_RE = /^[+()\-\s\d]{6,}$/;

  const clientErrors = useMemo(() => {
    const errs: { name?: string; website?: string; default_currency?: string } = {};
    if (!editing) return errs;
    if (!editing.name?.trim()) errs.name = "Name is required.";
    else if (editing.name.trim().length > 120) errs.name = "Keep under 120 characters.";
    if (editing.website && editing.website.trim()) {
      try { new URL(editing.website.trim().startsWith("http") ? editing.website.trim() : `https://${editing.website.trim()}`); }
      catch { errs.website = "Enter a valid URL."; }
    }
    if (editing.default_currency && !/^[A-Z]{3}$/.test(editing.default_currency.trim()))
      errs.default_currency = "Use a 3-letter code (e.g. EUR).";
    return errs;
  }, [editing]);

  const contactErrors = useMemo(() => {
    return editingContacts.map((ct) => {
      const errs: { name?: string; email?: string; phone?: string } = {};
      const hasAny = !!(ct.first_name?.trim() || ct.last_name?.trim() || ct.email?.trim() || ct.phone?.trim() || ct.role_title?.trim());
      if (hasAny && !ct.first_name?.trim() && !ct.last_name?.trim())
        errs.name = "Add a first or last name.";
      if (ct.email && ct.email.trim() && !EMAIL_RE.test(ct.email.trim()))
        errs.email = "Enter a valid email.";
      if (ct.phone && ct.phone.trim() && !PHONE_RE.test(ct.phone.trim()))
        errs.phone = "Enter a valid phone number.";
      return errs;
    });
  }, [editingContacts]);

  const hasErrors = useMemo(() => {
    return Object.keys(clientErrors).length > 0
      || contactErrors.some((e) => Object.keys(e).length > 0);
  }, [clientErrors, contactErrors]);

  const refresh = useCallback(async () => {
    if (!currentStudio) { setClients([]); setContactsByClient({}); setLoading(false); return; }
    setLoading(true);
    const { data: cls, error } = await supabase
      .from("clients" as any)
      .select("*")
      .eq("studio_id", currentStudio.id)
      .order("name");
    if (error) {
      toast({ title: frenchCopy("Failed to load clients"), description: error.message, variant: "destructive" });
      setLoading(false); return;
    }
    const list = (cls || []) as unknown as Client[];
    setClients(list);
    setIpCountryByClient({});
    // Only geo-header events contain actual IP detection. Download countries
    // and browser caches may be submitted/manual countries, not IP evidence.
    const accountIds = list.flatMap((client) => client.onboarding_account_id ? [client.onboarding_account_id] : []);
    if (accountIds.length) {
      const accounts = await supabase.from("trade_accounts").select("id, user_id").in("id", accountIds);
      const userIds = (accounts.data || []).flatMap((account) => account.user_id ? [account.user_id] : []);
      if (userIds.length) {
        const events = await supabase.from("magazine_badge_events")
          .select("user_id, country, created_at")
          .in("user_id", userIds).not("country", "is", null).neq("country", "")
          .order("created_at", { ascending: false }).limit(1000);
        const latestCountry = new Map<string, string>();
        for (const event of events.data || []) {
          if (event.user_id && event.country?.trim() && !latestCountry.has(event.user_id)) {
            latestCountry.set(event.user_id, event.country.trim());
          }
        }
        const locations: Record<string, string> = {};
        for (const client of list) {
          const account = accounts.data?.find((item) => item.id === client.onboarding_account_id);
          const country = account?.user_id ? latestCountry.get(account.user_id) : undefined;
          if (country) locations[client.id] = country;
        }
        setIpCountryByClient(locations);
      }
    }
    if (list.length) {
      const ids = list.map((c) => c.id);
      const { data: cts } = await supabase
        .from("client_contacts" as any)
        .select("*")
        .in("client_id", ids);
      const grouped: Record<string, Contact[]> = {};
      ((cts || []) as unknown as Contact[]).forEach((c) => {
        (grouped[c.client_id] ||= []).push(c);
      });
      // primary first
      Object.values(grouped).forEach((arr) =>
        arr.sort((a, b) => Number(b.is_primary) - Number(a.is_primary))
      );
      setContactsByClient(grouped);

      const { data: docs } = await supabase
        .from("client_documents" as any)
        .select("client_id")
        .in("client_id", ids);
      const counts: Record<string, number> = {};
      ((docs || []) as unknown as { client_id: string }[]).forEach((d) => {
        counts[d.client_id] = (counts[d.client_id] || 0) + 1;
      });
      setDocCountsByClient(counts);
    } else {
      setContactsByClient({});
      setDocCountsByClient({});
    }
    // Map each client to their active assigned project (client_id link, name fallback).
    try {
      let projs: any[] | null = null;
      const full = await supabase
        .from("projects" as any)
        .select("id, name, client_id, client_name")
        .eq("studio_id", currentStudio.id);
      if (full.error) {
        const fallback = await supabase
          .from("projects" as any)
          .select("id, name, client_name")
          .eq("studio_id", currentStudio.id);
        projs = fallback.data as any[] | null;
      } else {
        projs = full.data as any[] | null;
      }
      const map: Record<string, { id: string; name: string }> = {};
      (projs || []).forEach((p: any) => {
        const key =
          (p.client_id && list.find((c) => c.id === p.client_id)?.id) ||
          (p.client_name &&
            list.find((c) => c.name.trim().toLowerCase() === String(p.client_name).trim().toLowerCase())?.id);
        if (key && !map[key]) map[key] = { id: p.id, name: p.name };
      });
      setProjectsByClient(map);
    } catch {
      setProjectsByClient({});
    }

    setLoading(false);
  }, [currentStudio, toast]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const onDetected = () => { void refresh(); };
    window.addEventListener('client-ip-currency-saved', onDetected);
    return () => window.removeEventListener('client-ip-currency-saved', onDetected);
  }, [refresh]);

  // Auto-open edit dialog when navigated with ?edit=<clientId>
  const [autoEditedFor, setAutoEditedFor] = useState<string | null>(null);
  useEffect(() => {
    if (loading || !clients.length) return;
    const params = new URLSearchParams(window.location.search);
    const editId = params.get("edit");
    if (!editId || autoEditedFor === editId) return;
    const found = clients.find((c) => c.id === editId);
    if (found) {
      const draft = loadDraft(found.id);
      if (draft) {
        setEditing(draft.editing);
        setEditingContacts(draft.contacts);
        setCurrencyManuallyEdited(draft.currencyManuallyEdited);
        setDraftRestored(true);
      } else {
        setEditing({ ...found });
        setEditingContacts((contactsByClient[found.id] || []).map((ct) => ({ ...ct })));
        setCurrencyManuallyEdited(Boolean(found.default_currency));
      }
      setAutoEditedFor(editId);
    }
  }, [loading, clients, contactsByClient, autoEditedFor]);

  // Autosave the open dialog as a draft (debounced) so a preview refresh
  // never wipes in-progress input.
  const [draftRestored, setDraftRestored] = useState(false);
  useEffect(() => {
    if (!editing) return;
    const t = setTimeout(() => {
      saveDraft(editing.id, { editing, contacts: editingContacts, currencyManuallyEdited });
    }, 400);
    return () => clearTimeout(t);
  }, [editing, editingContacts, currencyManuallyEdited]);


  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => {
      if (c.name.toLowerCase().includes(q)) return true;
      const cts = contactsByClient[c.id] || [];
      return cts.some((ct) =>
        `${ct.first_name} ${ct.last_name} ${ct.email ?? ""}`.toLowerCase().includes(q)
      );
    });
  }, [clients, contactsByClient, search]);

  const openNew = () => {
    if (!user || !currentStudio) return;
    const draft = loadDraft(undefined);
    setAttemptedSave(false);
    if (draft) {
      setEditing(draft.editing);
      setEditingContacts(draft.contacts);
      setCurrencyManuallyEdited(draft.currencyManuallyEdited);
      setDraftRestored(true);
    } else {
      setCurrencyManuallyEdited(false);
      setEditing(emptyClient(currentStudio.id, user.id));
      setEditingContacts([emptyContact("")]);
      setDraftRestored(false);
    }
  };

  const openEdit = (c: Client) => {
    const draft = loadDraft(c.id);
    setAttemptedSave(false);
    if (draft) {
      setEditing(draft.editing);
      setEditingContacts(draft.contacts);
      setCurrencyManuallyEdited(draft.currencyManuallyEdited);
      setDraftRestored(true);
    } else {
      setCurrencyManuallyEdited(Boolean(c.default_currency));
      setEditing({ ...c });
      setEditingContacts((contactsByClient[c.id] || []).map((ct) => ({ ...ct })));
      setDraftRestored(false);
    }
  };

  const closeEdit = () => {
    // Intentional close (Cancel/X) discards the draft; an unexpected page
    // reload skips this and the draft is restored on next open.
    clearDraft(editing?.id);
    setEditing(null);
    setEditingContacts([]);
    setAttemptedSave(false);
    setCurrencyManuallyEdited(false);
    setDraftRestored(false);
  };

  const addContactRow = () => setEditingContacts((arr) => [...arr, emptyContact(editing?.id || "")]);
  const removeContactRow = (i: number) =>
    setEditingContacts((arr) => arr.filter((_, idx) => idx !== i));
  const updateContact = (i: number, patch: Partial<Contact>) =>
    setEditingContacts((arr) => arr.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));
  const setPrimary = (i: number) =>
    setEditingContacts((arr) => arr.map((c, idx) => ({ ...c, is_primary: idx === i })));

  const handleSave = async () => {
    if (!editing || !user || !currentStudio) return;
    setAttemptedSave(true);
    if (hasErrors) {
      toast({ title: frenchCopy("Please fix the highlighted fields."), variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        studio_id: currentStudio.id,
        created_by: editing.created_by || user.id,
        name: (editing.name ?? "").trim(),
        type: (editing.type || "company") as ClientType,
        website: editing.website || null,
        tax_id: editing.tax_id || null,
        company_registration_number: editing.company_registration_number?.trim() || null,
        default_currency:
          editing.default_currency || currencyForCountry(editing.billing_country) || null,
        billing_address_line1: editing.billing_address_line1 || null,
        billing_address_line2: editing.billing_address_line2 || null,
        billing_city: editing.billing_city || null,
        billing_region: editing.billing_region || null,
        billing_postal_code: editing.billing_postal_code || null,
        billing_country: editing.billing_country || null,
        notes: editing.notes || null,
      };

      let clientId = editing.id;
      if (clientId) {
        const { error } = await supabase.from("clients" as any).update(payload).eq("id", clientId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("clients" as any).insert(payload).select("id").single();
        if (error) throw error;
        clientId = (data as any).id;
      }

      // Sync contacts: delete removed, upsert remaining
      const existing = contactsByClient[clientId!] || [];
      const keptIds = new Set(editingContacts.map((c) => c.id).filter(Boolean) as string[]);
      const toDelete = existing.filter((c) => !keptIds.has(c.id)).map((c) => c.id);
      if (toDelete.length) {
        await supabase.from("client_contacts" as any).delete().in("id", toDelete);
      }

      // Ensure at most one primary; if none flagged, mark first one if any
      let contacts = editingContacts.filter(
        (c) => (c.first_name?.trim() || c.last_name?.trim() || c.email?.trim() || c.phone?.trim())
      );
      if (contacts.length && !contacts.some((c) => c.is_primary)) {
        contacts = contacts.map((c, i) => ({ ...c, is_primary: i === 0 }));
      }

      // Two-pass to satisfy unique-primary index: clear primaries first then write.
      if (clientId) {
        await supabase.from("client_contacts" as any)
          .update({ is_primary: false }).eq("client_id", clientId);
      }

      for (const ct of contacts) {
        const ctPayload = {
          client_id: clientId!,
          first_name: ct.first_name || "",
          last_name: ct.last_name || "",
          role_title: ct.role_title || null,
          email: ct.email || null,
          phone: ct.phone || null,
          is_primary: !!ct.is_primary,
          notes: ct.notes || null,
        };
        if (ct.id) {
          const { error } = await supabase.from("client_contacts" as any)
            .update(ctPayload).eq("id", ct.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("client_contacts" as any).insert(ctPayload);
          if (error) throw error;
        }
      }

      toast({ title: editing.id ? "Client updated" : "Client created" });
      closeEdit();
      await refresh();
    } catch (e: any) {
      toast({ title: frenchCopy("Save failed"), description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    const { error } = await supabase.from("clients" as any).delete().eq("id", confirmDelete.id);
    if (error) {
      toast({ title: frenchCopy("Delete failed"), description: error.message, variant: "destructive" });
    } else {
      toast({ title: frenchCopy("Client deleted") });
      setConfirmDelete(null);
      await refresh();
    }
  };

  if (!currentStudio) {
    return (
      <div className="px-4 md:px-12 py-12">
        <Card className="p-8 text-center">
          <p className="font-body text-muted-foreground">
            <FrenchText text={"Select or create a studio to manage shared clients."} /></p>
        </Card>
      </div>
    );
  }

  // Global privacy mask: in Client View the directory is fully hidden.
  if (isClientMode) {
    return (
      <div className="px-4 md:px-12 py-8 md:py-12 max-w-6xl mx-auto">
        <Helmet>
          <title>Clients — {currentStudio.name}</title>
          <meta name="description" content="Shared clients address book for your studio" />
        </Helmet>
        <div className="flex items-center justify-center min-h-[60vh]">
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-muted-foreground text-center">
            <FrenchText text={"Private studio directory component is securely masked."} /></p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 md:px-12 py-8 md:py-12 max-w-6xl mx-auto">
      <Helmet>
        <title>Clients — {currentStudio.name}</title>
        <meta name="description" content="Shared clients address book for your studio" />
      </Helmet>

      <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
        <div>
          <h1 className="font-display font-light text-3xl md:text-5xl text-foreground tracking-tight">
            <FrenchText text={"Client Management"} /></h1>
          <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-muted-foreground mt-3">
            <FrenchText text={"Studio Directory // Client & Budget Registry"} /></p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openNew}
            className="font-body text-[11px] uppercase tracking-[0.25em] text-foreground hover:text-muted-foreground transition-colors whitespace-nowrap"
          >
            <FrenchText text={"[ + Add New Client Profile ]"} /></button>
        )}
      </header>

      <div className="relative mb-8">
        <Search className="h-4 w-4 absolute left-0 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={frenchCopy("Search clients or contacts…")}
          className="w-full bg-transparent border-0 border-b border-border/60 pl-7 pr-2 py-2 font-body text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-hidden focus:border-foreground transition-colors"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center border-t border-border/40">
          <Building2 className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
          <p className="font-body text-muted-foreground">
            {clients.length === 0 ? frenchCopy("No clients yet.") : frenchCopy("No clients match your search.")}
          </p>
          {canEdit && clients.length === 0 && (
            <button
              type="button"
              onClick={openNew}
              className="mt-6 font-body text-[11px] uppercase tracking-[0.25em] text-foreground hover:text-muted-foreground transition-colors"
            >
              <FrenchText text={"[ + Add New Client Profile ]"} /></button>
          )}
        </div>
      ) : (
        <div className="border-t border-border/40">
          {/* Column headers */}
          <div className="hidden md:grid md:grid-cols-[1.4fr_1.2fr_1fr_1fr_auto] gap-6 py-3 border-b border-border/40">
            <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground"><FrenchText text={"Client"} /></span>
            <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground"><FrenchText text={"Active Project"} /></span>
            <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground"><FrenchText text={"Markup Rule"} /></span>
            <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground"><FrenchText text={"Currency"} /></span>
            <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground text-right"><FrenchText text={"Triggers"} /></span>
          </div>
          {filtered.map((c) => {
            const project = projectsByClient[c.id];
            const location = clientLocationDetails(c, ipCountryByClient[c.id]);
            return (
              <div
                key={c.id}
                className="grid gap-2 md:gap-6 md:grid-cols-[1.4fr_1.2fr_1fr_1fr_auto] md:items-baseline py-6 border-b border-border/30"
                data-testid="client-profile-row"
              >
                {/* Client name */}
                <div className="min-w-0">
                  <span className="font-display text-lg text-foreground leading-snug">{c.name}</span>
                  {c.type !== "company" && (
                    <span className="ml-2 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground align-middle">
                      {c.type}
                    </span>
                  )}
                  {location.country && <p className="mt-1 font-body text-xs text-muted-foreground">{location.country}</p>}
                  {!isClientMode && upgradeFlags[c.id] && (
                    <span className="ml-2 inline-flex items-center whitespace-nowrap rounded-full border border-accent/40 bg-accent/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-accent align-middle">
                      {tierUpgradeLabel(upgradeFlags[c.id])}
                    </span>
                  )}
                </div>

                {/* Active assigned project */}
                <div className="min-w-0">
                  {project ? (
                    <Link
                      to={`/trade/projects/${project.id}`}
                      className="font-body text-sm text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground transition-colors"
                    >
                      {project.name}
                    </Link>
                  ) : (
                    <span className="font-body text-sm text-muted-foreground/60">—</span>
                  )}
                </div>

                {/* Financial markup rule */}
                <div className="min-w-0">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    <FrenchText text={"Net Cost Pass-Through"} /></span>
                </div>

                {/* Base operating currency */}
                <div className="min-w-0 space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground">
                    {location.currency || "—"}
                  </span>
                  {!c.default_currency && location.countryCurrency && <p className="font-body text-xs text-muted-foreground"><FrenchText text={"Country-based"} /></p>}
                  {location.ipCurrency && <p className="font-body text-xs text-muted-foreground"><FrenchText text={"IP-detected: "} />{location.ipCurrency}</p>}
                </div>

                {/* Operational triggers */}
                {canEdit && (
                  <div className="flex items-center gap-5 md:justify-end">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(c)}
                      className="font-body text-[10px] uppercase tracking-[0.2em] text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
                    >
                      <FrenchText text={"[ Delete Studio ]"} /></button>
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="font-body text-[10px] uppercase tracking-[0.2em] text-foreground hover:text-muted-foreground transition-colors whitespace-nowrap"
                    >
                      <FrenchText text={"[ View Account Sheet ]"} /></button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && closeEdit()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? frenchCopy("Edit client") : frenchCopy("New client")}</DialogTitle>
            <DialogDescription>
              <FrenchText text={"Visible to all members of "} />{currentStudio.name}<FrenchText text={". Your changes are auto-saved as a draft while you type."} /></DialogDescription>
            {draftRestored && (
              <p className="text-xs text-amber-600 mt-1">
                <FrenchText text={"Draft restored — your previously entered details were recovered."} /></p>
            )}
          </DialogHeader>

          {editing && (
            <div className="space-y-6">
              {editing.id && (() => {
                const location = clientLocationDetails(editing, ipCountryByClient[editing.id]);
                return (
                  <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-b border-border pb-4 text-sm font-body" data-testid="client-location-details">
                    <div><dt className="text-muted-foreground"><FrenchText text={"Country"} /></dt><dd>{location.country || frenchCopy("Not available")}</dd></div>
                    <div><dt className="text-muted-foreground"><FrenchText text={"Country-based currency"} /></dt><dd>{location.countryCurrency || frenchCopy("Not available")}</dd></div>
                    <div><dt className="text-muted-foreground"><FrenchText text={"IP-detected currency"} /></dt><dd>{location.ipCurrency || frenchCopy("Not available")}</dd>{location.ipCountry && <dd className="text-xs text-muted-foreground">{location.ipCountry}</dd>}</div>
                  </dl>
                );
              })()}
              <section className="space-y-3">
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <Label><FrenchText text={"Name *"} /></Label>
                    <Input
                      value={editing.name || ""}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      placeholder={frenchCopy("Studio Volpe")}
                      aria-invalid={attemptedSave && !!clientErrors.name}
                      className={attemptedSave && clientErrors.name ? "border-destructive" : ""}
                    />
                    {attemptedSave && clientErrors.name && (
                      <p className="text-xs text-destructive mt-1">{clientErrors.name}</p>
                    )}
                  </div>
                  <div>
                    <Label><FrenchText text={"Type"} /></Label>
                    <Select
                      value={editing.type || "company"}
                      onValueChange={(v) => setEditing({ ...editing, type: v as ClientType })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="company"><FrenchText text={"Company"} /></SelectItem>
                        <SelectItem value="studio"><FrenchText text={"Studio"} /></SelectItem>
                        <SelectItem value="individual"><FrenchText text={"Individual"} /></SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label><FrenchText text={"Website"} /></Label>
                    <Input
                      value={editing.website || ""}
                      onChange={(e) => setEditing({ ...editing, website: e.target.value })}
                      placeholder="https://…"
                      aria-invalid={attemptedSave && !!clientErrors.website}
                      className={attemptedSave && clientErrors.website ? "border-destructive" : ""}
                    />
                    {attemptedSave && clientErrors.website && (
                      <p className="text-xs text-destructive mt-1">{clientErrors.website}</p>
                    )}
                  </div>
                  <div>
                    <Label><FrenchText text={"Default currency"} /></Label>
                    <Input
                      value={editing.default_currency || ""}
                      onChange={(e) => {
                        setCurrencyManuallyEdited(true);
                        setEditing({ ...editing, default_currency: e.target.value.toUpperCase() });
                      }}
                      placeholder={frenchCopy("EUR")}
                      maxLength={3}
                      aria-invalid={attemptedSave && !!clientErrors.default_currency}
                      className={attemptedSave && clientErrors.default_currency ? "border-destructive" : ""}
                    />
                    {attemptedSave && clientErrors.default_currency && (
                      <p className="text-xs text-destructive mt-1">{clientErrors.default_currency}</p>
                    )}
                  </div>
                  <div className="md:col-span-2">
                    <Label><FrenchText text={"Tax ID / VAT"} /></Label>
                    <Input
                      value={editing.tax_id || ""}
                      onChange={(e) => setEditing({ ...editing, tax_id: e.target.value })}
                    />
                  </div>
                  {(isUkCountry(editing.billing_country) || editing.company_registration_number) && (
                    <UkCrnField
                      value={editing.company_registration_number || ""}
                      companyName={editing.name || ""}
                      onChange={(v) => setEditing({ ...editing, company_registration_number: v })}
                    />
                  )}
                </div>
              </section>

              <section className="space-y-3">
                <h4 className="font-body text-sm uppercase tracking-wider text-muted-foreground">
                  <FrenchText text={"Billing address"} /></h4>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <Label><FrenchText text={"Address line 1"} /></Label>
                    <Input
                      value={editing.billing_address_line1 || ""}
                      onChange={(e) => setEditing({ ...editing, billing_address_line1: e.target.value })}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label><FrenchText text={"Address line 2"} /></Label>
                    <Input
                      value={editing.billing_address_line2 || ""}
                      onChange={(e) => setEditing({ ...editing, billing_address_line2: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label><FrenchText text={"City"} /></Label>
                    <Input
                      value={editing.billing_city || ""}
                      onChange={(e) => setEditing({ ...editing, billing_city: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label><FrenchText text={"Region / State"} /></Label>
                    <Input
                      value={editing.billing_region || ""}
                      onChange={(e) => setEditing({ ...editing, billing_region: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label><FrenchText text={"Postal code"} /></Label>
                    <Input
                      value={editing.billing_postal_code || ""}
                      onChange={(e) => setEditing({ ...editing, billing_postal_code: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label><FrenchText text={"Country"} /></Label>
                    <Select
                      value={editing.billing_country || undefined}
                      onValueChange={(country) => {
                        const suggestedCurrency = currencyForCountry(country);
                        setEditing((current) => current ? {
                          ...current,
                          billing_country: country,
                          default_currency: currencyManuallyEdited
                            ? current.default_currency
                            : suggestedCurrency ?? current.default_currency,
                        } : current);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={frenchCopy("Select country")} />
                      </SelectTrigger>
                      <SelectContent>
                        {SHIPPING_COUNTRIES.map((country) => (
                          <SelectItem key={country.iso} value={country.name}>
                            {country.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-body text-sm uppercase tracking-wider text-muted-foreground">
                    <FrenchText text={"Contacts"} /></h4>
                  <Button type="button" variant="outline" size="sm" onClick={addContactRow}>
                    <Plus className="h-3 w-3 mr-1" /> <FrenchText text={" Add contact"} /></Button>
                </div>

                {editingContacts.length === 0 && (
                  <p className="text-sm font-body text-muted-foreground"><FrenchText text={"No contacts yet."} /></p>
                )}

                {editingContacts.map((ct, i) => (
                  <div key={ct.id || i} className="border border-border rounded-lg p-3 space-y-3 relative">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setPrimary(i)}
                        className={`flex items-center gap-1.5 text-xs font-body ${
                          ct.is_primary ? "text-primary" : "text-muted-foreground hover:text-foreground"
                        }`}
                        title={frenchCopy("Mark as primary contact")}
                      >
                        <Star className={`h-3.5 w-3.5 ${ct.is_primary ? "fill-current" : ""}`} />
                        {ct.is_primary ? frenchCopy("Primary contact") : frenchCopy("Make primary")}
                      </button>
                      <Button
                        type="button" size="icon" variant="ghost"
                        onClick={() => removeContactRow(i)} aria-label={frenchCopy("Remove contact")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <Label className="text-xs"><FrenchText text={"First name"} /></Label>
                        <Input value={ct.first_name || ""}
                          aria-invalid={attemptedSave && !!contactErrors[i]?.name}
                          className={attemptedSave && contactErrors[i]?.name ? "border-destructive" : ""}
                          onChange={(e) => updateContact(i, { first_name: e.target.value })} />
                      </div>
                      <div>
                        <Label className="text-xs"><FrenchText text={"Last name"} /></Label>
                        <Input value={ct.last_name || ""}
                          aria-invalid={attemptedSave && !!contactErrors[i]?.name}
                          className={attemptedSave && contactErrors[i]?.name ? "border-destructive" : ""}
                          onChange={(e) => updateContact(i, { last_name: e.target.value })} />
                      </div>
                      {attemptedSave && contactErrors[i]?.name && (
                        <p className="md:col-span-2 -mt-2 text-xs text-destructive">{contactErrors[i].name}</p>
                      )}
                      <div className="md:col-span-2">
                        <Label className="text-xs"><FrenchText text={"Role / Title"} /></Label>
                        <Input value={ct.role_title || ""}
                          onChange={(e) => updateContact(i, { role_title: e.target.value })}
                          placeholder={frenchCopy("Project Manager")} />
                      </div>
                      <div>
                        <Label className="text-xs"><FrenchText text={"Email"} /></Label>
                        <Input type="email" value={ct.email || ""}
                          aria-invalid={attemptedSave && !!contactErrors[i]?.email}
                          className={attemptedSave && contactErrors[i]?.email ? "border-destructive" : ""}
                          onChange={(e) => updateContact(i, { email: e.target.value })} />
                        {attemptedSave && contactErrors[i]?.email && (
                          <p className="text-xs text-destructive mt-1">{contactErrors[i].email}</p>
                        )}
                      </div>
                      <div>
                        <Label className="text-xs"><FrenchText text={"Phone"} /></Label>
                        <Input type="tel" value={ct.phone || ""}
                          aria-invalid={attemptedSave && !!contactErrors[i]?.phone}
                          className={attemptedSave && contactErrors[i]?.phone ? "border-destructive" : ""}
                          onChange={(e) => updateContact(i, { phone: e.target.value })} />
                        {attemptedSave && contactErrors[i]?.phone && (
                          <p className="text-xs text-destructive mt-1">{contactErrors[i].phone}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </section>

              {editing.id && user && (
                <>
                {editing.onboarding_details && (
                  <section className="space-y-3">
                    <h4 className="font-body text-sm uppercase tracking-wider text-muted-foreground"><FrenchText text={"Trade onboarding"} /></h4>
                    <dl className="grid gap-3 md:grid-cols-2 text-sm font-body">
                      {Object.entries(editing.onboarding_details).map(([key, value]) => value === null ? null : (
                        <div key={key} className="min-w-0">
                          <dt className="text-muted-foreground capitalize">{key.replace(/_/g, " ")}</dt>
                          <dd className="whitespace-pre-wrap break-words">{typeof value === "boolean" ? (value ? frenchCopy("Yes") : frenchCopy("No")) : value}</dd>
                        </div>
                      ))}
                    </dl>
                    {editing.onboarding_synced_at && <p className="text-xs text-muted-foreground"><FrenchText text={"Last synced: "} />{new Date(editing.onboarding_synced_at).toLocaleString()}</p>}
                  </section>
                )}
                <ClientDocumentsSection
                  clientId={editing.id}
                  studioId={editing.studio_id || currentStudio.id}
                  userId={user.id}
                  canEdit={canEdit}
                />
                </>
              )}
              {!editing.id && (
                <section className="border border-dashed border-border rounded-lg p-3 text-xs text-muted-foreground font-body">
                  <FrenchText text={"Save the client first to attach documents (NDA, T&Cs, counterparty form…)."} /></section>
              )}

              <section>
                <Label><FrenchText text={"Notes"} /></Label>
                <Textarea
                  value={editing.notes || ""}
                  onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                  rows={3}
                  placeholder={frenchCopy("Preferences, billing instructions, key dates…")}
                />
              </section>
            </div>
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={closeEdit} disabled={saving}><FrenchText text={"Cancel"} /></Button>
            <Button onClick={handleSave} disabled={saving || (attemptedSave && hasErrors)}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editing?.id ? frenchCopy("Save changes") : frenchCopy("Create client")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle><FrenchText text={"Delete "} />{confirmDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              <FrenchText text={"This removes the client and all its contacts. Quotes and projects already linked will keep their saved client name but lose the live link."} /></AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel><FrenchText text={"Cancel"} /></AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              <FrenchText text={"Delete"} /></AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
