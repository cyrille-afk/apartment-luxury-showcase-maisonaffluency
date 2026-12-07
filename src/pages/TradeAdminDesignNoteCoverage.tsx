import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useMemo, useState } from "react";
import { Link, Navigate } from "@/lib/router-compat";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const db = supabase as any;
const FIELDS = ["form", "function", "texture", "colour"] as const;
type Src = { url?: string; evidence?: string };
const normSources = (v: any): Src[] => {
  const toUrl = (u: string) => (/^https?:\/\//.test(u) ? u : `https://${u.replace(/^\/+/, "")}`);
  if (typeof v === "string" && v.trim().startsWith("[")) { try { return normSources(JSON.parse(v)); } catch { /* fall through */ } }
  if (typeof v === "string") return v.split(/[;,\s]+/).filter((x) => x.includes(".")).map((u) => ({ url: toUrl(u) }));
  if (Array.isArray(v)) return v.flatMap((x) => typeof x === "string" ? normSources(x) : x?.url ? [{ url: toUrl(x.url), evidence: x.evidence ?? x.title }] : []);
  return [];
};
type Row = {
  pick_id: string; title: string; designer: string; fields: Record<string, boolean>;
  sources: Src[]; status: string;
};

export const isHomePageUrl = (u?: string) => {
  if (!u) return false;
  try { const x = new URL(u); return (x.pathname === "/" || x.pathname === "") && !x.search; } catch { return true; }
};

function SourceCell({ row, onSaved }: { row: Row; onSaved: () => void }) {
  const frenchCopy = useFrenchCopy();
  const [editing, setEditing] = useState<number | null>(null);
  const [val, setVal] = useState("");
  const [err, setErr] = useState("");
  const save = async (i: number) => {
    const url = val.trim();
    if (!/^https?:\/\//.test(url) || isHomePageUrl(url)) { setErr("Enter an exact product page URL"); return; }
    const next = row.sources.map((s, j) => (j === i ? { ...s, url } : s));
    const table = row.status === "published" ? "product_design_notes" : "design_note_research_drafts";
    const { error } = await db.from(table).update({ sources: table === "product_design_notes" ? JSON.stringify(next) : next }).eq("pick_id", row.pick_id);
    if (error) { setErr(error.message); return; }
    setEditing(null); setErr(""); onSaved();
  };
  return (
    <div className="space-y-1">
      {row.sources.filter((s) => s.url).map((s, i) => editing === i ? (
        <div key={i} className="flex gap-1">
          <Input autoFocus className="h-7 text-xs min-w-[260px]" value={val} onChange={(e) => setVal(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save(i)} placeholder={frenchCopy("https://maker.com/product/…")} />
          <Button size="sm" className="h-7" onClick={() => save(i)}><FrenchText text={"Save"} /></Button>
          <Button size="sm" variant="ghost" className="h-7" onClick={() => { setEditing(null); setErr(""); }}>✕</Button>
        </div>
      ) : (
        <div key={i} className="flex items-center gap-2">
          <a href={s.url} target="_blank" rel="noopener noreferrer" title={s.evidence}
            className="underline truncate max-w-[220px]">{s.url!.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a>
          {isHomePageUrl(s.url) && (
            <>
              <span className="text-[10px] uppercase tracking-wide border border-destructive text-destructive px-1"><FrenchText text={"Home page"} /></span>
              <button className="text-xs underline text-muted-foreground" onClick={() => { setEditing(i); setVal(s.url!); }}><FrenchText text={"Replace"} /></button>
            </>
          )}
        </div>
      ))}
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}

export default function TradeAdminDesignNoteCoverage() {
  const frenchCopy = useFrenchCopy();
  const { user, isAdmin, rolesLoaded } = useAuth();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "complete" | "partial" | "none" | "home" | `missing-${(typeof FIELDS)[number]}`>("all");
  const [sort, setSort] = useState<"most-missing" | "least-missing" | "title">("most-missing");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [pending, setPending] = useState<null | "draft" | "needs_review">(null);
  const enabled = !!user && isAdmin;

  const { data, isLoading } = useQuery({
    queryKey: ["design-note-coverage"], enabled,
    queryFn: async (): Promise<Row[]> => {
      const [notes, drafts, picks] = await Promise.all([
        db.from("product_design_notes").select("pick_id, form, function, texture, colour, sources"),
        db.from("design_note_research_drafts").select("pick_id, review_status, sources"),
        db.from("designer_curator_picks").select("id, title, is_hidden, designers(name)").limit(5000),
      ]);
      if (notes.error) throw notes.error;
      if (picks.error) throw picks.error;
      const noteMap = new Map<string, any>((notes.data ?? []).map((n: any) => [n.pick_id, n]));
      const draftMap = new Map<string, any>((drafts.data ?? []).map((d: any) => [d.pick_id, d]));
      return (picks.data ?? []).filter((p: any) => !p.is_hidden).map((p: any): Row => {
        const n = noteMap.get(p.id); const d = draftMap.get(p.id);
        return {
          pick_id: p.id, title: p.title, designer: p.designers?.name ?? "",
          fields: Object.fromEntries(FIELDS.map((f) => [f, !!n?.[f]?.trim?.()])),
          sources: normSources(n?.sources ?? d?.sources),
          status: n ? "published" : d?.review_status ?? "not started",
        };
      });
    },
  });

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const missingField = filter.startsWith("missing-") ? (filter.slice(8) as (typeof FIELDS)[number]) : null;
    return (data ?? []).filter((r) => {
      const c = FIELDS.filter((f) => r.fields[f]).length;
      if (filter === "complete" && c !== 4) return false;
      if (filter === "partial" && (c === 0 || c === 4)) return false;
      if (filter === "none" && c !== 0) return false;
      if (filter === "home" && !r.sources.some((x) => isHomePageUrl(x.url))) return false;
      if (missingField && r.fields[missingField]) return false;
      return !term || `${r.title} ${r.designer}`.toLowerCase().includes(term);
    }).sort((a, b) => {
      const ca = FIELDS.filter((f) => a.fields[f]).length, cb = FIELDS.filter((f) => b.fields[f]).length;
      const d = sort === "most-missing" ? ca - cb : sort === "least-missing" ? cb - ca : 0;
      return d || a.title.localeCompare(b.title);
    });
  }, [data, q, filter, sort]);

  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const changeFor = (r: Row, status: "draft" | "needs_review") => {
    if (r.status === "published") return "skipped — notes already published";
    if (r.status === "not started") return status === "draft" ? "added to workspace as draft" : "added to workspace as needs review";
    if (status === "draft" || r.status === status) return `no change — stays ${r.status}`;
    return `${r.status} → needs review`;
  };
  const bulk = async (status: "draft" | "needs_review") => {
    setPending(null);
    const targets = (data ?? []).filter((r) => sel.has(r.pick_id) && r.status !== "published");
    const skipped = sel.size - targets.length;
    if (!targets.length) { setMsg(`Nothing to update${skipped ? ` — ${skipped} already published` : ""}.`); return; }
    setBusy(true); setMsg("");
    const payload = targets.map((r) => ({ pick_id: r.pick_id, product_title: r.title, designer_name: r.designer, review_status: status, updated_by: user?.id }));
    const { error } = status === "draft"
      ? await db.from("design_note_research_drafts").upsert(payload, { onConflict: "pick_id", ignoreDuplicates: true })
      : await db.from("design_note_research_drafts").upsert(payload.map(({ product_title, designer_name, ...p }) => p), { onConflict: "pick_id" });
    setBusy(false);
    if (error) { setMsg(`Failed: ${error.message}`); return; }
    setMsg(`${status === "draft" ? "Assigned for research" : "Marked needs review"}: ${targets.length}${skipped ? ` (${skipped} published skipped)` : ""}${status === "draft" ? "; existing drafts kept their status" : ""}.`);
    setSel(new Set());
    qc.invalidateQueries({ queryKey: ["design-note-coverage"] });
  };

  if (rolesLoaded && (!user || !isAdmin)) return <Navigate to="/trade" replace />;

  const all = data ?? [];
  const count = (n: number) => all.filter((r) => FIELDS.filter((f) => r.fields[f]).length === n).length;
  const complete = count(4), none = count(0);

  return (
    <div className="max-w-[1500px] mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl"><FrenchText text={"Design Note Coverage"} /></h1>
          <p className="text-sm text-muted-foreground"><FrenchText text={"Visible products with verified Form, Function, Texture and Colour notes."} /></p>
        </div>
        <Link to="/trade/admin/design-note-research" className="text-sm underline"><FrenchText text={"Open research workspace"} /></Link>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[["Products", all.length], ["All four notes", complete], ["Partial", all.length - complete - none], ["No notes", none]].map(([l, v]) => (
          <div key={l as string} className="border border-border bg-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{l}</p>
            <p className="text-2xl font-display">{v}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <Input className="max-w-xs" placeholder={frenchCopy("Search product or designer")} value={q} onChange={(e) => setQ(e.target.value)} />
        {(["all", "complete", "partial", "none", "home"] as const).map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>
            {f === "home" ? `home-page citations (${all.filter((r) => r.sources.some((x) => isHomePageUrl(x.url))).length})` : f}
          </Button>
        ))}
        <span className="text-xs text-muted-foreground px-1"><FrenchText text={"missing:"} /></span>
        {FIELDS.map((f) => {
          const n = all.filter((r) => !r.fields[f]).length;
          return (
            <Button key={f} size="sm" variant={filter === `missing-${f}` ? "default" : "outline"} onClick={() => setFilter(`missing-${f}`)}>
              {f} ({n})
            </Button>
          );
        })}
        <span className="text-xs text-muted-foreground ml-auto">{rows.length} <FrenchText text={"shown"} /></span>
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs text-muted-foreground"><FrenchText text={"sort:"} /></span>
        {([["most-missing", "most missing first"], ["least-missing", "least missing first"], ["title", "A–Z"]] as const).map(([k, l]) => (
          <Button key={k} size="sm" variant={sort === k ? "default" : "outline"} onClick={() => setSort(k)}>{l}</Button>
        ))}
        <span className="text-xs text-muted-foreground ml-4">{sel.size} <FrenchText text={"selected"} /></span>
        <Button size="sm" variant="outline" disabled={!sel.size || busy} onClick={() => setPending("draft")}><FrenchText text={"Assign for research"} /></Button>
        <Button size="sm" variant="outline" disabled={!sel.size || busy} onClick={() => setPending("needs_review")}><FrenchText text={"Mark needs review"} /></Button>
        {sel.size > 0 && <Button size="sm" variant="ghost" onClick={() => setSel(new Set())}><FrenchText text={"Clear"} /></Button>}
        {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
      </div>
      {pending && (() => {
        const list = (data ?? []).filter((r) => sel.has(r.pick_id));
        const skipped = list.filter((r) => r.status === "published").length;
        const changed = list.filter((r) => !changeFor(r, pending).startsWith("skipped") && !changeFor(r, pending).startsWith("no change")).length;
        return (
          <div className="fixed inset-0 z-50 bg-background/80 flex items-center justify-center p-4" role="dialog" aria-label={frenchCopy("Confirm bulk action")}>
            <div className="bg-card border border-border max-w-2xl w-full max-h-[80vh] flex flex-col">
              <div className="p-4 border-b border-border">
                <h2 className="font-display text-lg">{pending === "draft" ? frenchCopy("Assign for research") : frenchCopy("Mark needs review")}</h2>
                <p className="text-sm text-muted-foreground">{list.length} <FrenchText text={"selected ·"} /> {changed} <FrenchText text={"will change ·"} /> {list.length - changed - skipped} <FrenchText text={"unchanged ·"} /> {skipped} <FrenchText text={"published skipped"} /></p>
              </div>
              <ul className="overflow-y-auto p-4 space-y-1 text-sm">
                {list.map((r) => (
                  <li key={r.pick_id} className="flex justify-between gap-4 border-b border-border py-1">
                    <span><span className="font-medium">{r.title}</span> <span className="text-muted-foreground">· {r.designer}</span></span>
                    <span className="text-xs text-muted-foreground text-right">{changeFor(r, pending)}</span>
                  </li>
                ))}
              </ul>
              <div className="p-4 border-t border-border flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPending(null)}><FrenchText text={"Cancel"} /></Button>
                <Button disabled={busy || !changed} onClick={() => bulk(pending)}><FrenchText text={"Confirm ("} />{changed})</Button>
              </div>
            </div>
          </div>
        );
      })()}
      {isLoading ? <p className="text-sm"><FrenchText text={"Loading…"} /></p> : (
        <div className="overflow-x-auto border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="p-2 w-8"><input type="checkbox" aria-label={frenchCopy("Select all shown")} checked={rows.length > 0 && rows.every((r) => sel.has(r.pick_id))} onChange={(e) => setSel(e.target.checked ? new Set(rows.map((r) => r.pick_id)) : new Set())} /></th>
                <th className="p-2"><FrenchText text={"Product"} /></th><th className="p-2"><FrenchText text={"Designer"} /></th>
                {FIELDS.map((f) => <th key={f} className="p-2 capitalize text-center">{f}</th>)}
                <th className="p-2"><FrenchText text={"Sources"} /></th><th className="p-2"><FrenchText text={"Status"} /></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.pick_id} className="border-t border-border align-top">
                  <td className="p-2"><input type="checkbox" aria-label={`Select ${r.title}`} checked={sel.has(r.pick_id)} onChange={() => toggle(r.pick_id)} /></td>
                  <td className="p-2 font-medium">{r.title}</td>
                  <td className="p-2 text-muted-foreground">{r.designer}</td>
                  {FIELDS.map((f) => (
                    <td key={f} className="p-2 text-center">{r.fields[f] ? <span className="text-primary">✓</span> : <span className="text-muted-foreground">—</span>}</td>
                  ))}
                  <td className="p-2"><SourceCell row={r} onSaved={() => qc.invalidateQueries({ queryKey: ["design-note-coverage"] })} /></td>
                  <td className="p-2 text-xs">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
