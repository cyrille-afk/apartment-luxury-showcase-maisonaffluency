import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useMemo, useRef, useState } from "react";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { Loader2, Check, X, Pencil, ExternalLink, Plus, ChevronDown, Copy, Repeat, Lock, Unlock, RefreshCw, PlusCircle, MessageSquare, ShieldCheck, Sparkles } from "lucide-react";
import { Link, useNavigate } from "@/lib/router-compat";
import { commitProposal, type TearsheetProposal, type PickPreview } from "@/lib/tradeConciergeStream";
import { buildLogisticsTag } from "@/lib/logisticsTag";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { BoardPicker } from "@/components/trade/concierge/BoardPicker";
import { ProjectAssignInline } from "@/components/trade/concierge/ProjectAssignInline";
import { HotspotImageBadge } from "@/components/trade/HotspotImageBadge";
import { buildSwapPrompt, buildSuggestOneMorePrompt, buildCritiqueEditsPrompt, sendConciergePrefill, type SwapPromptItem } from "@/lib/conciergePrefill";
import { RequirementsBadge } from "@/components/trade/concierge/RequirementsBadge";
import { validateTearsheetEdits, realignUnlocked, type ValidationVerdict, type RealignmentDelta } from "@/lib/tearsheetSyncClient";
import { getConciergeSession, updateConciergeSession, useConciergeSession } from "@/hooks/useConciergeSession";
import { ValidationBanner, RowVerdictPill } from "@/components/trade/concierge/ValidationSummary";
import { RealignmentDiffPanel, type AppliedRealignment } from "@/components/trade/concierge/RealignmentDiffPanel";
import { TearsheetInsightsSidebar } from "@/components/trade/concierge/TearsheetInsightsSidebar";
import { PickAssetDrawer } from "@/components/trade/concierge/PickAssetDrawer";
import { Box } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";


type Status = "pending" | "committing" | "approved" | "discarded";
type Mode = "create" | "append";

type PersistedPickFinishes = {
  fabricId?: string | null;
  baseId?: string | null;
  topId?: string | null;
};

type CommitFinishSnapshot = {
  pick_id: string;
  variant_label: string | null;
  fabric_label: string | null;
  wood_label: string | null;
};

const readPickFinishes = (pickId: string): PersistedPickFinishes | null => {
  try {
    const raw = sessionStorage.getItem(`concierge:pick-finishes:${pickId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
};

const joinFinishLabels = (...labels: Array<string | null | undefined>) =>
  labels.map((label) => String(label || "").trim()).filter(Boolean).join(" · ") || null;

const isFabricFinishCategory = (category: string | null | undefined) => {
  const cat = String(category || "").trim().toLowerCase();
  return ["fabric & leather", "fabric", "leather", "upholstery", "rug finish", "rug finishes", "rug"].includes(cat);
};

async function resolveCommitFinishes(pickIds: string[]): Promise<CommitFinishSnapshot[]> {
  const persisted = pickIds
    .map((pickId) => ({ pickId, saved: readPickFinishes(pickId) }))
    .filter(({ saved }) => !!(saved?.fabricId || saved?.baseId || saved?.topId));

  if (persisted.length === 0) return [];

  const swatchIds = Array.from(new Set(
    persisted.flatMap(({ saved }) => [saved?.fabricId, saved?.baseId, saved?.topId].filter(Boolean) as string[]),
  ));

  const { data } = await supabase
    .from("product_fabric_swatches_public")
    .select("pick_id, fabric_id, name, category")
    .in("pick_id", persisted.map(({ pickId }) => pickId))
    .in("fabric_id", swatchIds);

  const byPickAndId = new Map<string, { name: string; category: string | null }>();
  (data || []).forEach((row: any) => {
    byPickAndId.set(`${row.pick_id}::${row.fabric_id}`, { name: row.name, category: row.category ?? null });
  });

  return persisted.map(({ pickId, saved }) => {
    const rowFor = (id?: string | null) => id ? byPickAndId.get(`${pickId}::${id}`) ?? null : null;
    const fabric = rowFor(saved?.fabricId)?.name ?? null;
    const base = rowFor(saved?.baseId)?.name ?? null;
    const topRow = rowFor(saved?.topId);
    const top = topRow?.name ?? null;
    const topIsFabric = isFabricFinishCategory(topRow?.category);
    return {
      pick_id: pickId,
      variant_label: null,
      fabric_label: joinFinishLabels(fabric, topIsFabric ? top : null),
      wood_label: joinFinishLabels(base, topIsFabric ? null : top),
    };
  }).filter((f) => !!(f.fabric_label || f.wood_label || f.variant_label));
}

interface Props {
  proposal: TearsheetProposal;
  onResolved?: (outcome: "approved" | "discarded", info?: { boardId: string; url: string; added: number; duplicates: number; mode: Mode; deferNavigation?: boolean }) => void;
  /** Lifted exclusion state so the parent can inject "kept vs removed" into the next chat turn. */
  excluded?: Set<string>;
  onExcludedChange?: (excluded: Set<string>) => void;
  /** Lifted locked state — items the architect has frozen so re-generation preserves them verbatim. */
  locked?: Set<string>;
  onLockedChange?: (locked: Set<string>) => void;
  /** IDs that are NEW vs the previous proposal — rationale will be shown for these. */
  newPickIds?: string[];
}

export function TearsheetProposalCard({ proposal, onResolved, excluded: excludedProp, onExcludedChange, locked: lockedProp, onLockedChange, newPickIds }: Props) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const initialMode: Mode = proposal.tool === "add_to_tearsheet" ? "append" : "create";
  const [mode, setMode] = useState<Mode>(initialMode);

  // Title is only used in create mode. Default to AI's title (or a derived fallback for append→create switch).
  const initialTitle =
    proposal.tool === "propose_tearsheet"
      ? proposal.args.title
      : proposal.args.board_title || "New tearsheet";
  const [title, setTitle] = useState(initialTitle);
  const [editingTitle, setEditingTitle] = useState(false);

  // Project / client-folder name for the concierge session. Rendered as an
  // inline input directly in the card so the architect can name the project
  // without typing a chat message. Persisted to the shared concierge session
  // so every subsequent tearsheet/Add-to-Project in this chat reuses it.
  const { session: conciergeSession } = useConciergeSession();
  const projectName = conciergeSession?.projectName ?? "";
  const [projectDraft, setProjectDraft] = useState<string>(projectName);
  useEffect(() => { setProjectDraft(projectName); }, [projectName]);
  const commitProjectName = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === (conciergeSession?.projectName ?? "")) return;
    updateConciergeSession({ projectName: trimmed || null });
  };

  // Selected board for append mode (controlled — user can override the AI's pick).
  const [selectedBoardId, setSelectedBoardId] = useState<string | null>(
    proposal.tool === "add_to_tearsheet" ? proposal.args.board_id : null,
  );

  const [excludedLocal, setExcludedLocal] = useState<Set<string>>(excludedProp ?? new Set());
  const excluded = excludedProp ?? excludedLocal;
  const [lockedLocal, setLockedLocal] = useState<Set<string>>(lockedProp ?? new Set());
  const locked = lockedProp ?? lockedLocal;

  // Cascading re-alignment state — locally-applied swaps and additions.
  // `swaps` maps old_pick_id → replacement preview (renders in-place, keeps order).
  // `extraPicks` are new items appended after the original preview list.
  const [swaps, setSwaps] = useState<Map<string, PickPreview>>(new Map());
  const [extraPicks, setExtraPicks] = useState<PickPreview[]>([]);

  // Structured Validate/Sync verdict — set by handleValidate, cleared by dismiss.
  const [verdict, setVerdict] = useState<ValidationVerdict | null>(null);
  const [verdictLoading, setVerdictLoading] = useState(false);
  // Cascading re-alignment delta from realignUnlocked. Rendered as a diff panel.
  const [delta, setDelta] = useState<RealignmentDelta | null>(null);
  const [deltaLoading, setDeltaLoading] = useState(false);

  // Persist "Why this pick" expanded state per proposal in sessionStorage so
  // that switching views (panel collapse, route change, page refresh within
  // the same tab) preserves the reading context the user was building.
  const expandedStorageKey = `concierge:expanded:${proposal.tool_call_id}`;
  const [expandedDetail, setExpandedDetail] = useState<Set<string>>(() => {
    try {
      const raw = sessionStorage.getItem(expandedStorageKey);
      if (!raw) return new Set();
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? new Set(arr.filter((x) => typeof x === "string")) : new Set();
    } catch {
      return new Set();
    }
  });
  // Mirror to sessionStorage on every change.
  const persistExpanded = (next: Set<string>) => {
    try {
      if (next.size === 0) sessionStorage.removeItem(expandedStorageKey);
      else sessionStorage.setItem(expandedStorageKey, JSON.stringify(Array.from(next)));
    } catch {
      /* quota or disabled — ignore */
    }
  };
  const [status, setStatus] = useState<Status>("pending");
  // Per-row "3D & finishes" drawer toggles. Kept separate from the
  // rationale-expanded set so opening a viewer never collapses reading state.
  const [assetsOpen, setAssetsOpen] = useState<Set<string>>(new Set());
  const toggleAssets = (id: string) => {
    setAssetsOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const [result, setResult] = useState<{ boardId: string; url: string; added: number; duplicates: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // After commit, holds the board's existing project_id (null = no project assigned yet).
  const [existingProjectId, setExistingProjectId] = useState<string | null>(null);
  const [projectStepDone, setProjectStepDone] = useState(false);
  // "Project Deck" pitch state — surfaces once the auto-grouped project has
  // 3+ tearsheets ("I see you have 4 items in Malibu Beach House …").
  const [projectBoardCount, setProjectBoardCount] = useState<number | null>(null);
  const [projectIdForDeck, setProjectIdForDeck] = useState<string | null>(null);
  const [deckBuilding, setDeckBuilding] = useState(false);
  // Preview modal — architect confirms the slide list before we actually
  // create the `presentations` row + slides and navigate to the builder.
  type DeckPreviewSlide = { boardId: string; title: string; productIds: string[] };
  const [deckPreview, setDeckPreview] = useState<{
    projectName: string;
    projectId: string;
    slides: DeckPreviewSlide[];
  } | null>(null);
  const [deckPreviewLoading, setDeckPreviewLoading] = useState(false);
  const navigate = useNavigate();

  const isAppend = mode === "append";
  // Dedupe by id (the AI occasionally repeats an id) to avoid duplicate React keys.
  // Then apply local swaps (in-place replacement) and append extraPicks
  // from any accepted cascading re-alignment.
  const uniquePreview = useMemo(() => {
    const seen = new Set<string>();
    const base = proposal.preview.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
    const swapped = base.map((p) => swaps.get(p.id) ?? p);
    const swappedIds = new Set(swapped.map((p) => p.id));
    const extras = extraPicks.filter((p) => !swappedIds.has(p.id));
    return [...swapped, ...extras];
  }, [proposal.preview, swaps, extraPicks]);

  const visiblePicks = uniquePreview.filter((p) => !excluded.has(p.id));

  // Lookup for the insights sidebar so it can render a pick's title/designer
  // next to each validation row and delta entry.
  const previewById = useMemo(() => new Map(uniquePreview.map((p) => [p.id, p])), [uniquePreview]);

  // ── Insights sidebar coordination ──────────────────────────────────────
  // Row refs for card→row scroll+flash triggered from the sidebar. Scroll
  // uses `scrollIntoView({ block: "nearest" })` inside the card's own
  // scroll container so the concierge chat viewport is not moved.
  const rowRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const [highlightedRowId, setHighlightedRowId] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const focusRow = (pickId: string) => {
    const node = rowRefs.current.get(pickId);
    if (node) {
      node.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    setHighlightedRowId(pickId);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => setHighlightedRowId(null), 1600);
  };

  useEffect(() => () => {
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
  }, []);

  // Ask AIConcierge to widen its panel while insights are showing (so the
  // sidebar and the pick list are visible together on desktop). Fires an
  // idempotent open/close event; AIConcierge listens and toggles `expanded`.
  const insightsOpen = verdictLoading || !!verdict || deltaLoading || !!delta;
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent("maf:concierge:insights", { detail: { open: insightsOpen } }));
    // On unmount, always signal closed so a stale value never lingers.
    return () => {
      window.dispatchEvent(new CustomEvent("maf:concierge:insights", { detail: { open: false } }));
    };
  }, [insightsOpen]);


  const togglePick = (id: string) => {
    const next = new Set(excluded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExcludedLocal(next);
    onExcludedChange?.(next);
    // Skipping a locked item makes no sense — auto-unlock it.
    if (locked.has(id)) {
      const nextLocked = new Set(locked);
      nextLocked.delete(id);
      setLockedLocal(nextLocked);
      onLockedChange?.(nextLocked);
    }
  };

  const toggleLock = (id: string) => {
    const next = new Set(locked);
    const willLock = !next.has(id);
    if (willLock) next.add(id);
    else next.delete(id);
    setLockedLocal(next);
    onLockedChange?.(next);
    // Auto-expand the 3D + finishes drawer the moment a row is locked so the
    // architect can pick finishes and generate a tearsheet inline.
    if (willLock) {
      setAssetsOpen((prev) => {
        if (prev.has(id)) return prev;
        const nxt = new Set(prev);
        nxt.add(id);
        return nxt;
      });
    }
  };

  const lockedVisible = visiblePicks.filter((p) => locked.has(p.id));
  const unlockedVisibleCount = visiblePicks.length - lockedVisible.length;

  // Cascading re-align (#1 — server-backed). Fetches a structured DELTA and
  // renders a diff panel; user accepts per-line. Locked/excluded ids are
  // guaranteed untouched (enforced server-side + verified client-side).
  const handleRegenerateUnlocked = async () => {
    if (lockedVisible.length === 0) {
      toast.error(frenchCopy("Lock at least one piece before re-aligning the rest."));
      return;
    }
    if (unlockedVisibleCount === 0) {
      toast.error(frenchCopy("Every included piece is locked — unlock at least one to re-align."));
      return;
    }
    setDeltaLoading(true);
    setDelta(null);
    try {
      const skippedItems = uniquePreview.filter((p) => excluded.has(p.id));
      const lockedItems = uniquePreview.filter((p) => locked.has(p.id) && !excluded.has(p.id));
      const unlockedKept = uniquePreview.filter((p) => !excluded.has(p.id) && !locked.has(p.id));
      const d = await realignUnlocked({
        title: title.trim() || initialTitle,
        locked: lockedItems.map(asItem),
        excluded: skippedItems.map(asItem),
        unlocked: unlockedKept.map(asItem),
      });
      setDelta(d);
      if (
        d.replacements.length === 0 &&
        d.additions.length === 0 &&
        d.removals.length === 0
      ) {
        toast(d.summary || "No changes proposed.");
      }
    } catch (e) {
      toast.error(`Re-align failed: ${(e as Error)?.message || "unknown"}`);
    } finally {
      setDeltaLoading(false);
    }
  };

  const asItem = (p: (typeof visiblePicks)[number]): SwapPromptItem & { title: string } => ({
    pick_id: p.id,
    title: p.title,
    designer_name: p.designer_name,
    materials: p.materials,
    category: (p as any).category ?? null,
  });

  // Apply an accepted re-alignment to the local card state.
  // Locked ids are never touched (server drops them + we assert here again).
  const handleApplyRealignment = (applied: AppliedRealignment) => {
    // Belt-and-braces: strip any accidental locked-id targets before mutating.
    const nextSwaps = new Map(swaps);
    for (const [oldId, newP] of applied.replaceMap) {
      if (locked.has(oldId)) continue; // never overwrite a locked anchor
      nextSwaps.set(oldId, newP);
    }
    setSwaps(nextSwaps);

    if (applied.toAdd.length > 0) {
      const existingIds = new Set([
        ...uniquePreview.map((p) => p.id),
        ...extraPicks.map((p) => p.id),
      ]);
      const fresh = applied.toAdd.filter((p) => !existingIds.has(p.id));
      if (fresh.length) setExtraPicks((prev) => [...prev, ...fresh]);
    }

    if (applied.toRemove.length > 0) {
      const nextExcluded = new Set(excluded);
      for (const id of applied.toRemove) {
        if (!locked.has(id)) nextExcluded.add(id); // locked stays untouched
      }
      setExcludedLocal(nextExcluded);
      onExcludedChange?.(nextExcluded);
    }

    const total =
      applied.replaceMap.size + applied.toAdd.length + applied.toRemove.length;
    toast.success(`Applied ${total} re-alignment${total === 1 ? "" : "s"}`);
    setDelta(null);
    setVerdict(null); // stale — recompute on next Validate click
  };

  // #2 — Live suggestion: ask the AI for ONE more piece that fills a gap in
  // the current selection. Prefills the composer; the user confirms.
  const handleSuggestOneMore = () => {
    if (visiblePicks.length === 0) {
      toast.error(frenchCopy("Keep at least one piece so the AI knows what to harmonise with."));
      return;
    }
    const prompt = buildSuggestOneMorePrompt(visiblePicks.map(asItem));
    sendConciergePrefill(prompt, {
      autoSend: true,
      displayText: "Suggest one more piece to complete the room.",
    });

  };

  // #3 — Critique & Explain: prose-only breakdown of how the architect's
  // manual edits (skips, locks) shift the design vs the original proposal.
  const handleCritiqueEdits = () => {
    const skipped = uniquePreview.filter((p) => excluded.has(p.id));
    const lockedItems = uniquePreview.filter((p) => locked.has(p.id) && !excluded.has(p.id));
    const keptItems = uniquePreview.filter((p) => !excluded.has(p.id));
    if (skipped.length === 0 && lockedItems.length === 0) {
      toast.error(frenchCopy("Skip or lock at least one piece so the critique has something to react to."));
      return;
    }
    const prompt = buildCritiqueEditsPrompt(
      uniquePreview.map(asItem),
      keptItems.map(asItem),
      skipped.map(asItem),
      lockedItems.map(asItem),
    );
    sendConciergePrefill(prompt);
  };

  // #5 — Validate / Sync: structured traffic-light verdict rendered in-card.
  // Only lit up while there are unverified changes (skip, lock, title rename).
  const titleChanged = !isAppend && title.trim() !== initialTitle.trim();
  const pendingChangesCount = excluded.size + locked.size + (titleChanged ? 1 : 0);
  const handleValidate = async () => {
    if (pendingChangesCount === 0) {
      toast.error(frenchCopy("Make an edit first (skip, lock, or rename) and I'll run a validation pass."));
      return;
    }
    setVerdictLoading(true);
    setVerdict(null);
    try {
      const skipped = uniquePreview.filter((p) => excluded.has(p.id));
      const lockedItems = uniquePreview.filter((p) => locked.has(p.id) && !excluded.has(p.id));
      const kept = uniquePreview.filter((p) => !excluded.has(p.id));
      const sessionFinishes = getConciergeSession()?.finishes || null;
      const v = await validateTearsheetEdits({
        title: title.trim() || initialTitle,
        original_note: proposal.args.note,
        kept: kept.map(asItem),
        skipped: skipped.map(asItem),
        locked: lockedItems.map(asItem),
        title_change: titleChanged ? { from: initialTitle, to: title.trim() } : null,
        locked_finishes: sessionFinishes
          ? { fabric: sessionFinishes.fabric, wood: sessionFinishes.wood, variant: sessionFinishes.variant }
          : null,
      });
      setVerdict(v);
    } catch (e) {
      toast.error(`Validation failed: ${(e as Error)?.message || "unknown"}`);
    } finally {
      setVerdictLoading(false);
    }
  };





  const handleApprove = async () => {
    if (visiblePicks.length === 0) {
      toast.error(frenchCopy("Select at least one piece to include."));
      return;
    }
    if (isAppend && !selectedBoardId) {
      toast.error(frenchCopy("Choose a tearsheet to add these pieces to."));
      return;
    }

    setStatus("committing");
    setError(null);

    const { data: sess } = await supabase.auth.getSession();
    const token = sess.session?.access_token;
    if (!token) {
      setStatus("pending");
      setError("You need to be signed in to approve this draft.");
      return;
    }

    const pickIds = visiblePicks.map((p) => p.id);
    const finishSnapshots = await resolveCommitFinishes(pickIds);

    const requestBody = isAppend
      ? {
          tool: "add_to_tearsheet" as const,
          args: {
            board_id: selectedBoardId,
            note: proposal.args.note,
            pick_ids: pickIds,
            finishes: finishSnapshots,
          },
        }
      : {
          tool: "propose_tearsheet" as const,
          args: {
            title: title.trim() || "Untitled tearsheet",
            note: proposal.args.note,
            pick_ids: pickIds,
            finishes: finishSnapshots,
          },
        };

    const res = await commitProposal(requestBody, token);

    if (res.ok === false) {
      setStatus("pending");
      setError(res.error);
      toast.error(res.error);
      return;
    }
    setStatus("approved");
    const duplicates = res.duplicates || 0;
    setResult({ boardId: res.board_id!, url: res.url, added: res.added, duplicates });

    // ── Auto-grouping ──────────────────────────────────────────────────
    // If the concierge session has a projectName (from the inline "Save to
    // project" input), upsert a `projects` row and attach this board to it.
    // Every subsequent tearsheet in the same chat then lands in the same
    // folder without re-prompting the user.
    const sessionProjectName = (conciergeSession?.projectName || "").trim();
    let autoProjectId: string | null = null;
    if (sessionProjectName) {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes.user?.id;
      if (uid) {
        const { data: existingProject } = await supabase
          .from("projects")
          .select("id")
          .eq("user_id", uid)
          .ilike("name", sessionProjectName)
          .maybeSingle();
        if (existingProject?.id) {
          autoProjectId = existingProject.id as string;
        } else {
          const { data: newProject } = await supabase
            .from("projects")
            .insert({ user_id: uid, name: sessionProjectName, status: "active" })
            .select("id")
            .single();
          autoProjectId = (newProject?.id as string) ?? null;
        }
        if (autoProjectId) {
          await supabase
            .from("client_boards")
            .update({ project_id: autoProjectId })
            .eq("id", res.board_id!);
        }
      }
    }

    // Look up the board's existing project_id (or the one we just auto-set).
    const currentProjectId = autoProjectId ?? (await (async () => {
      const { data: boardRow } = await supabase
        .from("client_boards")
        .select("project_id")
        .eq("id", res.board_id!)
        .maybeSingle();
      return (boardRow?.project_id as string | null) ?? null;
    })());
    setExistingProjectId(currentProjectId);

    // If we grouped into a project, count how many boards it already has so
    // we can offer the "Project Deck" pitch once the folder has 3+ items.
    if (currentProjectId) {
      const { count } = await supabase
        .from("client_boards")
        .select("id", { count: "exact", head: true })
        .eq("project_id", currentProjectId);
      setProjectBoardCount(count ?? null);
      setProjectIdForDeck(currentProjectId);
    }

    // Defer parent's auto-navigation when we'll show the project picker.
    const willPromptForProject = !currentProjectId;

    onResolved?.("approved", {
      boardId: res.board_id!,
      url: res.url,
      added: res.added,
      duplicates,
      mode,
      deferNavigation: willPromptForProject,
    });
  };

  const handleProjectStepResolved = (_projectId: string | null) => {
    setProjectStepDone(true);
    if (result?.url) {
      // Give the user a beat to see the confirmation before navigating.
      setTimeout(() => navigate(result.url), 700);
    }
  };

  const handleDiscard = () => {
    setStatus("discarded");
    onResolved?.("discarded");
  };

  /**
   * Compile every board in a project into a single client-ready presentation.
   * Creates a `presentations` row titled after the project, then one slide per
   * board with `linked_product_ids` seeded from that board's items — the trade
   * user only has to review + publish.
   *
   * Two-phase flow:
   *  1. `openDeckPreview` — fetch boards + items, open the confirmation modal.
   *  2. `confirmBuildProjectDeck` — create `presentations` + slides, navigate.
   */
  const openDeckPreview = async (projectId: string, projectDisplayName: string) => {
    if (deckPreviewLoading || deckBuilding) return;
    setDeckPreviewLoading(true);
    try {
      const { data: boards } = await supabase
        .from("client_boards")
        .select("id, title, created_at")
        .eq("project_id", projectId)
        .order("created_at", { ascending: true });
      if (!boards || boards.length === 0) {
        toast.error(frenchCopy("No tearsheets in this project yet."));
        return;
      }
      const boardIds = boards.map((b: any) => b.id);
      const { data: items } = await supabase
        .from("client_board_items")
        .select("board_id, product_id, sort_order")
        .in("board_id", boardIds)
        .order("sort_order", { ascending: true });
      const itemsByBoard = new Map<string, string[]>();
      (items || []).forEach((row: any) => {
        const arr = itemsByBoard.get(row.board_id) ?? [];
        arr.push(row.product_id);
        itemsByBoard.set(row.board_id, arr);
      });
      const slides: DeckPreviewSlide[] = boards.map((b: any) => ({
        boardId: b.id,
        title: b.title || "Untitled tearsheet",
        productIds: itemsByBoard.get(b.id) ?? [],
      }));
      setDeckPreview({ projectId, projectName: projectDisplayName, slides });
    } catch (e) {
      toast.error(`Preview failed: ${(e as Error)?.message || "unknown"}`);
    } finally {
      setDeckPreviewLoading(false);
    }
  };

  const confirmBuildProjectDeck = async () => {
    if (!deckPreview || deckBuilding) return;
    const { projectName: projectDisplayName, slides } = deckPreview;
    setDeckBuilding(true);
    try {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes.user?.id;
      if (!uid) {
        toast.error(frenchCopy("Sign in to build a project presentation."));
        setDeckBuilding(false);
        return;
      }
      const { data: pres, error: presErr } = await (supabase as any)
        .from("presentations")
        .insert({
          title: projectDisplayName,
          project_name: projectDisplayName,
          created_by: uid,
        })
        .select("id")
        .single();
      if (presErr || !pres) {
        toast.error(presErr?.message || "Failed to create presentation");
        setDeckBuilding(false);
        return;
      }
      const slideRows = slides.map((s, idx) => ({
        presentation_id: pres.id,
        title: s.title,
        project_name: projectDisplayName,
        sort_order: idx,
        linked_product_ids: s.productIds,
      }));
      if (slideRows.length > 0) {
        await (supabase as any).from("presentation_slides").insert(slideRows);
      }
      toast.success(`Project deck created with ${slideRows.length} slide${slideRows.length === 1 ? "" : "s"}.`);
      setDeckPreview(null);
      try { window.dispatchEvent(new Event("concierge:close")); } catch {}
      navigate(`/trade/presentations/${pres.id}`);
    } catch (e) {
      toast.error(`Deck build failed: ${(e as Error)?.message || "unknown"}`);
    } finally {
      setDeckBuilding(false);
    }
  };




  const headerLabel = isAppend
    ? "✦ Concierge proposes adding to your tearsheet"
    : "✦ Concierge proposes a new tearsheet";

  const approveLabel = isAppend ? "Approve & add" : "Approve & create";
  const ApproveIcon = isAppend ? Plus : Check;

  return (
    <div className="rounded-2xl border border-accent/40 bg-accent/[0.04] p-3.5 my-2 animate-fade-in">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-display text-[10px] uppercase tracking-widest text-accent">
          {headerLabel}
        </span>
        <RequirementsBadge validation={proposal.requirements_validation} />
      </div>

      {/* Segmented control — always visible while pending so the user can redirect either way */}
      {status === "pending" && (
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-muted/60 mb-2.5">
          <button
            type="button"
            onClick={() => setMode("append")}
            className={cn(
              "rounded-md px-2 py-1.5 font-body text-[10px] uppercase tracking-wider transition-colors",
              isAppend
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <FrenchText text={"Add to existing"} /></button>
          <button
            type="button"
            onClick={() => setMode("create")}
            className={cn(
              "rounded-md px-2 py-1.5 font-body text-[10px] uppercase tracking-wider transition-colors",
              !isAppend
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <FrenchText text={"Create new"} /></button>
        </div>
      )}

      {/* Target — picker in append mode, editable title in create mode */}
      <div className="mb-2.5">
        {isAppend ? (
          <BoardPicker
            value={selectedBoardId}
            onChange={setSelectedBoardId}
            onCreateNew={() => setMode("create")}
            disabled={status !== "pending"}
          />
        ) : (
          <div className="flex items-center gap-2">
            {editingTitle && status === "pending" ? (
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => setEditingTitle(false)}
                onKeyDown={(e) => { if (e.key === "Enter") setEditingTitle(false); }}
                autoFocus
                maxLength={120}
                className="flex-1 rounded-md border border-border bg-background px-2 py-1 font-display text-sm text-foreground focus:outline-hidden focus:ring-1 focus:ring-accent"
              />
            ) : (
              <h4 className="flex-1 font-display text-sm text-foreground">{title || frenchCopy("Untitled tearsheet")}</h4>
            )}
            {status === "pending" && (
              <button
                onClick={() => setEditingTitle((v) => !v)}
                className="text-muted-foreground hover:text-foreground transition-colors"
                aria-label={frenchCopy("Rename")}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Project / client folder — inline input so the architect can name the
          project without typing a chat message. Reused across every tearsheet
          in this concierge session. */}
      {status === "pending" && (
        <div className="mb-2.5 flex items-center gap-2 rounded-md border border-border/60 bg-background/60 px-2 py-1.5">
          <label
            htmlFor={`concierge-project-${proposal.tool_call_id}`}
            className="font-body text-[10px] uppercase tracking-widest text-muted-foreground shrink-0"
          >
            <FrenchText text={"Save to project"} /></label>
          <input
            id={`concierge-project-${proposal.tool_call_id}`}
            type="text"
            value={projectDraft}
            onChange={(e) => setProjectDraft(e.target.value)}
            onBlur={(e) => commitProjectName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitProjectName((e.target as HTMLInputElement).value);
                (e.target as HTMLInputElement).blur();
              }
            }}
            placeholder={frenchCopy("e.g. Apt 4B · Malibu Beach House")}
            maxLength={80}
            className="flex-1 bg-transparent font-body text-[11px] text-foreground placeholder:text-muted-foreground/70 focus:outline-hidden"
          />
          {projectDraft && (
            <button
              type="button"
              onClick={() => { setProjectDraft(""); commitProjectName(""); }}
              className="font-body text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground shrink-0"
            >
              <FrenchText text={"Skip"} /></button>
          )}
        </div>
      )}



      {proposal.args.note && (
        <p className="font-body text-xs text-muted-foreground italic mb-2.5">"{proposal.args.note}"</p>
      )}

      {/* Workflow hint — concise concierge-style guidance. The lock-count
          badge carries most of the state weight so the copy stays minimal. */}
      {status === "pending" && (
        <div className="mb-3 rounded-lg border border-accent/30 bg-accent/[0.05] px-3 py-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 mb-0.5">
                <Sparkles className="h-3 w-3 text-accent shrink-0" />
                <span className="font-display text-[10px] uppercase tracking-widest text-accent">
                  <FrenchText text={"Configure before approving"} /></span>
              </div>
              <p className="font-body text-[10.5px] text-foreground/70 leading-snug">
                <FrenchText text={"Preview each piece, choose finishes, then lock your selections."} /></p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <div className={cn(
                "flex items-center gap-1 rounded-full border px-2 py-1 font-display text-[10px] uppercase tracking-wider",
                lockedVisible.length === visiblePicks.length && visiblePicks.length > 0
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              )}>
                <Lock className="h-3 w-3" />
                <span>{lockedVisible.length}/{visiblePicks.length}</span>
              </div>
              <div className="flex items-center gap-1 rounded-full border border-accent/30 bg-accent/[0.05] px-2 py-1 font-display text-[10px] uppercase tracking-wider text-accent">
                <Sparkles className="h-3 w-3" />
                <span>{visiblePicks.length} {visiblePicks.length === 1 ? frenchCopy("Item") : frenchCopy("Items")} <FrenchText text={" Matched"} /></span>
              </div>
            </div>
          </div>
          {lockedVisible.length === 0 && visiblePicks.length > 0 && (
            <p className="mt-1.5 font-body text-[10px] text-accent/80">
              <FrenchText text={"Nothing locked yet — finishes will default to the concierge's suggestion."} /></p>
          )}
        </div>
      )}

      {/*
        Validate/Sync + cascading re-alignment.
        Desktop (≥lg): rendered in the docked <TearsheetInsightsSidebar>
        via portal (see end of component). Below lg the sidebar can't fit,
        so we keep the inline banner + diff panel as a fallback.
      */}
      <div className="lg:hidden">
        {verdictLoading && (
          <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/30 px-2.5 py-2 mb-2.5">
            <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
            <span className="font-body text-[11px] text-muted-foreground"><FrenchText text={"Validator reviewing your edits…"} /></span>
          </div>
        )}
        {verdict && !verdictLoading && (
          <ValidationBanner verdict={verdict} onDismiss={() => setVerdict(null)} />
        )}
        {deltaLoading && (
          <div className="flex items-center gap-2 rounded-lg border border-accent/40 bg-accent/[0.04] px-2.5 py-2 mb-2.5">
            <Loader2 className="h-3 w-3 animate-spin text-accent" />
            <span className="font-body text-[11px] text-accent"><FrenchText text={"Re-aligner considering alternatives…"} /></span>
          </div>
        )}
        {delta && !deltaLoading && (
          <RealignmentDiffPanel
            delta={delta}
            lockedItems={uniquePreview.filter((p) => locked.has(p.id) && !excluded.has(p.id))}
            keptUnlockedItems={uniquePreview.filter((p) => !locked.has(p.id) && !excluded.has(p.id))}
            onApply={handleApplyRealignment}
            onDismiss={() => setDelta(null)}
          />
        )}
      </div>



      {/* Collapse all reasoning panels — only when something is currently expanded */}
      {expandedDetail.size > 0 && (
        <div className="flex justify-end mb-1.5">
          <button
            type="button"
            onClick={() => {
              setExpandedDetail(new Set());
              persistExpanded(new Set());
            }}
            className="inline-flex items-center gap-1 font-body text-[9px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
            aria-label={frenchCopy("Collapse all reasoning panels")}
          >
            <ChevronDown className="h-2.5 w-2.5 rotate-180" />
            <FrenchText text={"Collapse all ("} />{expandedDetail.size})
          </button>
        </div>
      )}

      {/* Picks — grouped by designer so each section has its own collapse-all */}
      {(() => {
        // Stable groups in first-appearance order. Use "—" as the sectionless bucket.
        const groupOrder: string[] = [];
        const groups = new Map<string, typeof uniquePreview>();
        for (const p of uniquePreview) {
          const key = p.designer_name || "—";
          if (!groups.has(key)) {
            groups.set(key, []);
            groupOrder.push(key);
          }
          groups.get(key)!.push(p);
        }

        return groupOrder.map((groupName) => {
          const items = groups.get(groupName)!;
          const groupIds = items.map((p) => p.id);
          const expandedInGroup = groupIds.filter((id) => expandedDetail.has(id));
          const collapseGroup = () => {
            setExpandedDetail((prev) => {
              const next = new Set(prev);
              for (const id of groupIds) next.delete(id);
              persistExpanded(next);
              return next;
            });
          };

          return (
            <div key={groupName} className="mb-2.5 last:mb-3">
              <div className="flex items-center justify-between gap-2 px-1.5 mb-1">
                <span className="font-display text-[10px] uppercase tracking-widest text-muted-foreground truncate">
                  {groupName}
                </span>
                {expandedInGroup.length > 0 && (
                  <button
                    type="button"
                    onClick={collapseGroup}
                    className="shrink-0 inline-flex items-center gap-1 font-body text-[9px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
                    aria-label={frenchTemplate("Collapse all reasoning in __MA_VALUE_0__", [groupName])}
                  >
                    <ChevronDown className="h-2.5 w-2.5 rotate-180" />
                    <FrenchText text={"Collapse ("} />{expandedInGroup.length})
                  </button>
                )}
              </div>
              <ul className="space-y-1.5">
                {items.map((p) => {
                  const isExcluded = excluded.has(p.id);
                  const isLocked = locked.has(p.id) && !isExcluded;
                  const isNew = newPickIds ? newPickIds.includes(p.id) : false;
                  const fromArgs = proposal.args.pick_rationales?.[p.id];
                  const rationale = (p as any).rationale || fromArgs?.reason || null;
                  const rationaleDetail =
                    (p as any).rationale_detail || fromArgs?.detail || null;
                  const showRationale = isNew && !!rationale;
                  const isExpanded = expandedDetail.has(p.id);
                  const toggleDetail = () => {
                    setExpandedDetail((prev) => {
                      const next = new Set(prev);
                      if (next.has(p.id)) next.delete(p.id);
                      else next.add(p.id);
                      persistExpanded(next);
                      return next;
                    });
                  };
                  return (
                    <li
                      key={p.id}
                      data-pick-id={p.id}
                      ref={(el) => {
                        if (el) rowRefs.current.set(p.id, el);
                        else rowRefs.current.delete(p.id);
                      }}
                      className={cn(
                        "flex items-start gap-2.5 rounded-lg p-1.5 transition-all duration-300",
                        isExcluded && "opacity-40",
                        isLocked && "bg-muted/40 opacity-70 ring-1 ring-accent/20",
                        highlightedRowId === p.id && "ring-2 ring-accent bg-accent/[0.06]",
                      )}
                    >
                      <div className="relative h-10 w-10 shrink-0">
                        {p.image_url ? (
                          <img src={p.image_url} alt="" className="h-10 w-10 rounded object-cover bg-muted" loading="lazy" />
                        ) : (
                          <div className="h-10 w-10 rounded bg-muted" />
                        )}
                        {p.image_from_hotspot && <HotspotImageBadge className="top-0 left-0 px-1 py-0 text-[8px]" />}
                        {isLocked && (
                          <div className="absolute -top-1 -right-1 rounded-full bg-accent text-accent-foreground p-0.5 shadow-sm" title={frenchCopy("Locked — will not change on re-generate")}>
                            <Lock className="h-2.5 w-2.5" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <div className="font-body text-xs text-foreground truncate">{p.title}</div>
                          {isNew && !isLocked && (
                            <span className="shrink-0 rounded-full bg-accent/15 text-accent font-body text-[8px] uppercase tracking-widest px-1.5 py-0.5">
                              <FrenchText text={"New"} /></span>
                          )}
                          {isLocked && (
                            <span className="shrink-0 rounded-full bg-accent/20 text-accent font-body text-[8px] uppercase tracking-widest px-1.5 py-0.5">
                              <FrenchText text={"Locked"} /></span>
                          )}
                        </div>
                        {verdict && (() => {
                          const row = verdict.per_row.find((r) => r.pick_id === p.id);
                          return row ? <div className="mt-1"><RowVerdictPill row={row} /></div> : null;
                        })()}

                        {p.materials && (
                          <div className="font-body text-[10px] text-muted-foreground truncate">
                            {p.materials}
                          </div>
                        )}
                        {(() => {
                          const tag = buildLogisticsTag(
                            p as any,
                            conciergeSession?.projectCity ?? null,
                            { urgent: !!conciergeSession?.urgencyFlag },
                          );
                          if (!tag) return null;
                          const isStock = tag.kind === "in_stock";
                          const isExpress = tag.kind === "express";
                          return (
                            <div
                              className={cn(
                                "mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-body text-[9px] tracking-wide",
                                isExpress
                                  ? "bg-sky-500/10 text-sky-700 dark:text-sky-400 ring-1 ring-sky-500/30"
                                  : isStock
                                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 ring-1 ring-emerald-500/20"
                                  : "bg-amber-500/10 text-amber-700 dark:text-amber-400 ring-1 ring-amber-500/20",
                              )}
                              title={
                                isExpress
                                  ? frenchCopy("Rush-eligible: in-stock or ≤4-week lead — prioritised white-glove dispatch")
                                  : isStock
                                  ? frenchCopy("Ready for immediate white-glove dispatch")
                                  : frenchCopy("Made-to-order — lead time from workshop")
                              }
                            >
                              <span
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full",
                                  isExpress ? "bg-sky-500 animate-pulse" : isStock ? "bg-emerald-500" : "bg-amber-500",
                                )}
                              />
                              {tag.label}
                            </div>
                          );
                        })()}

                        {showRationale && (
                          <>
                            <div className="font-body text-[10px] text-foreground/70 italic mt-0.5 leading-snug">
                              {rationale}
                            </div>
                            {(rationaleDetail || rationale) && (
                              <div className="mt-1 flex items-center gap-2">
                                {rationaleDetail && (
                                  <button
                                    type="button"
                                    onClick={toggleDetail}
                                    aria-expanded={isExpanded}
                                    className="inline-flex items-center gap-1 font-body text-[9px] uppercase tracking-widest text-accent hover:text-accent/80 transition-colors"
                                  >
                                    <ChevronDown
                                      className={cn(
                                        "h-2.5 w-2.5 transition-transform",
                                        isExpanded && "rotate-180",
                                      )}
                                    />
                                    {isExpanded ? frenchCopy("Hide reasoning") : frenchCopy("Why this pick")}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const parts = [
                                      `${p.title}${p.designer_name ? ` — ${p.designer_name}` : ""}`,
                                      rationale,
                                      rationaleDetail || undefined,
                                    ].filter(Boolean) as string[];
                                    const text = parts.join("\n\n");
                                    try {
                                      await navigator.clipboard.writeText(text);
                                      toast.success(frenchCopy("Reasoning copied"));
                                    } catch {
                                      toast.error(frenchCopy("Could not copy to clipboard"));
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 font-body text-[9px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
                                  aria-label={frenchCopy("Copy reasoning for this pick")}
                                  title={frenchCopy("Copy reasoning")}
                                >
                                  <Copy className="h-2.5 w-2.5" />
                                  <FrenchText text={"Copy reasoning"} /></button>
                              </div>
                            )}
                            {rationaleDetail && isExpanded && (
                              <div className="mt-1 rounded-md border border-accent/30 bg-accent/[0.04] px-2 py-1.5 font-body text-[10.5px] text-foreground/80 leading-relaxed animate-fade-in">
                                {rationaleDetail}
                              </div>
                            )}
                          </>
                        )}
                        {assetsOpen.has(p.id) && (
                          <PickAssetDrawer pickId={p.id} title={p.title} />
                        )}
                      </div>
                      {status === "pending" && (
                        <div className="flex items-center gap-1.5 self-center shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleAssets(p.id)}
                            className={cn(
                              "inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-2 py-1 rounded border transition-all active:scale-95 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-accent/60",
                              assetsOpen.has(p.id)
                                ? "border-accent/50 bg-accent/10 text-accent"
                                : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30",
                            )}
                            aria-label={assetsOpen.has(p.id) ? frenchTemplate("Hide 3D and finishes for __MA_VALUE_0__", [p.title || frenchCopy("this pick")]) : frenchTemplate("Show 3D and finishes for __MA_VALUE_0__", [p.title || frenchCopy("this pick")])}
                            aria-pressed={assetsOpen.has(p.id)}
                            title={frenchCopy("3D model & fabric swatches")}
                          >
                            <Box className="h-2.5 w-2.5" />
                            3D
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleLock(p.id)}
                            disabled={isExcluded}
                            className={cn(
                              "inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-2 py-1 rounded border transition-all active:scale-95 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-accent/60",
                              isLocked
                                ? "bg-slate-700 text-amber-300 border-slate-600 hover:bg-slate-600"
                                : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30",
                              isExcluded && "opacity-40 cursor-not-allowed",
                            )}
                            aria-label={isLocked ? frenchTemplate("Unlock __MA_VALUE_0__", [p.title || frenchCopy("this pick")]) : frenchTemplate("Lock __MA_VALUE_0__ so re-generation keeps it", [p.title || frenchCopy("this pick")])}
                            aria-pressed={isLocked}
                            title={isLocked ? frenchCopy("Locked — re-generation will keep this piece") : frenchCopy("Lock this piece so re-generation keeps it")}
                          >
                            {isLocked ? <Check className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                            {isLocked ? frenchCopy("Locked") : frenchCopy("Lock")}
                          </button>
                          <button
                            type="button"
                            onClick={() => sendConciergePrefill(
                              buildSwapPrompt({
                                pick_id: p.id,
                                title: p.title,
                                designer_name: p.designer_name,
                                materials: p.materials,
                                category: (p as any).category ?? null,
                              }),
                              {
                                autoSend: true,
                                displayText: `Swap "${p.title}"${p.designer_name ? ` by ${p.designer_name}` : ""} for a similar piece in a darker, richer palette.`,
                              },
                            )}
                            className="inline-flex items-center gap-1 text-muted-foreground hover:text-accent text-[10px] uppercase tracking-wider px-2 py-1 rounded border border-border transition-all active:scale-95 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-accent/60 hover:border-foreground/30"
                            aria-label={frenchTemplate("Swap __MA_VALUE_0__ for a similar piece", [p.title || frenchCopy("this pick")])}
                            title={frenchCopy("Swap for a similar piece (darker wood / warmer finish)")}
                          >
                            <Repeat className="h-2.5 w-2.5" />
                            <FrenchText text={"Swap"} /></button>
                          <button
                            onClick={() => togglePick(p.id)}
                            className={cn(
                              "text-[10px] uppercase tracking-wider px-2 py-1 rounded border transition-all active:scale-95 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-accent/60",
                              isExcluded
                                ? "border-border text-foreground hover:text-accent hover:border-accent/40"
                                : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30",
                            )}
                            aria-label={isExcluded ? frenchCopy("Include") : frenchCopy("Exclude")}
                          >
                            {isExcluded ? frenchCopy("Add") : frenchCopy("Skip")}
                          </button>
                        </div>
                      )}

                    </li>
                  );
                })}
              </ul>
            </div>
          );
        });
      })()}
      {error && (
        <p className="font-body text-[11px] text-destructive mb-2">{error}</p>
      )}

      {/* Actions */}
      {status === "pending" && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className="mr-auto flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleRegenerateUnlocked}
              disabled={lockedVisible.length === 0 || unlockedVisibleCount === 0 || deltaLoading}
              className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/[0.06] text-accent font-body text-[11px] uppercase tracking-widest px-3 py-1.5 hover:bg-accent/15 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              title={
                lockedVisible.length === 0
                  ? frenchCopy("Lock at least one piece to re-align the rest")
                  : unlockedVisibleCount === 0
                  ? frenchCopy("Every included piece is locked")
                  : frenchTemplate("Re-align __MA_VALUE_0__ unlocked __MA_VALUE_1__; __MA_VALUE_2__ locked stay untouched", [unlockedVisibleCount, unlockedVisibleCount === 1 ? frenchCopy("piece") : frenchCopy("pieces"), lockedVisible.length])
              }
              aria-label={frenchCopy("Re-align unlocked pieces")}
            >
              {deltaLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
              <FrenchText text={"Re-align unlocked"} />{lockedVisible.length > 0 ? ` (${unlockedVisibleCount})` : ""}
            </button>

            <button
              type="button"
              onClick={handleSuggestOneMore}
              disabled={visiblePicks.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full border border-border text-muted-foreground font-body text-[11px] uppercase tracking-widest px-3 py-1.5 hover:text-foreground hover:bg-muted/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              title={frenchCopy("Ask the concierge to add one more piece that harmonises with the current selection")}
              aria-label={frenchCopy("Suggest one more piece")}
            >
              <PlusCircle className="h-3 w-3" />
              <FrenchText text={"Suggest one more"} /></button>
            <button
              type="button"
              onClick={handleValidate}
              disabled={pendingChangesCount === 0 || verdictLoading}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full font-body text-[11px] uppercase tracking-widest px-3 py-1.5 transition-colors",
                pendingChangesCount > 0
                  ? "bg-accent text-accent-foreground border border-accent hover:opacity-90"
                  : "border border-border text-muted-foreground/60 cursor-not-allowed",
              )}
              title={
                pendingChangesCount === 0
                  ? frenchCopy("No pending changes to validate — edit the draft first")
                  : frenchTemplate("Batch-review your __MA_VALUE_0__ pending manual __MA_VALUE_1__ against the brief", [pendingChangesCount, pendingChangesCount === 1 ? frenchCopy("change") : frenchCopy("changes")])
              }
              aria-label={frenchTemplate("Validate __MA_VALUE_0__ pending changes", [pendingChangesCount])}
            >
              {verdictLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <ShieldCheck className="h-3 w-3" />}
              <FrenchText text={"Validate changes"} />{pendingChangesCount > 0 ? ` (${pendingChangesCount})` : ""}
            </button>

          </div>
          <button
            onClick={handleDiscard}
            className="font-body text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground px-2.5 py-1.5 transition-colors"
          >
            <FrenchText text={"Discard"} /></button>
          <button
            onClick={handleApprove}
            disabled={visiblePicks.length === 0 || (isAppend && !selectedBoardId)}
            className="flex items-center gap-1.5 rounded-full bg-foreground text-background font-body text-[11px] uppercase tracking-widest px-3.5 py-1.5 hover:opacity-90 transition-opacity disabled:opacity-40"
          >
            <ApproveIcon className="h-3 w-3" />
            {approveLabel}
          </button>
        </div>
      )}

      {status === "committing" && (
        <div className="flex items-center justify-end gap-2 text-muted-foreground">
          <DotCircleLoader size="sm" className="h-3.5 w-3.5" />
          <span className="font-body text-[11px]">
            {isAppend ? frenchCopy("Adding to tearsheet…") : frenchCopy("Creating tearsheet…")}
          </span>
        </div>
      )}

      {status === "approved" && result && (
        <>
          <div className="flex items-center justify-between">
            <span className="font-body text-[11px] text-foreground/80">
              {isAppend ? (
                <>
                  <FrenchText text={"✓ Added "} />{result.added} {result.added === 1 ? frenchCopy("piece") : frenchCopy("pieces")}
                  {result.duplicates > 0 && frenchTemplate(" · __MA_VALUE_0__ already on board", [result.duplicates])}
                </>
              ) : (
                <><FrenchText text={"✓ Created with "} />{result.added} {result.added === 1 ? frenchCopy("piece") : frenchCopy("pieces")}</>
              )}
            </span>
            <Link
              to={result.url}
              onClick={() => {
                try { window.dispatchEvent(new Event("concierge:close")); } catch {}
              }}
              className="flex items-center gap-1 font-body text-[11px] uppercase tracking-widest text-accent hover:underline"
            >
              <FrenchText text={"Open"} /><ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          {/* Assign to project — only when the board has no project yet */}
          {!existingProjectId && !projectStepDone && (
            <ProjectAssignInline
              boardId={result.boardId}
              onResolved={handleProjectStepResolved}
            />
          )}

          {/* Project Deck pitch — once the auto-grouped project has 3+
              tearsheets, offer to compile them into a client-ready deck. */}
          {existingProjectId &&
            projectIdForDeck &&
            conciergeSession?.projectName && (
              <div className="mt-2 rounded-md border border-accent/40 bg-accent/[0.05] px-2.5 py-2 space-y-1.5">
                <div className="flex items-start gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                  {(projectBoardCount ?? 0) >= 3 ? (
                    <p className="font-body text-[11px] leading-snug text-foreground">
                      <FrenchText text={"You have "} />{projectBoardCount} <FrenchText text={" tearsheets in"} />{" "}
                      <strong>{conciergeSession.projectName}</strong><FrenchText text={". Compile them into a client-ready Project Presentation PDF?"} /></p>
                  ) : (
                    <p className="font-body text-[11px] leading-snug text-foreground/80">
                      <FrenchText text={"You need at least 3 tearsheets in"} />{" "}
                      <strong>{conciergeSession.projectName}</strong> <FrenchText text={" to compile a Project Presentation PDF. You currently have"} />{" "}
                      {projectBoardCount ?? 0}.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={deckPreviewLoading || deckBuilding || (projectBoardCount ?? 0) < 3}
                  onClick={() =>
                    (projectBoardCount ?? 0) >= 3 &&
                    openDeckPreview(projectIdForDeck, conciergeSession.projectName || "Project")
                  }
                  className="w-full flex items-center justify-center gap-1.5 rounded-md bg-foreground text-background px-2.5 py-1.5 font-body text-[10px] uppercase tracking-widest hover:opacity-90 transition disabled:opacity-40"
                >
                  {deckPreviewLoading ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  {deckPreviewLoading ? frenchCopy("Loading preview…") : frenchCopy("Preview Project Presentation")}
                </button>
              </div>
            )}
        </>
      )}


      {status === "discarded" && (
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <X className="h-3.5 w-3.5" />
          <span className="font-body text-[11px]"><FrenchText text={"Discarded"} /></span>
        </div>
      )}

      {/* Docked AI Insights sidebar (desktop only, portal-rendered). */}
      <TearsheetInsightsSidebar
        verdictLoading={verdictLoading}
        verdict={verdict}
        deltaLoading={deltaLoading}
        delta={delta}
        lockedItems={uniquePreview.filter((p) => locked.has(p.id) && !excluded.has(p.id))}
        keptUnlockedItems={uniquePreview.filter((p) => !locked.has(p.id) && !excluded.has(p.id))}
        previewById={previewById}
        onDismissVerdict={() => setVerdict(null)}
        onDismissDelta={() => setDelta(null)}
        onApplyRealignment={handleApplyRealignment}
        onFocusRow={focusRow}
      />

      {/* Project Deck preview — confirm slide list before creating the
          presentation and navigating to the builder. */}
      <Dialog open={!!deckPreview} onOpenChange={(o) => { if (!o && !deckBuilding) setDeckPreview(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-base">
              {deckPreview?.projectName || frenchCopy("Project")} <FrenchText text={" — Presentation preview"} /></DialogTitle>
            <DialogDescription className="font-body text-[11px] text-muted-foreground">
              <FrenchText text={"One slide per tearsheet in this project. Review the list, then confirm to open it in the presentation builder."} /></DialogDescription>
          </DialogHeader>
          <ol className="max-h-72 overflow-y-auto space-y-1.5 rounded-md border border-border/60 bg-muted/20 p-2">
            {deckPreview?.slides.map((s, i) => (
              <li
                key={s.boardId}
                className="flex items-start gap-2 rounded-sm bg-background/70 px-2 py-1.5"
              >
                <span className="font-body text-[10px] tabular-nums text-muted-foreground w-5 shrink-0">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-body text-[12px] text-foreground truncate">{s.title}</p>
                  <p className="font-body text-[10px] text-muted-foreground">
                    {s.productIds.length} {s.productIds.length === 1 ? frenchCopy("piece") : frenchCopy("pieces")}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <DialogFooter className="flex flex-row justify-end gap-2">
            <button
              type="button"
              disabled={deckBuilding}
              onClick={() => setDeckPreview(null)}
              className="rounded-md border border-border bg-background px-3 py-1.5 font-body text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground disabled:opacity-40"
            >
              <FrenchText text={"Cancel"} /></button>
            <button
              type="button"
              disabled={deckBuilding || !deckPreview || deckPreview.slides.length === 0}
              onClick={confirmBuildProjectDeck}
              className="flex items-center gap-1.5 rounded-md bg-foreground text-background px-3 py-1.5 font-body text-[11px] uppercase tracking-widest hover:opacity-90 disabled:opacity-40"
            >
              {deckBuilding ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
              {deckBuilding ? frenchCopy("Building…") : frenchCopy("Confirm & open builder")}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

