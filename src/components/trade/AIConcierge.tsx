import { usePublicLanguage } from "@/contexts/PublicLanguageValue";
import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { toDiscountFraction } from "@/lib/tradePricing";
import { felixThreadActivity, felixActivityTimestamp, type FelixThreadActivity } from "@/lib/felixThreadActivity";
import { shouldOfferArchitecturalIntake } from "@/lib/felixLayoutHandoff";
import { ProjectPicker } from "./ProjectPicker";
import { updateFelixProductSelection } from "@/lib/updateFelixProductSelection";
import { FelixQuoteSave } from "./concierge/FelixQuoteSave";
import { GuestContactCapture } from "./GuestContactCapture";
import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import { X, Send, Loader2, Sparkles, Minus, GripHorizontal, RotateCcw, Maximize2, Minimize2, Expand, Shrink, Palette, Check, Languages, Pencil, Paperclip, FileText, Download, FileDown, Copy, ShieldCheck, ListChecks, Eye, LayoutList, MessagesSquare, Plus, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { BriefBuilder, loadBriefDraftText, validateBriefDraft, type BriefBuilderHandle } from "@/components/trade/concierge/BriefBuilder";
import { ART_DECO_DISCOVERY_REPLY, evaluateFelixOnboardingGate, isHighLevelVisionStatement, hasRealBriefValue, type FelixBriefFacts } from "@/lib/felixOnboardingGate";
import { loadLockedFacts, mergeLockedFacts, persistLockedFacts, loadFactOverrides, persistFactOverrides, clearFactOverrides, applyFactOverrides, type FelixFactOverrides } from "@/lib/felixLockedFacts";
import { readPendingBespokeSync, clearBespokeSync, bespokeSyncConfirmation } from "@/lib/bespokeSync";
import { readPendingBespokeUploadCache, clearPendingBespokeUploadCache, pendingBespokeIntro } from "@/lib/pendingBespokeCache";
import { QuoteSummaryCardContainer } from "@/components/trade/QuoteSummaryCard";
import { BriefBubble, isBriefContent } from "@/components/trade/concierge/BriefBubble";
import brandCategoriesRaw from "@/data/brandCategories.json";

const SPEC_BRIEF_TEMPLATE = `Block 1 — Spatial & Project Context
PROJECT PROFILE: [typology, city/area]
ZONE: [room, ceiling height]
BUDGET: [currency and target range]
ENVIRONMENT: [humidity, sun exposure, glazing]
TIMELINE: Handover in [N] weeks (max lead time [N] weeks).

Block 2 — Hard Technical Parameters
TYPOLOGY: [e.g. sectional + accent chairs]
MAX FOOTPRINT: length ≤ [mm], depth ≤ [mm]
CLEARANCE: min [mm] perimeter pathway
MATERIALS: [performance criteria, exclusions]

Block 3 — Aesthetic & Visual DNA
VIBE: [e.g. Japandi-Luxe, Italian Minimalism]
REFERENCES: [e.g. Man of Parts / Collection Particulière]
PALETTE: [materials + finishes]

Block 4 — Output Execution Protocol
Return 3 layout configurations. For every piece, output a strict Architectural Specification Schedule:
Product Name · Designer · Exact mm Dimensions · Verified Finish Options · Lead Time · Cloudinary image URL · Supabase CAD/BIM URL.
No conversational intro.`;

// Detect a "project-scale" first-turn brief so the concierge can skip
// one-question intake and jump straight to the structured Brief Builder.
// Returns null when the message reads like a single-piece enquiry.
// Extract furniture typologies (sectional sofa, armchair, side table, etc.)
// from free-text so we can prefill Block 2 TYPOLOGY when the user has already
// named the pieces they're researching. Order matters: multi-word tokens
// ("side table", "floor lamp") must match before their generic parents
// ("table", "lamp") so plural/singular families are deduped correctly.
const FURNITURE_TOKEN_RE = /\b(sectional\s+sofas?|sectionals?|sofas?|settees?|loveseats?|accent\s+chairs?|arm\s*chairs?|lounge\s+chairs?|dining\s+chairs?|chairs?|side\s+tables?|coffee\s+tables?|dining\s+tables?|consoles?|desks?|tables?|benches|bench|stools?|ottomans?|poufs?|floor\s+lamps?|table\s+lamps?|pendants?|chandeliers?|sconces?|wall\s+lights?|lamps?|rugs?|mirrors?|cabinets?|sideboards?|credenzas?|shelving|bookcases?|dressers?|chests?|armoires?|beds?|headboards?|nightstands?|bedsides?)\b/gi;

function normalizeFurnitureToken(t: string): string {
  const s = t.toLowerCase().replace(/\s+/g, " ").trim();
  // Pluralize to a canonical plural form.
  if (/^sectional(\s+sofa)?s?$/.test(s)) return "sectional sofas";
  if (/^arm\s*chairs?$/.test(s)) return "armchairs";
  if (/^side\s+tables?$/.test(s)) return "side tables";
  if (/^coffee\s+tables?$/.test(s)) return "coffee tables";
  if (/^dining\s+tables?$/.test(s)) return "dining tables";
  if (/^floor\s+lamps?$/.test(s)) return "floor lamps";
  if (/^table\s+lamps?$/.test(s)) return "table lamps";
  if (/^accent\s+chairs?$/.test(s)) return "accent chairs";
  if (/^lounge\s+chairs?$/.test(s)) return "lounge chairs";
  if (/^dining\s+chairs?$/.test(s)) return "dining chairs";
  if (/^wall\s+lights?$/.test(s)) return "wall lights";
  // Generic singular→plural
  if (s.endsWith("y")) return s.slice(0, -1) + "ies";
  if (/(s|x|z|ch|sh)$/.test(s)) return s;
  if (s.endsWith("s")) return s;
  return s + "s";
}

// Suppress generic parents when a more specific sibling was already captured
// (e.g. drop "tables" when "side tables" or "coffee tables" is present).
function collapseFurnitureTokens(tokens: string[]): string[] {
  const set = new Set(tokens);
  const drop = (parent: string, ...children: string[]) => {
    if (children.some((c) => set.has(c))) set.delete(parent);
  };
  drop("tables", "side tables", "coffee tables", "dining tables");
  drop("chairs", "armchairs", "accent chairs", "lounge chairs", "dining chairs");
  drop("lamps", "floor lamps", "table lamps");
  drop("sofas", "sectional sofas");
  return Array.from(set);
}

// Sentences/clauses that explicitly defer a purchase should NOT contribute
// their furniture tokens to Typology. Examples:
//   "I'll select the rug and chandelier at a later date"
//   "excluding rugs and lighting"
//   "not the sofa for now"
//   "we'll pick the dining table later"
const DEFERRAL_RE = /\b(at a later (?:date|stage|time)|later on|later date|another time|down the (?:road|line)|for (?:a )?later|not (?:now|yet|for now)|(?:for|in) a later phase|excluding|except(?:\s+for)?|leaving out|skip(?:ping)?|omit(?:ting)?|will (?:select|pick|choose|source|find|decide|specify)\b[^.?!\n]*\b(later|another time|down the (?:road|line))|(?:pick|choose|select|source|specify|decide)\s+(?:on\s+)?(?:the\s+)?[^.?!\n]*\b(later|another time|down the (?:road|line)))\b/i;

function splitClauses(text: string): string[] {
  // Split on sentence terminators and newlines. Good enough for prose briefs.
  return text.split(/(?<=[.?!])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
}

function extractFurnitureTypology(text: string): string[] {
  if (!text) return [];
  const clauses = splitClauses(text);
  const kept = new Set<string>();
  const deferred = new Set<string>();
  for (const clause of clauses.length ? clauses : [text]) {
    const raw = clause.match(FURNITURE_TOKEN_RE) || [];
    const normalized = raw.map(normalizeFurnitureToken);
    const isDeferred = DEFERRAL_RE.test(clause);
    for (const tok of normalized) {
      if (isDeferred) deferred.add(tok);
      else kept.add(tok);
    }
  }
  // A token confirmed in any non-deferred clause wins over a deferred mention.
  // A token that appears ONLY in deferred clauses is dropped.
  return collapseFurnitureTokens(Array.from(kept));
}

function extractRoomFootprint(text: string): string | null {
  const m = text.replace(/\s+/g, " ").match(/\b(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(m|cm|mm)?\b/i);
  if (!m) return null;
  const unit = (m[3] || "m").toLowerCase();
  const toMm = (n: number) => unit === "mm" ? n : unit === "cm" ? n * 10 : n * 1000;
  const a = toMm(parseFloat(m[1]));
  const b = toMm(parseFloat(m[2]));
  return `length ≤ ${Math.max(a, b)}mm, depth ≤ ${Math.min(a, b)}mm`;
}

function extractCeilingLabel(text: string): string | null {
  const m = text.replace(/\s+/g, " ").match(/(?:(\d+(?:\.\d+)?)\s*(m|cm|mm|["'])\s*(?:high\s*)?ceiling|ceiling(?:\s*height)?(?:\s*of)?\s*(\d+(?:\.\d+)?)\s*(m|cm|mm|["']))/i);
  if (!m) return null;
  const v = m[1] || m[3];
  const u = (m[2] || m[4] || "m").toLowerCase();
  return `${v}${u} ceiling`;
}

function extractVibeLabel(text: string): string | null {
  const m = text.replace(/\s+/g, " ").match(/\b(?:in|with)\s+(?:an?\s+)?((?:(?!\b(?:in|with)\b)[a-z-]+\s+){0,6}[a-z-]+)\s+(?:manner|style|vibe|atmosphere|aesthetic)\b/i);
  return m ? m[1].replace(/\s+/g, " ").trim().toLowerCase() : null;
}

const CATALOGUE_BRANDS = Array.from(
  new Set(Object.values(brandCategoriesRaw).flat().filter((name): name is string => typeof name === "string" && !!name.trim()))
).sort((a, b) => b.length - a.length);

function normalizeBrandScanText(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function escapeBrandRe(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractExplicitReferenceBrands(text: string): string[] {
  if (!text.trim()) return [];
  const haystack = normalizeBrandScanText(text);
  const found: string[] = [];
  const seen = new Set<string>();
  for (const brand of CATALOGUE_BRANDS) {
    const normalizedBrand = normalizeBrandScanText(brand);
    const re = new RegExp(`(^|[^a-z0-9])${escapeBrandRe(normalizedBrand)}([^a-z0-9]|$)`, "i");
    if (!re.test(haystack)) continue;
    const key = normalizedBrand;
    if (seen.has(key)) continue;
    seen.add(key);
    found.push(brand);
  }
  return found;
}

function detectProjectScale(
  message: string,
  priorUserTurns: number = 0,
): { typology: string; city: string; country: string; zones: string[]; timelineWeeks: number | null; furniture: string[]; maxFootprint: string | null; ceiling: string | null; vibe: string | null } | null {
  if (!message) return null;
  const text = message.trim();

  // Strong typology keywords (GCB, penthouse, villa, etc.) reveal project scale
  // even in shortish messages like "a GCB living room" — but the trigger is
  // gated on both message length AND how many turns the user has taken so the
  // brief doesn't slam open on a passing mention.
  //
  //   • Turn 1 (priorUserTurns = 0): require 25 chars regardless — let the
  //     concierge qualify conversationally first.
  //   • Turn 2 (priorUserTurns = 1): require 14 chars + strong keyword. Blocks
  //     casual mentions like "a GCB?" (7), "not a GCB" (9), "GCB living" (10)
  //     while allowing "a GCB living room" (17), "GCB in Singapore" (16).
  //   • Turn 3+ (priorUserTurns ≥ 2): require 10 chars + strong keyword. By
  //     now the user has clearly committed to the topic.
  //
  // Also reject explicit negations ("not a GCB", "isn't a villa") which would
  // otherwise trip the keyword regex.
  const negationRe = /\b(not|isn'?t|aren'?t|no|never|without)\s+(?:a\s+|an\s+|the\s+)?(?:gcb|gbc|good class bungalow|bungalow|penthouse|pavilion|villa|townhouse|brown[- ]?stone|loft)\b/i;
  if (negationRe.test(text)) return null;

  // Accept common typo "GBC" as GCB (Good Class Bungalow) — Singapore-only.
  const strongTypologyRe = /\b(gcb|gbc|good class bungalow|bungalow|penthouse|pavilion|villa|townhouse|brown[- ]?stone|loft)\b/i;
  const hasStrongTypology = strongTypologyRe.test(text);
  const minLen = hasStrongTypology
    ? priorUserTurns >= 2 ? 10 : priorUserTurns >= 1 ? 14 : 25
    : 25;
  if (text.length < minLen) return null;

  const keywordRe = /\b(gcb|gbc|good class bungalow|bungalow|penthouse|whole[- ]?home|whole[- ]?house|multi[- ]?room|pavilion|villa|townhouse|brown[- ]?stone|residence|to furnish|full home furnishing|entire (?:home|residence|apartment|villa|house))\b/i;
  const projectPhraseRe = /\bi(?:'m| am|'ve| have)\s+(?:got\s+)?(?:a |an )?(?:new\s+)?project\b/i;
  const zoneWords = ["living", "dining", "kitchen", "bedroom", "master", "study", "library", "foyer", "entryway", "powder", "guest", "family", "media", "lounge", "terrace", "garden", "pool", "bar", "home office", "office"];
  const zoneRe = new RegExp(`\\b(${zoneWords.join("|")})\\b`, "gi");
  const zoneMatches = Array.from(new Set((text.match(zoneRe) || []).map((z) => z.toLowerCase())));
  const longMultiZone = text.length > 120 && zoneMatches.length >= 2;

  // Extra trigger: an explicit room dimension ("6x5m", "6 x 5 m", "6×5m")
  // paired with either a strong typology keyword OR ≥2 furniture typologies
  // named in the same message — signals a real furnishing brief even when
  // only one zone is mentioned.
  const hasRoomDimensions = /\b\d{1,2}\s*[x×]\s*\d{1,2}\s*m\b/i.test(text);
  const furnitureCount = extractFurnitureTypology(text).length;
  const dimensionsBrief = hasRoomDimensions && (hasStrongTypology || furnitureCount >= 2 || zoneMatches.length >= 1);

  if (!keywordRe.test(text) && !projectPhraseRe.test(text) && !longMultiZone && !dimensionsBrief) return null;

  // Bare location reply guard — messages that are essentially just a city or
  // "in <city>" fragment must NEVER open the Brief Builder, even if a prior
  // turn contained a typology keyword. `detectProjectScale` runs on the
  // current turn's text; short location-only replies have no independent
  // brief signal and should stay in conversational qualification.
  const bareLocationRe = /^\s*(?:in |at |located in |from |it'?s (?:in|at) )?[A-Z][a-zA-Z' -]+(?:,\s*[A-Z][a-zA-Z' -]+)?[.!?]?\s*$/;
  if (text.length < 40 && bareLocationRe.test(text) && !hasStrongTypology && zoneMatches.length === 0 && furnitureCount === 0 && !hasRoomDimensions) {
    return null;
  }

  // Multi-signal gate — even when a strong typology keyword matches, require
  // at least two independent signals so a terse "a villa" or "villa in Miami"
  // reply doesn't auto-open the Architectural Brief. `projectPhraseRe`,
  // `longMultiZone`, and `dimensionsBrief` are already strong composite
  // signals and bypass this gate.
  const wkMatch = /(\d{1,3})\s*(?:-|\s)?\s*week/i.test(text);
  const moMatch = /(\d{1,2})\s*month/i.test(text);
  const signalCount =
    (hasStrongTypology ? 1 : 0) +
    (zoneMatches.length >= 1 ? 1 : 0) +
    (furnitureCount >= 1 ? 1 : 0) +
    (hasRoomDimensions ? 1 : 0) +
    (wkMatch || moMatch ? 1 : 0) +
    // Procurement language ("gathering FF&E information") signals a real
    // furnishing brief even when no individual furniture piece is named.
    (/\bff\s*&\s*e\b/i.test(text) ? 1 : 0);
  const strongComposite = projectPhraseRe.test(text) || longMultiZone || dimensionsBrief;
  if (!strongComposite && signalCount < 2) return null;

  const isGCB = /\b(gcb|gbc|good class bungalow)\b/i.test(text);
  const typology = isGCB ? "GCB (Good Class Bungalow)"
    : /\bpenthouse\b/i.test(text) ? "Penthouse"
    : /\bvilla\b/i.test(text) ? "Villa"
    : /\bbungalow\b/i.test(text) ? "Bungalow"
    : /\bpavilion\b/i.test(text) ? "Pavilion"
    : /\bbrown[- ]?stone\b/i.test(text) ? "Brownstone"
    : /\bapartment\b/i.test(text) ? "Apartment"
    : /\btownhouse\b/i.test(text) ? "Townhouse"
    : /\bloft\b/i.test(text) ? "Loft"
    : /\bresidence\b/i.test(text) ? "Private residence"
    : zoneMatches.length ? `${zoneMatches[0].charAt(0).toUpperCase() + zoneMatches[0].slice(1)} project`
    : "Multi-room residence";

  // GCB is a Singapore-only typology — default city/country when the user
  // hasn't spelled it out.
  let city = "";
  let country = "";
  if (isGCB) {
    city = "Singapore";
    country = "Singapore";
  }
  const cityMatch = text.match(/\b(?:in|at|located in)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2})\b/);
  if (cityMatch) city = cityMatch[1];

  // Timeline: "handover in 12 weeks", "in 6 weeks", "6-week", "3 months"
  let timelineWeeks: number | null = null;
  const wk = text.match(/(\d{1,3})\s*(?:-|\s)?\s*week/i);
  const mo = text.match(/(\d{1,2})\s*month/i);
  if (wk) timelineWeeks = parseInt(wk[1], 10);
  else if (mo) timelineWeeks = parseInt(mo[1], 10) * 4;

  const furniture = extractFurnitureTypology(text);
  return {
    typology,
    city,
    country,
    zones: zoneMatches,
    timelineWeeks,
    furniture,
    maxFootprint: extractRoomFootprint(text),
    ceiling: extractCeilingLabel(text),
    vibe: extractVibeLabel(text),
  };
}

type ProjectScale = NonNullable<ReturnType<typeof detectProjectScale>>;

/**
 * Curated TYPOLOGY baselines used when the conversation carries a clear
 * property/zone context ("full brownstone", "gathering FF&E ideas") but names
 * no concrete pieces yet. Leaving TYPOLOGY blank fails brief validation, so we
 * seed an editable, high-end default instead.
 */
const ZONE_TYPOLOGY_BASELINES: Array<{ match: RegExp; value: string }> = [
  { match: /\b(living|lounge|family|media)\b/i, value: "Living and lounge seating, custom tables, architectural accent lighting" },
  { match: /\b(dining)\b/i, value: "Dining tables, dining chairs, sideboards, architectural accent lighting" },
  { match: /\b(bedroom|master|guest)\b/i, value: "Beds and headboards, bedside tables, lounge seating, accent lighting" },
  { match: /\b(study|library|office)\b/i, value: "Desks, task and lounge seating, shelving, accent lighting" },
  { match: /\b(foyer|entryway)\b/i, value: "Console tables, accent seating, mirrors, architectural accent lighting" },
];

const DEFAULT_RESIDENTIAL_TYPOLOGY =
  "Living and lounge seating, custom tables, architectural accent lighting";

/**
 * Derive a sensible TYPOLOGY string from the property type and zone context
 * when no explicit furniture nouns were mentioned.
 */
function baselineTypologyForContext(scale: ProjectScale, context: string): string | null {
  const zoneText = [...(scale.zones || []), scale.typology, context].filter(Boolean).join(" ");
  for (const { match, value } of ZONE_TYPOLOGY_BASELINES) {
    if (match.test(zoneText)) return value;
  }
  // Broad procurement language or any recognised residential typology still
  // deserves a curated baseline rather than an empty field.
  const broadIntent = /\b(ff\s*&\s*e|furnish|furnishing|fit[- ]?out|whole[- ]?home|whole[- ]?house|full\s+(?:home|house|apartment|residence)|ideas)\b/i;
  const residential = /\b(gcb|bungalow|penthouse|villa|pavilion|townhouse|brown[- ]?stone|brownstone|apartment|loft|residence|multi-room)\b/i;
  if (broadIntent.test(zoneText) || residential.test(zoneText)) return DEFAULT_RESIDENTIAL_TYPOLOGY;
  return null;
}

/**
 * Build the prefilled Architectural Brief text from detected project-scale
 * signals. Shared by the client-side auto-open path and the announcement
 * fallback so both produce an identical structured draft.
 */
function composeBriefPrefill(
  scale: ProjectScale,
  city: string,
  country: string,
  priorFurnitureText: string,
  currentText: string,
): string {
  const profileLine = [scale.typology, [city, country].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).join(", ")]
    .filter(Boolean)
    .join(", ");
  let prefilled = SPEC_BRIEF_TEMPLATE.replace("[typology, city/area]", profileLine || "[typology, city/area]");

  const zoneLine = scale.zones.length
    ? `${scale.zones.map((z) => z.charAt(0).toUpperCase() + z.slice(1)).join(", ")}${scale.ceiling ? ` — ${scale.ceiling}` : " — ceiling height [mm]"}`
    : null;
  if (zoneLine) {
    prefilled = prefilled.replace("[room, ceiling height]", zoneLine);
  }
  if (scale.timelineWeeks) {
    prefilled = prefilled.replace(
      "Handover in [N] weeks (max lead time [N] weeks).",
      `Handover in ${scale.timelineWeeks} weeks (max lead time [N] weeks).`,
    );
  }
  if (scale.maxFootprint) {
    prefilled = prefilled.replace("length ≤ [mm], depth ≤ [mm]", scale.maxFootprint);
  }
  if (scale.vibe) {
    prefilled = prefilled.replace("[e.g. Japandi-Luxe, Italian Minimalism]", scale.vibe);
  }

  // Merge furniture typologies from the current message + every prior user
  // turn so pieces named earlier still land in Block 2 TYPOLOGY.
  const explicitReferenceBrands = extractExplicitReferenceBrands([currentText, priorFurnitureText].filter(Boolean).join(" \n "));
  const mergedFurniture = collapseFurnitureTokens(
    Array.from(new Set([...(scale.furniture || []), ...extractFurnitureTypology(priorFurnitureText)])),
  );
  const typologyValue = mergedFurniture.length
    ? mergedFurniture.join(", ")
    : baselineTypologyForContext(scale, [currentText, priorFurnitureText].filter(Boolean).join(" \n "));
  if (typologyValue) {
    prefilled = prefilled.replace(
      "[e.g. sectional + accent chairs]",
      typologyValue,
    );
  }
  if (explicitReferenceBrands.length) {
    prefilled = prefilled.replace(
      "[e.g. Man of Parts / Collection Particulière]",
      explicitReferenceBrands.join(" / "),
    );
  }
  return prefilled;
}


import { useLocation, useNavigate } from "@/lib/router-compat";
import { cn } from "@/lib/utils";
import { streamConcierge, type ChatMessage, type ChatContentPart, type TearsheetProposal, type QuoteProposal, type FfeProposal, type VisualizationBriefProposal, type ConciergeProposal, type AppliedConstraintsEvent, type MoodboardSignalsEvent, type PickPreview } from "@/lib/tradeConciergeStream";
import { TearsheetProposalCard } from "@/components/trade/concierge/TearsheetProposalCard";
import { CuratedInventoryGrid } from "@/components/trade/CuratedInventoryGrid";
import { ProjectBoardDrawer } from "@/components/trade/ProjectBoardDrawer";

import { ProactiveTearsheetCard, type ProactiveTearsheetData } from "@/components/trade/concierge/ProactiveTearsheetCard";
import { felixQuantity, felixQuoteTotals, formatFelixMoney } from "@/lib/felixQuoteQuantity";
import { FelixQuoteDownload } from "@/components/trade/concierge/FelixQuoteDownload";
import { QuoteProposalCard } from "@/components/trade/concierge/QuoteProposalCard";
import { FfeProposalCard } from "@/components/trade/concierge/FfeProposalCard";
import { VisualizationBriefCard, VIZ_BRIEF_INCOMING_KEY } from "@/components/trade/concierge/VisualizationBriefCard";
import { PendingProposalSkeleton } from "@/components/trade/concierge/PendingProposalSkeleton";
import { CuratedGridSkeleton } from "@/components/trade/concierge/CuratedGridSkeleton";
import { EscalationCard } from "@/components/trade/concierge/EscalationCard";
import { SpecScheduleBlock } from "@/components/trade/concierge/SpecScheduleBlock";
import { collectSchedulePicks, compileSpecSchedule, renderSpecSchedulePdf } from "@/lib/specScheduleExport";
import { LayoutComparisonGrid } from "@/components/trade/concierge/LayoutComparisonGrid";

/** Pulls the "Aesthetic & Visual DNA" (VIBE) line out of a structured brief. */
function extractBriefVibe(text?: string | null): string | null {
  if (!text) return null;
  const m = String(text).match(/^\s*(?:VIBE|DESIGN PROFILE|STYLE)\s*[:—-]\s*(.+)$/im);
  const v = m?.[1]?.trim();
  return v ? v : null;
}

const HELD_TEARSHEET_RE = /(?:I[’']m going to hold the tearsheet|hold the tearsheet rather than)/i;
const LAYOUT_INTRO_RE = /^I have structured your brief and generated three distinct custom configurations for your .+ project below\./i;
const LAYOUT_CONFIRMATION_RE = /^Excellent choice\. I have locked in .+ for your layout workspace\./i;

function layoutProjectLabel(text?: string | null, context = ""): string {
  const source = String(text || "");
  const profile = source.match(/^\s*PROJECT PROFILE\s*[:—-]\s*(.+)$/im)?.[1]?.trim() || "";
  const vibe = extractBriefVibe(source) || "";
  const profileParts = profile.split(",").map((part) => part.trim()).filter(Boolean);
  const profileLocation = profileParts.length > 1 ? profileParts.slice(1).join(", ") : "";
  const contextualLocation = context.match(/\b([A-Z][A-Za-z'-]+(?:\s+[A-Z][A-Za-z'-]+){0,2})\s+(?:brownstone|townhouse|penthouse|residence|apartment|loft)\b/)?.[1]?.trim() || "";
  const sessionLocation = getConciergeSession()?.projectCity?.trim() || "";
  const location = profileLocation || contextualLocation || sessionLocation;
  if (location && vibe && location.toLocaleLowerCase() === vibe.toLocaleLowerCase()) return vibe;
  return [location, vibe].filter(Boolean).join(" ").trim() || "architectural";
}

function clearBriefResultState(items: TimelineItem[]): TimelineItem[] {
  return items.filter((item) => {
    if (item.kind === "layout_options" || item.kind === "pending_proposal" || item.kind === "retry" || item.kind === "proposal" || item.kind === "quote_proposal" || item.kind === "ffe_proposal") return false;
    if (item.kind !== "msg" || item.role !== "assistant") return true;
    return !HELD_TEARSHEET_RE.test(item.content || "")
      && !LAYOUT_INTRO_RE.test(item.content || "")
      && !LAYOUT_CONFIRMATION_RE.test(item.content || "");
  });
}

import { parseSlashCommand, SLASH_COMMAND_HELP } from "@/lib/conciergeSlashCommands";
import { openHandoffChannel } from "@/lib/conciergeHandoff";
import { useConciergeSession } from "@/hooks/useConciergeSession";
import { buildSpecSchedule, type SpecScheduleItem } from "@/lib/specScheduleBuilder";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import CopyTearsheetLink from "@/components/trade/CopyTearsheetLink";
import { MatchBadge, parseMatchTail, inlineSignalsIntoMatchLines } from "@/components/trade/concierge/MatchBadge";
import { buildSeedDirective } from "@/lib/conciergePrefill";
import { isAttachmentPlaceholderText, buildAttachmentSystemNote } from "@/lib/attachmentIntent";
import {
  conciergeCopy,
  conciergeStatusCopy,
  isOnboardingActionPrompt,
  localizeOnboardingActions,
  localizeOnboardingMessage,
  translateWelcomeMessage,
} from "@/lib/conciergeI18n";

export type ConciergeQuickAction = { label: string; prompt: string; primary?: boolean };

export type TimelineAttachment = { name: string; kind: "image" | "pdf"; previewUrl?: string };
type PendingProposalTool =
  | "propose_tearsheet"
  | "add_to_tearsheet"
  | "draft_quote"
  | "add_to_quote"
  | "propose_ffe_rows"
  | "prepare_visualization_brief";
type TimelineItem =
  | { kind: "msg"; role: "user" | "assistant"; content: string; actions?: ConciergeQuickAction[]; onboarding?: boolean; entrance?: "brief-response" | "bespoke-sync"; sourceContent?: string; sourceActions?: ConciergeQuickAction[]; designDirectorCtas?: DesignDirectorCtaLabel[]; attachments?: TimelineAttachment[]; appliedConstraints?: AppliedConstraintsEvent; moodboardSignals?: MoodboardSignalsEvent; briefSubmit?: boolean }
  | { kind: "proposal"; proposal: TearsheetProposal; resolved?: "approved" | "discarded"; excluded?: string[]; locked?: string[]; newPickIds?: string[]; sourceOrigin?: "source" }
  | { kind: "quote_proposal"; proposal: QuoteProposal; resolved?: "approved" | "discarded" }
  | { kind: "ffe_proposal"; proposal: FfeProposal; resolved?: "approved" | "discarded" }
  | { kind: "viz_brief"; proposal: VisualizationBriefProposal; resolved?: "opened" | "discarded" }
  | { kind: "pending_proposal"; tool: PendingProposalTool; toolCallId: string | null; index: number }
  | { kind: "escalation"; sentiment: string; intent: string; excerpt: ChatMessage[]; resolved?: "requested" | "dismissed" }
  | { kind: "retry"; text: string; reason: string; stage?: Stage }
  | { kind: "spec_schedule"; zone: string; markdown: string }
  | { kind: "layout_options"; id: string; selected?: number | null; styleInput?: string | null }
  | { kind: "proactive_tearsheet"; data: import("@/components/trade/concierge/ProactiveTearsheetCard").ProactiveTearsheetData; resolved?: "generated" | "boarded" | "dismissed" }
  | {
      kind: "quote_card";
      id: string;
      state: "loading" | "ready";
      projectName: string;
      concept?: string;
      shippingHub?: string;
      lineItems?: Array<{ group: string; label: string; amount: number }>;
      logistics?: Array<{ label: string; amount: number | "included" }>;
      discountPct?: number;
      totalCents?: number;
      resolved?: "downloaded" | "sent";
    }
  | {
      kind: "quote_summary";
      id: string;
      projectId: string;
      projectName: string;
      baseItems: Array<{ name: string; price: number }>;
      resolved?: "downloaded" | "sent";
    };



import {
  type Stage,
  type Tone,
  type Lang,
  TONES,
  tonesFor,
  loadTone,
  saveTone,
  LANGUAGES,
  loadLang,
  saveLang,
  stageFromPath,
  greetingForContext,
  PUBLIC_GREETING,
  qualifierSystemNote,
  quickClientProfile,
  toneSystemNote,
  loadName,
  saveName,
  sanitizeName,
  nameSystemNote,
  DEFAULT_NAME,
} from "./conciergeGreeting";
import { supabase } from "@/integrations/supabase/client";
import { CnBriefViewingModal } from "@/components/trade/CnBriefViewingModal";
import { useStudio } from "@/hooks/useStudio";
import { useAuth } from "@/hooks/useAuth";
import { useTradeDiscount } from "@/hooks/useTradeDiscount";
import { getConciergeSession, updateConciergeSession } from "@/hooks/useConciergeSession";
import { extractProjectCityFromAssistant } from "@/lib/projectCityDetect";
import { validateFelixLogic } from "@/lib/validateFelixLogic";
import { detectUrgency } from "@/lib/urgencyDetect";

// Opening suggestions for the public concierge — shown only while the
// conversation has not started yet. Each entry is sent verbatim when tapped.
const PUBLIC_CONCIERGE_STARTERS: string[] = [
  "What materials and finishes define the pieces in the apartment?",
  "Which designers are featured in the apartment?",
  "What is Maison Affluency's design philosophy?",
];


const hasWelcomeActions = (actions: ConciergeQuickAction[] | undefined) =>
  !!actions?.some((action) => isOnboardingActionPrompt(action.prompt));

const legacyAttachmentPlaceholderRe = /^\(shared a file\)/i;
const attachmentFailureReplyRe = /(?:couldn['’]?t|could not|can['’]?t|cannot)\s+view|vision model is momentarily busy|received your attachment/i;

const sanitizeTimelineForAttachments = (items: TimelineItem[]) =>
  items.filter((item) => {
    if (item?.kind !== "msg") return true;
    if (item.role === "user" && legacyAttachmentPlaceholderRe.test(item.content || "")) return false;
    if (item.role === "assistant" && attachmentFailureReplyRe.test(item.content || "")) return false;
    return true;
  }).map((item) => {
    if (item?.kind !== "msg" || item.role !== "assistant" || !item.moodboardSignals) return item;
    const { moodboardSignals: _hiddenUploadSignals, ...cleanItem } = item;
    return cleanItem;
  });

const VISUAL_SOURCING_CONTEXT_KEY = "concierge:lastVisualSourcingContext";

const DESIGN_DIRECTOR_CTA_LABELS = [
  "Source Similar Pieces",
  "Generate Custom Quote",
  "Match Finishes",
  "Forward to Human Concierge",
  "Upload a Visual Mood Board Instead",
  "Return to Atelier Chat",
  "View My Open Requests",
  "Yes, Schedule Morning Call",
  "No, Standard Updates Are Fine",
] as const;

type DesignDirectorCtaLabel = typeof DESIGN_DIRECTOR_CTA_LABELS[number];

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const DESIGN_DIRECTOR_CTA_PATTERN = DESIGN_DIRECTOR_CTA_LABELS.map(escapeRegExp).join("|");
const DESIGN_DIRECTOR_CTA_START_RE = new RegExp(
  `^[\\s>]*(?:(?:[-*+]|\\d+[.)])[\\s]+)?(?:\\*{1,3}|_{1,3})?[\\s]*\\\\?[\\[(]?[\\s]*(${DESIGN_DIRECTOR_CTA_PATTERN})[\\s]*\\\\?[\\])]?(?:[\\s]*(?:\\*{1,3}|_{1,3}))?(?:[\\s]+.*)?$`,
  "i",
);
const DESIGN_DIRECTOR_CTA_ANY_RE = new RegExp(`(${DESIGN_DIRECTOR_CTA_PATTERN})`, "gi");

const REDUNDANT_INTERFACE_ACTION_PATTERNS = [
  /^generate\s+(?:official\s+)?(?:pdf\s+)?tear\s*sheet$/i,
  /^download\s+(?:official\s+)?pdf\s+tear\s*sheet$/i,
  /^(?:open|view|launch)\s+(?:the\s+)?(?:interactive\s+)?3d(?:\s+model|\s+viewer)?$/i,
  /^make\s+(?:the\s+)?selection\s+dynamic$/i,
  /^(?:lock|unlock|swap)\s+(?:selection|item|piece)$/i,
  /^add\s+to\s+project\s+board$/i,
];

function normalizeActionLabel(value: string): string {
  return value
    .replace(/[\u00a0\u200b]/g, " ")
    .replace(new RegExp("\\\\([\\[\\]\\(\\)])", "g"), "$1")
    .replace(/^[\s>]*(?:(?:[-*+]|\d+[.)])\s+)?/, "")
    .replace(/[*_`]/g, "")
    .replace(new RegExp("[\\[\\]\\(\\){}]", "g"), " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isRedundantInterfaceActionText(value: string): boolean {
  const raw = value.replace(/[\u00a0\u200b]/g, " ").trim();
  if (!raw) return false;
  const bracketLabels = Array.from(raw.matchAll(/\[\s*([^\]]{2,80})\s*\]/g)).map((m) => normalizeActionLabel(m[1]));
  if (bracketLabels.some((label) => REDUNDANT_INTERFACE_ACTION_PATTERNS.some((re) => re.test(label)))) return true;
  const normalized = normalizeActionLabel(raw);
  return REDUNDANT_INTERFACE_ACTION_PATTERNS.some((re) => re.test(normalized));
}

function stripRedundantInterfaceActionsFromText(raw: string): string {
  return raw
    .split(/\r?\n/)
    .filter((line) => !isRedundantInterfaceActionText(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function canonicalDesignDirectorCtaLabel(value: string): DesignDirectorCtaLabel | null {
  const normalized = value.toLowerCase().replace(/\s+/g, " ").trim();
  return DESIGN_DIRECTOR_CTA_LABELS.find((label) => label.toLowerCase() === normalized) ?? null;
}

function collectDesignDirectorCtaLabels(raw: string): DesignDirectorCtaLabel[] {
  const labels: DesignDirectorCtaLabel[] = [];
  const seen = new Set<DesignDirectorCtaLabel>();
  DESIGN_DIRECTOR_CTA_ANY_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = DESIGN_DIRECTOR_CTA_ANY_RE.exec(raw)) !== null) {
    const canonical = canonicalDesignDirectorCtaLabel(match[1]);
    if (canonical && !seen.has(canonical)) {
      seen.add(canonical);
      labels.push(canonical);
    }
  }
  return labels;
}

function isDesignDirectorCtaText(value: string): boolean {
  const normalized = value
    .replace(/[\u00a0\u200b]/g, " ")
    .replace(/\\([\[\]()])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return false;
  DESIGN_DIRECTOR_CTA_START_RE.lastIndex = 0;
  if (DESIGN_DIRECTOR_CTA_START_RE.test(normalized)) return true;

  const withoutLabels = normalized
    .replace(DESIGN_DIRECTOR_CTA_ANY_RE, "")
    .replace(/(?:^|\s)(?:[-*+]|\d+[.)])(?=\s|$)/g, " ")
    .replace(/[\[\](){}*_`>•·,.;:|—–\-\s]/g, "")
    .trim();
  return collectDesignDirectorCtaLabels(normalized).length > 0 && withoutLabels.length === 0;
}

function extractDesignDirectorCtas(raw: string): { body: string; labels: DesignDirectorCtaLabel[] } {
  const labels: DesignDirectorCtaLabel[] = [];
  const seen = new Set<DesignDirectorCtaLabel>();
  const bodyLines: string[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const normalizedLine = line.replace(/[\u00a0\u200b]/g, " ");
    const isCtaLine = isDesignDirectorCtaText(normalizedLine);
    if (!isCtaLine) {
      bodyLines.push(line);
      continue;
    }

    for (const canonical of collectDesignDirectorCtaLabels(normalizedLine)) {
      if (!seen.has(canonical)) {
        seen.add(canonical);
        labels.push(canonical);
      }
    }
  }

  // Final fallback: if Markdown parsing or server formatting put escaped
  // bracket CTAs in a single paragraph, keep the body clean and still expose
  // the actions as chips below the response.
  for (const canonical of collectDesignDirectorCtaLabels(raw)) {
    if (!seen.has(canonical)) {
      seen.add(canonical);
      labels.push(canonical);
    }
  }

  return {
    body: bodyLines
      .filter((line) => !isDesignDirectorCtaText(line))
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
    labels,
  };
}

function stripDesignDirectorCtasFromTimeline(items: TimelineItem[]): TimelineItem[] {
  let changed = false;
  const next = items.map((item) => {
    if (item.kind !== "msg" || item.role !== "assistant" || !item.content) return item;
    const sourceContent = item.sourceContent || item.content;
    const extracted = extractDesignDirectorCtas(sourceContent);
    const cleanBody = stripRedundantInterfaceActionsFromText(extracted.body);
    if (extracted.labels.length === 0 && cleanBody === item.content) return item;
    changed = true;
    return { ...item, content: cleanBody, sourceContent, designDirectorCtas: extracted.labels };
  });
  return changed ? next : items;
}

function markdownTextFromChildren(children: React.ReactNode): string {
  return React.Children.toArray(children)
    .map((child: any) => {
      if (typeof child === "string" || typeof child === "number") return String(child);
      if (child?.props?.children) return markdownTextFromChildren(child.props.children);
      return "";
    })
    .join("")
    .trim();
}

const buildVisualSourcingContext = (ev: MoodboardSignalsEvent): string => {
  const lines = [
    ev.kind ? `upload kind: ${ev.kind.replace(/_/g, " ")}` : null,
    ev.room_type ? `room: ${ev.room_type}` : null,
    ev.style?.length ? `style: ${ev.style.join(", ")}` : null,
    ev.palette?.length ? `palette: ${ev.palette.join(", ")}` : null,
    ev.materials?.length ? `materials: ${ev.materials.join(", ")}` : null,
    ev.subcategories?.length ? `visible object cues, not required typologies: ${ev.subcategories.join(", ")}` : ev.categories?.length ? `visible object cues, not required categories: ${ev.categories.join(", ")}` : null,
    ev.designer_hints?.length ? `designer hints: ${ev.designer_hints.join(", ")}` : null,
    ev.notes ? `notes: ${ev.notes}` : null,
  ].filter(Boolean);
  return lines.join(" · ").slice(0, 1200);
};

const getStoredVisualSourcingContext = (): string => {
  try { return sessionStorage.getItem(VISUAL_SOURCING_CONTEXT_KEY)?.trim() || ""; } catch { return ""; }
};

const BRIEF_ACTIVE_STORAGE_KEY = "concierge:briefBuilder:active";
const isStructuredBriefText = (value: string): boolean =>
  isBriefContent(value) || /^\s*Block\s+\d+\s*[—-]/im.test(value);


export type ConciergeSurface = "trade" | "public";

export function AIConcierge({
  surface = "trade",
  initialGreeting,
  embedded = false,
  onEmbeddedClose,
  initialPrompt,
  projectId = null,
  startFresh = false,
}: {
  surface?: ConciergeSurface;
  initialGreeting?: string;
  /** Render the complete Felix workspace inside an existing drawer shell. */
  embedded?: boolean;
  onEmbeddedClose?: () => void;
  /** Embedded only: a prompt seeded by the host page, sent once on mount. */
  initialPrompt?: string;
  /** Embedded only: project the workspace thread is bound to. */
  projectId?: string | null;
  /** Embedded only: open a brand-new thread instead of restoring the last one. */
  startFresh?: boolean;
} = {}) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  // Per-tab keys: the embedded workspace namespaces its tab state by project so
  // it never shares drafts/transcripts with the floating Felix or another project.
  const ssKey = (k: string) => (embedded ? `${k}:ws:${projectId || "none"}` : k);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { currentStudio } = useStudio();
  const { user, isAdmin } = useAuth();
  const { setStreamId } = useConciergeSession();
  // Realtime handoff channel disposer for the current stream_id. Recreated
  // every time the server announces a new stream via onStreamStart, and
  // torn down on unmount so we don't leak Realtime subscriptions.
  const handoffDisposeRef = useRef<null | (() => void)>(null);
  useEffect(() => () => { try { handoffDisposeRef.current?.(); } catch { /* ignore */ } }, []);
  const isDashboard = pathname === "/trade";
  // Persist open/minimized/timeline in sessionStorage so the conversation
  // survives route changes (e.g. when Felix auto-navigates to a freshly
  // created tearsheet) and any tab-internal remounts.
  const [open, setOpen] = useState(() => {
    if (embedded) return true;
    try { return sessionStorage.getItem("concierge:open") === "1"; } catch { return false; }
  });
  const [minimized, setMinimized] = useState(() => {
    try { return sessionStorage.getItem("concierge:minimized") === "1"; } catch { return false; }
  });
  // Docked right-drawer collapse (desktop xl+ only): hides the panel entirely
  // and leaves a slim re-open handle on the right viewport edge.
  const [dockCollapsed, setDockCollapsed] = useState(() => {
    try { return sessionStorage.getItem("concierge:dock-collapsed") === "1"; } catch { return false; }
  });
  // Set when the designer explicitly closes the panel. Proactive/ambient
  // nudges must never re-open Felix after that — only an explicit user
  // action (header button, "Ask Felix", quick actions) may re-open it.
  const userDismissedRef = useRef<boolean>(
    (() => { try { return sessionStorage.getItem("concierge:dismissed") === "1"; } catch { return false; } })(),
  );
  const markDismissed = useCallback(() => {
    userDismissedRef.current = true;
    try { sessionStorage.setItem("concierge:dismissed", "1"); } catch { /* ignore */ }
  }, []);
  const clearDismissed = useCallback(() => {
    userDismissedRef.current = false;
    try { sessionStorage.removeItem("concierge:dismissed"); } catch { /* ignore */ }
  }, []);
  const [tone, setTone] = useState<Tone>(() => loadTone());
  const { language: workspaceLanguage } = usePublicLanguage();
  const [lang, setLang] = useState<Lang>(() => loadLang());
  useEffect(() => { if (workspaceLanguage === "fr") { setLang("fr"); saveLang("fr"); } else if (workspaceLanguage === "en" && lang === "fr") { setLang("en"); saveLang("en"); } }, [workspaceLanguage]);
  const [name, setName] = useState<string>(() => loadName());
  const { tierLabel, discountLabel } = useTradeDiscount();
  const greetingMeta = {
    conciergeName: name,
    tradeTier: tierLabel || "Trade",
    tierDiscountText: discountLabel ? `${discountLabel} discount` : "trade",
  };
  const [nameDraft, setNameDraft] = useState<string>("");
  const [nameMenuOpen, setNameMenuOpen] = useState(false);
  const [toneMenuOpen, setToneMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [showBriefPreview, setShowBriefPreview] = useState(false);
  const [briefDraft, setBriefDraft] = useState<string>(() => loadBriefDraftText());
  const [briefManuallyCompleted, setBriefManuallyCompleted] = useState(false);
  const briefProjectLocationRef = useRef<string | null>(null);
  const [briefBuilderOpen, setBriefBuilderOpen] = useState(() => {
    try {
      return sessionStorage.getItem(ssKey(BRIEF_ACTIVE_STORAGE_KEY)) === "1" && !!loadBriefDraftText();
    } catch {
      return false;
    }
  });
  const [briefCanvasExiting, setBriefCanvasExiting] = useState(false);
  const [briefBuilderClosing, setBriefBuilderClosing] = useState(false);
  const briefBuilderRef = useRef<BriefBuilderHandle>(null);
  const [briefHistoryEntering, setBriefHistoryEntering] = useState(false);
  const [briefSubmitting, setBriefSubmitting] = useState(false);
  const pendingBriefPrefillRef = useRef<string | null>(null);
  const briefTransitionTimersRef = useRef<number[]>([]);
  const briefCloseTimerRef = useRef<number | null>(null);
  const briefTransitionRunRef = useRef(0);
  const briefSubmitDoneRef = useRef<((ok: boolean) => void) | null>(null);
  const cancelBriefTransition = useCallback(() => {
    briefTransitionRunRef.current += 1;
    briefTransitionTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    briefTransitionTimersRef.current = [];
    setBriefCanvasExiting(false);
  }, []);
  useEffect(() => () => {
    briefTransitionRunRef.current += 1;
    briefTransitionTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    briefTransitionTimersRef.current = [];
    if (briefCloseTimerRef.current !== null) window.clearTimeout(briefCloseTimerRef.current);
  }, []);
  useEffect(() => {
    if (!open) cancelBriefTransition();
  }, [open, cancelBriefTransition]);
  useEffect(() => {
    try {
      if (briefBuilderOpen) sessionStorage.setItem(ssKey(BRIEF_ACTIVE_STORAGE_KEY), "1");
      else sessionStorage.removeItem(ssKey(BRIEF_ACTIVE_STORAGE_KEY));
    } catch {}
  }, [briefBuilderOpen]);
  const openBriefBuilder = useCallback((draft?: string) => {
    if (briefCloseTimerRef.current !== null) {
      window.clearTimeout(briefCloseTimerRef.current);
      briefCloseTimerRef.current = null;
    }
    if (draft) setBriefDraft(draft);
    setBriefBuilderClosing(false);
    setBriefHistoryEntering(false);
    setBriefBuilderOpen(true);
  }, []);
  const closeBriefBuilder = useCallback(() => {
    if (briefBuilderClosing) return;
    setBriefBuilderClosing(true);
    setBriefHistoryEntering(false);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setBriefHistoryEntering(true));
    });
    briefCloseTimerRef.current = window.setTimeout(() => {
      setBriefBuilderOpen(false);
      setBriefBuilderClosing(false);
      setBriefHistoryEntering(false);
      briefCloseTimerRef.current = null;
    }, 450);
  }, [briefBuilderClosing]);
  // Ambient status shown as a small badge next to the concierge name. Switches
  // through discrete phases during a human-handoff so the designer feels the
  // curatorial team take over, then returns to null once they resume chatting.
  const [conciergeStatus, setConciergeStatus] = useState<
    null | "pending_review" | "assigning_curator" | "curator_assigned" | "human_notified" | "appointment_requested"
  >(null);
  // Ticket metadata surfaced under the "Human Team Notified" badge so the
  // designer can quote a real reference ID and see exactly what we forwarded.
  const [handoffTicket, setHandoffTicket] = useState<{ id: string; summary: string } | null>(null);

  // The in-tab cached transcript is scoped to the thread it belongs to.
  // Without the thread stamp, switching conversations (or reloading after a
  // switch) let one thread's transcript be treated as "fresher" than the
  // thread you actually opened — which both hid the selected history and
  // overwrote its row on the next save.
  const cachedTimelineThreadId = (() => {
    try { return sessionStorage.getItem(ssKey("concierge:timelineThread")); } catch { return null; }
  })();
  const [timeline, setTimeline] = useState<TimelineItem[]>(() => {
    try {
      const raw = sessionStorage.getItem(ssKey("concierge:timeline"));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return stripDesignDirectorCtasFromTimeline(sanitizeTimelineForAttachments(parsed as TimelineItem[]));
      }
    } catch {}
    return [
      { kind: "msg", role: "assistant", content: surface === "public" ? (frenchCopy(initialGreeting || PUBLIC_GREETING)) : greetingForContext(stageFromPath(pathname), pathname, loadTone(), loadLang(), greetingMeta) },
    ];
  });
  /** Thread the in-memory transcript belongs to (null = unknown/foreign). */
  const timelineThreadRef = useRef<string | null>(cachedTimelineThreadId);
  const stampTimelineThread = useCallback((id: string | null) => {
    timelineThreadRef.current = id;
    try {
      if (id) sessionStorage.setItem(ssKey("concierge:timelineThread"), id);
      else sessionStorage.removeItem(ssKey("concierge:timelineThread"));
    } catch {}
  }, []);

  // The opening greeting is stored inside the saved transcript (session cache
  // and persisted thread), so an updated greeting template would otherwise
  // never reach designers with existing history. Re-render the first assistant
  // greeting in place whenever the live template/tier text differs.
  useEffect(() => {
    if (surface === "public") return;
    const fresh = greetingForContext(stageFromPath(pathname), pathname, tone, lang, greetingMeta);
    setTimeline((prev) => {
      const first = prev[0];
      if (!first || first.kind !== "msg" || first.role !== "assistant") return prev;
      const content = String(first.content || "");
      if (!content.startsWith("Welcome to the Maison Affluency Atelier")) return prev;
      if (content === fresh) return prev;
      const next = [...prev];
      next[0] = { ...first, content: fresh };
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surface, pathname, tone, lang, greetingMeta.tradeTier, greetingMeta.tierDiscountText, greetingMeta.conciergeName]);





  const [input, setInput] = useState<string>(() => {
    try {
      const saved = sessionStorage.getItem(ssKey("concierge:draft")) || "";
      if (isStructuredBriefText(saved)) {
        sessionStorage.removeItem(ssKey("concierge:draft"));
        return "";
      }
      return saved;
    } catch { return ""; }
  });
  useEffect(() => {
    try {
      if (input) sessionStorage.setItem(ssKey("concierge:draft"), input);
      else sessionStorage.removeItem(ssKey("concierge:draft"));
    } catch {}
  }, [input]);
  const [streaming, setStreaming] = useState(false);
  // Correlation id for the currently-streaming (or most-recent) concierge
  // turn. Displayed as a copyable chip above the input so we can join
  // client-visible symptoms to server-side `concierge_inspector` log lines.
  const [lastRequestId, setLastRequestId] = useState<string | null>(null);
  const [lastInspectorCount, setLastInspectorCount] = useState<number>(0);
  const [reqIdCopied, setReqIdCopied] = useState<boolean>(false);
  const [previewCopied, setPreviewCopied] = useState<boolean>(false);
  const [stageOverride, setStageOverride] = useState<Stage | null>(null);
  const [layoutProjectId, setLayoutProjectId] = useState<string | null>(null);
  const [hasTradeArtifacts, setHasTradeArtifacts] = useState<boolean | null>(null);
  const [artifactRefreshKey, setArtifactRefreshKey] = useState(0);
  const routeStage = stageFromPath(pathname);
  const isWorkflowListRouteWithoutActiveArtifact =
    pathname === "/trade/boards" ||
    pathname === "/trade/tearsheets" ||
    pathname === "/trade/mood-boards" ||
    (pathname === "/trade/quotes" && !new URLSearchParams(search).get("quote"));
  // Only downgrade the stage to Discover on empty workflow list routes while
  // the conversation is still pristine (no user turn yet). Once the user has
  // started chatting, keep the stage stable so async artifact counts flipping
  // mid-stream can't rewrite the greeting or drop in-flight messages.
  const hasUserTurn = timeline.some((t) => t.kind === "msg" && t.role === "user");
  const noWorkflowArtifactsContext =
    !hasUserTurn &&
    surface === "trade" &&
    (isWorkflowListRouteWithoutActiveArtifact || hasTradeArtifacts === false) &&
    (routeStage === "Tearsheet" || routeStage === "Quote");
  const contextualPath = noWorkflowArtifactsContext ? "/trade" : pathname;
  const contextualRouteStage: Stage = noWorkflowArtifactsContext ? "Discover" : routeStage;
  const onboardingGate = useMemo(() => evaluateFelixOnboardingGate(
    briefDraft,
    timeline
      .filter((item): item is Extract<TimelineItem, { kind: "msg" }> => item.kind === "msg" && item.role === "user")
      .map((item) => item.content),
    briefManuallyCompleted || timeline.some((item) => item.kind === "layout_options"),
  ), [briefDraft, timeline, briefManuallyCompleted]);
  const onboardingGateRef = useRef(onboardingGate);
  // --- Locked project facts (no memory drift across timeouts / resumes) ---
  // Once a verified attribute exists ("Prewar Co-op"), it is pinned in local
  // state + localStorage. Nothing coming back from the stream, a retry, or a
  // "Resume brief" event can downgrade it to a placeholder or a different
  // typology.
  const [lockedFacts, setLockedFacts] = useState<FelixBriefFacts>(() => loadLockedFacts());
  const lockedFactsRef = useRef(lockedFacts);
  useEffect(() => { lockedFactsRef.current = lockedFacts; }, [lockedFacts]);
  useEffect(() => {
    setLockedFacts((prev) => {
      const next = mergeLockedFacts(prev, onboardingGate.facts);
      if (next.projectProfile === prev.projectProfile && next.zone === prev.zone && next.budget === prev.budget) return prev;
      persistLockedFacts(next);
      return next;
    });
  }, [onboardingGate.facts]);
  /** Gate facts merged with the locked cache — always the richer of the two. */
  const [factOverrides, setFactOverrides] = useState<FelixFactOverrides>(() => loadFactOverrides());
  const [factsEditorOpen, setFactsEditorOpen] = useState(false);
  const [factDrafts, setFactDrafts] = useState<FelixBriefFacts>({ projectProfile: "", zone: "", budget: "" });
  const verifiedFacts = useMemo(
    () => applyFactOverrides(mergeLockedFacts(lockedFacts, onboardingGate.facts), factOverrides),
    [lockedFacts, onboardingGate.facts, factOverrides],
  );
  const openFactsEditor = useCallback(() => {
    setFactDrafts({ ...verifiedFacts });
    setFactsEditorOpen(true);
  }, [verifiedFacts]);
  const saveFactsEditor = useCallback(() => {
    const next: FelixFactOverrides = {
      projectProfile: factDrafts.projectProfile.trim(),
      zone: factDrafts.zone.trim(),
      budget: factDrafts.budget.trim(),
    };
    persistFactOverrides(next);
    setFactOverrides(next);
    setFactsEditorOpen(false);
  }, [factDrafts]);
  const resetFactsEditor = useCallback(() => {
    clearFactOverrides();
    setFactOverrides({});
    setFactsEditorOpen(false);
  }, []);
  /** Gate sent to Felix — user corrections replace the detected facts. */
  const effectiveOnboardingGate = useMemo(() => {
    const allReal =
      hasRealBriefValue(verifiedFacts.projectProfile) &&
      hasRealBriefValue(verifiedFacts.zone) &&
      hasRealBriefValue(verifiedFacts.budget);
    const userCompleted =
      allReal &&
      (["projectProfile", "zone", "budget"] as const).every((k) => k in factOverrides);
    return {
      ...onboardingGate,
      facts: verifiedFacts,
      completed: onboardingGate.completed || userCompleted,
      missing: (["projectProfile", "zone", "budget"] as const).filter((k) => !hasRealBriefValue(verifiedFacts[k])),
    };
  }, [onboardingGate, verifiedFacts, factOverrides]);
  useEffect(() => { onboardingGateRef.current = effectiveOnboardingGate; }, [effectiveOnboardingGate]);
  useEffect(() => {
    if (effectiveOnboardingGate.completed) return;
    setTimeline((prev) => {
      const next = clearBriefResultState(prev);
      return next.length === prev.length ? prev : next;
    });
  }, [effectiveOnboardingGate.completed]);
  const requestedStage: Stage = stageOverride ?? contextualRouteStage;
  const stage: Stage = effectiveOnboardingGate.completed ? requestedStage : "Discover";
  const currentGreeting = useCallback((targetLang: Lang = lang) => (
    surface === "public"
      ? (frenchCopy(initialGreeting || PUBLIC_GREETING))
      : greetingForContext(stage, contextualPath, tone, targetLang, greetingMeta)
  ), [surface, initialGreeting, stage, contextualPath, tone, lang, greetingMeta]);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Two-step workflow: discovery grid (step 1) ⇄ procurement draft (step 2).
  const [configView, setConfigView] = useState(false);
  const gridScrollTopRef = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const STALL_MS = 45_000; // no delta/proposal in 45s ⇒ treat stream as stalled

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const pushRetry = useCallback((text: string, reason: string, atStage?: Stage) => {
    // Drop any orphaned empty assistant bubble so the retry card stands alone.
    setTimeline((prev) => {
      let copy = prev;
      const last = prev[prev.length - 1];
      if (last?.kind === "msg" && last.role === "assistant" && !last.content?.trim()) {
        copy = prev.slice(0, -1);
      }
      // Never stack two retry cards in a row for the same text.
      const tail = copy[copy.length - 1];
      if (tail?.kind === "retry" && tail.text === text) return copy;
      // Snapshot the stage the failure happened in so a successful retry
      // re-anchors the state machine exactly where it was (an API timeout in
      // Discover must never advance the pipeline).
      return [...copy, { kind: "retry", text, reason, stage: atStage }];
    });
  }, []);

  // -------- Attachments (room plans, mood images, PDFs) --------
  type StagedAttachment = {
    id: string;
    name: string;
    mime: string;
    kind: "image" | "pdf";
    /** data URL (data:<mime>;base64,...) ready to send to the vision model */
    dataUrl: string;
    /** UI preview — same as dataUrl for images, undefined for PDFs */
    previewUrl?: string;
    size: number;
    /** Optional semantic role, e.g. "moodboard" to bind to Block 3 of a spec brief. */
    role?: "moodboard";
  };
  const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024; // 8 MB per file — base64 inflates ~33%
  const MAX_ATTACHMENTS = 4;
  const [attachments, setAttachments] = useState<StagedAttachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const moodInputRef = useRef<HTMLInputElement>(null);
  // Set the moment a document upload succeeds so the conversational pipeline
  // fires automatically — the user never has to type or press enter.
  const autoSendOnUploadRef = useRef(false);
  const autoSendTimerRef = useRef<number | null>(null);
  const [autoSendTick, setAutoSendTick] = useState(0);
  // True while staged chips animate out of the composer and into the feed.
  const [attachmentsLaunching, setAttachmentsLaunching] = useState(false);


  // Mandarin director hand-off state.
  const [cnViewingOpen, setCnViewingOpen] = useState(false);
  const cnBriefFiredRef = useRef(false);
  const cnLastBriefUserTurnRef = useRef(0);
  const [guestContactKey, setGuestContactKey] = useState<string | null>(null);

  // Compact side panel for Design Director next-step CTAs.
  type NextStepKind = "source" | "quote" | "match";
  const [nextStepPanel, setNextStepPanel] = useState<NextStepKind | null>(null);
  const [nextStepFields, setNextStepFields] = useState<Record<string, string>>({});
  // When the designer submits the "Source Similar Pieces" panel, tag the
  // next incoming tearsheet proposal so it renders as CuratedInventoryGrid.
  const pendingSourceOriginRef = useRef<boolean>(false);
  // Track "Save Palette to Project" confirmations per message index and the
  // most recently persisted tags so a follow-up "Source Similar Pieces" turn
  // can seed the retrieval brief with those exact tokens.
  const [savedPaletteMsgs, setSavedPaletteMsgs] = useState<Set<number>>(new Set());
  const [savedPaletteTags, setSavedPaletteTags] = useState<string[]>([]);

  // Project board drawer (populated by "+ Add to Board" on inventory cards).
  const [boardOpen, setBoardOpen] = useState(false);
  const [boardItems, setBoardItems] = useState<PickPreview[]>([]);
  const [boardProjectName, setBoardProjectName] = useState<string>("Active Project");

  /** Add a curated pick to the board drawer and open it. */
  const openBoardWith = useCallback(async (pick: PickPreview) => {
    setBoardItems((prev) => (prev.some((p) => p.id === pick.id) ? prev : [...prev, pick]));
    setBoardOpen(true);
    let projectId: string | null = null;
    try { projectId = sessionStorage.getItem("trade:lastProjectFilter"); } catch { /* ignore */ }
    if (projectId) {
      const { data } = await supabase.from("projects").select("name").eq("id", projectId).maybeSingle();
      if (data?.name) setBoardProjectName(data.name);
    }
  }, []);






  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

  // Build a small (max 480px, JPEG q=0.72) preview so it fits in sessionStorage
  // and inline-renders in the transcript even after a reload. The full-res
  // dataUrl is still what we ship to the vision model.
  const buildThumbnailDataUrl = (dataUrl: string): Promise<string> =>
    new Promise((resolve) => {
      try {
        const img = new Image();
        img.onload = () => {
          const MAX = 480;
          const scale = Math.min(1, MAX / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) return resolve(dataUrl);
          ctx.drawImage(img, 0, 0, w, h);
          try {
            resolve(canvas.toDataURL("image/jpeg", 0.72));
          } catch {
            resolve(dataUrl);
          }
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
      } catch {
        resolve(dataUrl);
      }
    });

  const handleFilesPicked = useCallback(async (
    files: FileList | File[] | null,
    opts?: { role?: "moodboard"; imagesOnly?: boolean },
  ) => {
    if (!files) return [] as StagedAttachment[];
    const list = Array.from(files);
    if (!list.length) return [] as StagedAttachment[];
    const accepted: StagedAttachment[] = [];
    for (const f of list) {
      if (attachments.length + accepted.length >= MAX_ATTACHMENTS) {
        toast.error(`Maximum ${MAX_ATTACHMENTS} attachments per message.`);
        break;
      }
      const isImage = f.type.startsWith("image/");
      const isPdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name);
      if (opts?.imagesOnly && !isImage) {
        toast.error(`${f.name}: mood board must be an image.`);
        continue;
      }
      if (!isImage && !isPdf) {
        toast.error(`${f.name}: only images and PDFs are supported.`);
        continue;
      }
      if (f.size > MAX_ATTACHMENT_BYTES) {
        toast.error(`${f.name} is too large (max 8 MB).`);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(f);
        const previewUrl = isImage ? await buildThumbnailDataUrl(dataUrl) : undefined;
        accepted.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: f.name,
          mime: f.type || (isPdf ? "application/pdf" : "image/jpeg"),
          kind: isImage ? "image" : "pdf",
          dataUrl,
          previewUrl,
          size: f.size,
          ...(opts?.role ? { role: opts.role } : {}),
        });
      } catch {
        toast.error(`Couldn't read ${f.name}.`);
      }
    }
    if (accepted.length) {
      setAttachments((prev) => [...prev, ...accepted]);
      // Documents are committed to the timeline immediately — the composer is
      // never a staging area. Mood board images are the single exception:
      // they belong to Block 3 of the brief, not to a chat turn.
      if (opts?.role !== "moodboard") {
        autoSendOnUploadRef.current = true;
        setAutoSendTick((n) => n + 1);
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (moodInputRef.current) moodInputRef.current.value = "";
    return accepted;
  }, [attachments.length]);


  /**
   * Insert or update a "MOOD BOARD REFERENCE:" line inside Block 3 of the
   * spec brief. If Block 3 isn't present, append a minimal Block 3 stub.
   * Merges names across all currently-staged mood board attachments.
   */
  const upsertMoodBoardBlock3 = useCallback((allMoodNames: string[]) => {
    const refLine = allMoodNames.length
      ? `MOOD BOARD REFERENCE: ${allMoodNames.join(", ")}`
      : "";
    setBriefDraft((prev) => {
      const text = prev ?? "";
      // Strip any prior MOOD BOARD REFERENCE line anywhere.
      const stripped = text.replace(/^\s*MOOD BOARD REFERENCE:.*$/gim, "").replace(/\n{3,}/g, "\n\n");
      if (!refLine) return stripped.trimEnd();
      // Find Block 3 header and insert the reference line right after it.
      const block3Regex = /^(Block\s+3\b[^\n]*)$/im;
      if (block3Regex.test(stripped)) {
        return stripped.replace(block3Regex, `$1\n${refLine}`);
      }
      // No Block 3 yet — append a minimal stub so the reference has a home.
      const sep = stripped.trim() ? "\n\n" : "";
      return `${stripped.trimEnd()}${sep}Block 3 — Aesthetic & Visual DNA\n${refLine}`;
    });
  }, []);

  const handleMoodBoardPicked = useCallback(async (files: FileList | File[] | null) => {
    const added = await handleFilesPicked(files, { role: "moodboard", imagesOnly: true });
    if (!added.length) return;
    // Compose the current + newly-added mood board names.
    const names = [
      ...attachments.filter((a) => a.role === "moodboard").map((a) => a.name),
      ...added.map((a) => a.name),
    ];
    upsertMoodBoardBlock3(names);
    toast.success(added.length === 1 ? "Mood board attached to Block 3." : `${added.length} mood board images attached to Block 3.`);
  }, [handleFilesPicked, attachments, upsertMoodBoardBlock3]);

  const removeAttachment = (id: string) =>
    setAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      const next = prev.filter((a) => a.id !== id);
      if (target?.role === "moodboard") {
        const remainingMoodNames = next.filter((a) => a.role === "moodboard").map((a) => a.name);
        // Defer to avoid setState-in-setState.
        setTimeout(() => upsertMoodBoardBlock3(remainingMoodNames), 0);
      }
      return next;
    });


  // Draggable position — persisted in localStorage. `null` = use default
  // bottom-right anchor; once user drags, we switch to absolute top/left.
  const [expanded, setExpanded] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem("concierge:expanded");
      return v === null ? true : v === "1";
    } catch { return true; }
  });
  const [fullscreen, setFullscreen] = useState<boolean>(() => {
    try { return localStorage.getItem("concierge:fullscreen") === "1"; } catch { return false; }
  });
  const [tabletViewport, setTabletViewport] = useState<boolean>(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 1279px)").matches
  );
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1279px)");
    const syncViewport = () => setTabletViewport(media.matches);
    media.addEventListener("change", syncViewport);
    syncViewport();
    return () => media.removeEventListener("change", syncViewport);
  }, []);
  // When the tearsheet card opens its Insights sidebar it needs the concierge
  // panel to be at its wide 560px size so the sidebar sits alongside instead
  // of overlapping. We temporarily force-expand without persisting, and
  // restore the user's prior preference on close.
  const [insightsForcedExpand, setInsightsForcedExpand] = useState(false);
  const priorExpandedRef = useRef<boolean | null>(null);
  useEffect(() => {
    const onInsights = (e: Event) => {
      const detail = (e as CustomEvent<{ open: boolean }>).detail;
      if (!detail) return;
      if (detail.open) {
        if (!insightsForcedExpand) {
          priorExpandedRef.current = expanded;
          setInsightsForcedExpand(true);
          setExpanded(true);
        }
      } else if (insightsForcedExpand) {
        setInsightsForcedExpand(false);
        if (priorExpandedRef.current !== null) setExpanded(priorExpandedRef.current);
        priorExpandedRef.current = null;
      }
    };
    window.addEventListener("maf:concierge:insights", onInsights as EventListener);
    return () => window.removeEventListener("maf:concierge:insights", onInsights as EventListener);
  }, [expanded, insightsForcedExpand]);

  // Auto-expand the panel while the Brief Builder is open so the four blocks
  // aren't cramped, and restore the user's prior expanded preference on close.
  const [briefForcedExpand, setBriefForcedExpand] = useState(false);
  const priorExpandedForBriefRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (briefBuilderOpen) {
      if (!briefForcedExpand) {
        priorExpandedForBriefRef.current = expanded;
        setBriefForcedExpand(true);
        setExpanded(true);
      }
    } else if (briefForcedExpand) {
      setBriefForcedExpand(false);
      if (priorExpandedForBriefRef.current !== null) setExpanded(priorExpandedForBriefRef.current);
      priorExpandedForBriefRef.current = null;
    }
  }, [briefBuilderOpen]);

  // Validate the structured brief against required fields before allowing
  // submission. PROJECT PROFILE, ZONE, TYPOLOGY and VIBE must be filled with
  // real values — any remaining bracketed placeholder text is treated as empty.
  const briefValidation = useMemo(() => {
    if (!briefBuilderOpen) return { valid: true, missing: [] as string[] };
    return validateBriefDraft(briefDraft);
  }, [briefBuilderOpen, briefDraft]);



  const PANEL_H_MIN = 52;
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = localStorage.getItem("concierge:pos");
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  });
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);

  // First-login welcome: render as a centered modal with a soft backdrop so
  // the entry point is unmistakable instead of a small bottom-right widget.
  // Dismissal is persisted in localStorage (`ma:welcome-dismissed`) so a page
  // refresh during the same first-login session never re-opens the modal.
  const [welcomePending, setWelcomePending] = useState<boolean>(() => {
    try {
      if (localStorage.getItem("ma:welcome-dismissed") === "1") return false;
      return localStorage.getItem("ma:welcome-pending") === "1";
    } catch { return false; }
  });
  useEffect(() => {
    const onPending = () => {
      try {
        if (localStorage.getItem("ma:welcome-dismissed") === "1") return;
      } catch {
        // If storage is unavailable, still navigate so the user can continue manually.
      }
      setWelcomePending(true);
    };
    const onDismissed = () => {
      try {
        localStorage.setItem("ma:welcome-dismissed", "1");
        localStorage.removeItem("ma:welcome-pending");
      } catch {}
      setWelcomePending(false);
    };
    window.addEventListener("ma:welcome-pending", onPending);
    window.addEventListener("ma:welcome-dismissed", onDismissed);
    return () => {
      window.removeEventListener("ma:welcome-pending", onPending);
      window.removeEventListener("ma:welcome-dismissed", onDismissed);
    };
  }, []);
  // Modal mode is active only while the welcome is pending AND the user
  // hasn't manually dragged or expanded the panel yet.
  const modalMode = welcomePending && !pos;

  // Width of the global trade navigation sidebar, measured live so the
  // concierge panel can never overlap or clip it.
  const [navInset, setNavInset] = useState(0);
  useEffect(() => {
    const measure = () => {
      const el = document.querySelector("[data-trade-sidebar]") as HTMLElement | null;
      const right = el ? el.getBoundingClientRect().right : 0;
      setNavInset(right > 0 && right < window.innerWidth * 0.5 ? Math.round(right) : 0);
    };
    measure();
    window.addEventListener("resize", measure);
    const obs = new MutationObserver(measure);
    obs.observe(document.body, { subtree: true, attributes: true, childList: true });
    const t = window.setInterval(measure, 1000);
    return () => {
      window.removeEventListener("resize", measure);
      obs.disconnect();
      window.clearInterval(t);
    };
  }, []);


  // Panel dimensions. On first-open the concierge renders as a centered
  // welcome modal — size it like the fullscreen panel so it never covers
  // the left navigation. Otherwise fall back to fullscreen or the
  // expanded/compact widget.
  const PANEL_W = (fullscreen || modalMode)
    ? Math.min(1200, typeof window !== "undefined" ? window.innerWidth - navInset - 48 : 1200)
    : (expanded ? 560 : 380);
  const PANEL_H_OPEN = modalMode ? 760 : (expanded ? 760 : 560);
  // When the global trade sidebar is present we dock the large panel to the
  // right of it instead of centring it on the viewport.
  const docked = navInset > 0;

  // Docked right-drawer mode: on desktop (xl+) the concierge docks as a
  // full-height utility panel below the global header instead of floating,
  // and the page canvas is pushed left via the --felix-dock-w CSS variable.
  const DOCK_W = 420;
  const DOCK_TOP = 64; // matches the md:h-16 global trade header
  const dockedMode = !embedded && !modalMode && !fullscreen && !tabletViewport;
  const dockHidden = dockedMode && (dockCollapsed || minimized);

  // Brief exit-animation gate: when the welcome modal is dismissed we keep
  // the backdrop + panel mounted for ~280ms so they can fade/scale out
  // smoothly before unmounting.
  const [welcomeClosing, setWelcomeClosing] = useState(false);
  const closeWelcomeModal = useCallback(() => {
    if (welcomeClosing) return;
    setWelcomeClosing(true);
    window.setTimeout(() => {
      setOpen(false);
      setWelcomeClosing(false);
      try {
        localStorage.setItem("ma:welcome-dismissed", "1");
        localStorage.removeItem("ma:welcome-pending");
      } catch {}
      window.dispatchEvent(new CustomEvent("ma:welcome-dismissed"));
    }, 280);
  }, [welcomeClosing]);

  const clampPos = useCallback((x: number, y: number) => {
    const h = minimized ? PANEL_H_MIN : PANEL_H_OPEN;
    const minX = navInset + 8;
    const maxX = Math.max(minX, window.innerWidth - PANEL_W - 8);
    const maxY = Math.max(8, window.innerHeight - h - 8);
    return { x: Math.min(Math.max(minX, x), maxX), y: Math.min(Math.max(8, y), maxY) };
  }, [minimized, navInset, PANEL_W]);

  const onDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only react to primary button / touch
    if (e.button !== undefined && e.button !== 0) return;
    const panel = (e.currentTarget.closest("[data-concierge-panel]") as HTMLElement) || null;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    dragRef.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const next = clampPos(e.clientX - dragRef.current.dx, e.clientY - dragRef.current.dy);
    setPos(next);
  };
  const onDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
    if (pos) {
      try { localStorage.setItem("concierge:pos", JSON.stringify(pos)); } catch {}
    }
  };

  // Persist concierge open/minimized/timeline so it survives navigation.
  useEffect(() => {
    if (embedded) return;
    try { sessionStorage.setItem("concierge:open", open ? "1" : "0"); } catch {}
  }, [embedded, open]);
  useEffect(() => {
    try { sessionStorage.setItem("concierge:minimized", minimized ? "1" : "0"); } catch {}
  }, [minimized]);
  useEffect(() => {
    try { sessionStorage.setItem("concierge:dock-collapsed", dockCollapsed ? "1" : "0"); } catch {}
  }, [dockCollapsed]);
  // Push the page canvas left while the docked drawer is visible.
  useEffect(() => {
    if (embedded) return;
    const root = document.documentElement;
    if (dockedMode && open && !dockHidden) root.style.setProperty("--felix-dock-w", `${DOCK_W}px`);
    else root.style.removeProperty("--felix-dock-w");
    return () => { root.style.removeProperty("--felix-dock-w"); };
  }, [embedded, dockedMode, open, dockHidden, DOCK_W]);
  // While the mobile sheet is open, hide page-level floating controls (sticky
  // order bar, quick-actions bubble) so they never cover the composer toolbar.
  useEffect(() => {
    if (embedded) return;
    const root = document.documentElement;
    if (!dockedMode && open && !minimized) root.dataset.felixSheetOpen = "1";
    else delete root.dataset.felixSheetOpen;
    return () => { delete root.dataset.felixSheetOpen; };
  }, [embedded, dockedMode, open, minimized]);
  useEffect(() => {
    try {
      // previewUrl is a downscaled JPEG thumbnail (~<60KB), safe to persist so
      // moodboard / reference images stay visible in the transcript after a
      // reload or rehydration. If serialization fails (quota), first drop
      // previewUrls for non-image attachments (there are none today, but future
      // pdf previews would be heavier), then as a last resort drop all.
      const payload = JSON.stringify(timeline);
      try {
        sessionStorage.setItem(ssKey("concierge:timeline"), payload);
      } catch {
        const stripped = timeline.map((t) =>
          t.kind === "msg" && t.attachments?.length
            ? { ...t, attachments: t.attachments.map(({ previewUrl: _omit, ...rest }) => rest) }
            : t,
        );
        sessionStorage.setItem(ssKey("concierge:timeline"), JSON.stringify(stripped));
      }
    } catch {}
  }, [timeline]);
  // Sanitize the timeline only when it actually changes. This used to run on
  // every render (no dep array) and, because the sanitizer returns fresh
  // objects, it re-triggered itself — an infinite setState loop that froze
  // every page rendering the concierge (including /trade/admin-dashboard).
  const sanitizedTimelineRef = useRef<TimelineItem[] | null>(null);
  useEffect(() => {
    if (sanitizedTimelineRef.current === timeline) return;
    const cleaned = stripDesignDirectorCtasFromTimeline(sanitizeTimelineForAttachments(timeline));
    const unchanged = cleaned.length === timeline.length && cleaned.every((item, idx) => item === timeline[idx]);
    if (unchanged) {
      sanitizedTimelineRef.current = timeline;
      return;
    }
    sanitizedTimelineRef.current = cleaned;
    setTimeline(cleaned);
  }, [timeline]);


  // --- Lovable Cloud persistence: per-user multi-thread ------------------
  // Each conversation is a row in `public.concierge_threads` (RLS-scoped to
  // auth.uid). We keep a lightweight thread list in state for the drawer and
  // upsert the active thread's timeline on every change.
  type ConciergeThread = { id: string; title: string; last_active_at: string; activity?: FelixThreadActivity };
  const [threads, setThreads] = useState<ConciergeThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const previousThreadIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (previousThreadIdRef.current !== null && previousThreadIdRef.current !== activeThreadId) {
      cancelBriefTransition();
    }
    previousThreadIdRef.current = activeThreadId;
  }, [activeThreadId, cancelBriefTransition]);
  const [threadsOpen, setThreadsOpen] = useState(false);
  const hydratedThreadRef = useRef<string | null>(null);
  const cloudSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cloudLastPayloadRef = useRef<string>("");
  // Always-current mirror of `timeline`. The hydration effect reads this
  // instead of depending on `timeline` — depending on it made every message
  // re-trigger the hydration fetch, which loops (it calls setTimeline) and
  // floods the backend until every request in the tab fails with
  // "Failed to fetch".
  const timelineRef = useRef<TimelineItem[]>(timeline);
  useEffect(() => { timelineRef.current = timeline; }, [timeline]);

  // Embedded (Trade Concierge page) threads are scoped per project, so each
  // project restores its own active Felix workspace.
  const activeThreadKey = user?.id
    ? embedded
      ? `concierge:workspaceThread:${user.id}:${projectId || "none"}`
      : `concierge:activeThread:${user.id}`
    : null;
  const [hydratedThreadId, setHydratedThreadId] = useState<string | null>(null);
  // Floating assistant: offer a jump back to this tab's active project thread
  // in Trade Concierge (project selection is per tab via sessionStorage).
  const [projectLink, setProjectLink] = useState<{ id: string; name: string } | null>(null);
  // Specification Schedule export (structured pieces from this conversation).
  const [exportingSchedule, setExportingSchedule] = useState(false);
  const schedulePicks = useMemo(() => collectSchedulePicks(timeline as any), [timeline]);
  const exportSpecSchedule = useCallback(async () => {
    if (exportingSchedule || !schedulePicks.length) return;
    setExportingSchedule(true);
    try {
      let pid: string | null = projectId;
      if (!pid) { try { pid = sessionStorage.getItem("trade:lastProjectFilter"); } catch { /* ignore */ } }
      const ds = await compileSpecSchedule({
        picks: schedulePicks,
        projectId: pid,
        studio: currentStudio ? { name: currentStudio.name, display_name: currentStudio.display_name, logo_url: currentStudio.logo_url, primary_brand_font: currentStudio.primary_brand_font, default_project_markup_percentage: currentStudio.default_project_markup_percentage } : null,
      });
      await renderSpecSchedulePdf(ds);
      toast.success(frenchCopy("Specification Schedule ready"));
    } catch (err) {
      console.error("[concierge] spec schedule export failed", err);
      toast.error(frenchCopy("Couldn't compile the Specification Schedule — please try again."));
    } finally {
      setExportingSchedule(false);
    }
  }, [exportingSchedule, schedulePicks, projectId, currentStudio]);
  useEffect(() => {
    if (embedded || surface !== "trade" || !user?.id || pathname.startsWith("/trade/concierge")) { setProjectLink(null); return; }
    let pid: string | null = null;
    try { pid = sessionStorage.getItem("trade:lastProjectFilter"); } catch { /* ignore */ }
    if (!pid) { setProjectLink(null); return; }
    let cancelled = false;
    void supabase.from("projects").select("name").eq("id", pid).maybeSingle().then(({ data }) => {
      if (!cancelled) setProjectLink(data?.name ? { id: pid!, name: data.name } : null);
    });
    return () => { cancelled = true; };
  }, [embedded, surface, user?.id, pathname, search]);
  const rowVersionRef = useRef<string | null>(null);
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());

  const buildInitialTimeline = useCallback((): TimelineItem[] => [
    { kind: "msg", role: "assistant", content: surface === "public" ? (frenchCopy(initialGreeting || PUBLIC_GREETING)) : greetingForContext(stageFromPath(pathname), pathname, loadTone(), loadLang(), greetingMeta) },
  ], [surface, initialGreeting, pathname, greetingMeta]);

  const deriveThreadTitle = useCallback((items: TimelineItem[]): string => {
    const firstUser = items.find((t) => t.kind === "msg" && t.role === "user");
    const raw = (firstUser as any)?.content?.trim?.() || "";
    if (!raw) return "New conversation";
    const cleaned = raw.replace(/^Project context:[^.]*\.\s*/i, "").replace(/\s+/g, " ").slice(0, 60);
    return cleaned.length < raw.length ? cleaned + "…" : cleaned;
  }, []);

  const refreshThreads = useCallback(async (uid: string) => {
    let q = supabase
      .from("concierge_threads")
      .select("id,title,last_active_at,timeline")
      .eq("user_id", uid);
    if (embedded) {
      q = q.eq("workspace", true);
      q = projectId ? q.eq("project_id", projectId) : q.is("project_id", null);
    } else {
      q = q.eq("workspace", false);
    }
    const { data } = await q.order("last_active_at", { ascending: false }).limit(50);
    const list = (data || []).map(({ timeline: savedTimeline, ...thread }) => ({
      ...thread, activity: felixThreadActivity(savedTimeline),
    }));
    if (data) setThreads(list);
    return list;
  }, [embedded, projectId]);

  useEffect(() => {
    if (threadsOpen && user?.id) void refreshThreads(user.id);
  }, [threadsOpen, user?.id, refreshThreads]);

  const createNewThread = useCallback(async (): Promise<string | null> => {
    if (!user?.id) return null;
    const { data, error } = await supabase
      .from("concierge_threads")
      .insert({
        user_id: user.id,
        title: "New conversation",
        timeline: [],
        ...(embedded ? { workspace: true, project_id: projectId || null } : {}),
      })
      .select("id,title,last_active_at,updated_at")
      .single();
    if (error || !data) return null;
    rowVersionRef.current = (data as any).updated_at ?? null;
    setThreads((prev) => [data as ConciergeThread, ...prev]);
    hydratedThreadRef.current = data.id;
    cloudLastPayloadRef.current = "";
    setActiveThreadId(data.id);
    setBriefManuallyCompleted(false);
    if (activeThreadKey) try { localStorage.setItem(activeThreadKey, data.id); } catch {}
    stampTimelineThread(data.id);
    setTimeline(buildInitialTimeline());
    setHydratedThreadId(data.id);
    return data.id;
  }, [user?.id, activeThreadKey, buildInitialTimeline, stampTimelineThread]);

  const selectThread = useCallback(async (threadId: string) => {
    if (!user?.id || threadId === activeThreadId) { setThreadsOpen(false); return; }
    // Drop the previous conversation from memory *before* switching, so the
    // hydration effect can never mistake it for a fresher copy of the thread
    // being opened (that used to blank/overwrite the selected history).
    stampTimelineThread(null);
    hydratedThreadRef.current = null;
    cloudLastPayloadRef.current = "";
    setTimeline([]);
    setBriefManuallyCompleted(false);
    setActiveThreadId(threadId);
    if (activeThreadKey) try { localStorage.setItem(activeThreadKey, threadId); } catch {}
    setThreadsOpen(false);
  }, [user?.id, activeThreadId, activeThreadKey, stampTimelineThread]);


  const deleteThread = useCallback(async (threadId: string) => {
    if (!user?.id) return;
    await supabase.from("concierge_threads").delete().eq("id", threadId).eq("user_id", user.id);
    setThreads((prev) => prev.filter((t) => t.id !== threadId));
    if (threadId === activeThreadId) {
      const remaining = threads.filter((t) => t.id !== threadId);
      if (remaining.length > 0) {
        setActiveThreadId(remaining[0].id);
        if (activeThreadKey) try { localStorage.setItem(activeThreadKey, remaining[0].id); } catch {}
      } else {
        await createNewThread();
      }
    }
  }, [user?.id, activeThreadId, threads, activeThreadKey, createNewThread]);

  // Bootstrap: on first sign-in, load thread list, pick active thread, and
  // migrate legacy single-row `concierge_sessions.timeline` into a first
  // thread if the user has no threads yet.
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      const list = await refreshThreads(user.id);
      if (cancelled) return;
      let stored: string | null = null;
      if (activeThreadKey) try { stored = localStorage.getItem(activeThreadKey); } catch {}
      // Embedded workspace: threads are bound to the selected project. Restore
      // that project's last thread, or open a fresh one (New Curation / none yet).
      if (embedded) {
        const restore = !startFresh && stored && list.some((t) => t.id === stored) ? stored : null;
        if (restore) setActiveThreadId(restore);
        else await createNewThread();
        return;
      }
      const preferred = stored && list.some((t) => t.id === stored) ? stored : (list[0]?.id ?? null);
      if (preferred) {
        setActiveThreadId(preferred);
        return;
      }
      // No threads yet — try to migrate legacy single-session row.
      const { data: legacy } = await supabase
        .from("concierge_sessions")
        .select("timeline")
        .eq("user_id", user.id)
        .maybeSingle();
      const legacyTimeline = Array.isArray((legacy as any)?.timeline) ? (legacy as any).timeline as TimelineItem[] : null;
      const { data: created } = await supabase
        .from("concierge_threads")
        .insert({
          user_id: user.id,
          title: legacyTimeline ? deriveThreadTitle(sanitizeTimelineForAttachments(legacyTimeline)) : "New conversation",
          timeline: (legacyTimeline ? sanitizeTimelineForAttachments(legacyTimeline) : []) as any,
        })
        .select("id,title,last_active_at")
        .single();
      if (created) {
        setThreads([created as ConciergeThread]);
        setActiveThreadId(created.id);
        if (activeThreadKey) try { localStorage.setItem(activeThreadKey, created.id); } catch {}
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, activeThreadKey, refreshThreads, deriveThreadTitle, embedded, startFresh]);

  // Build the compact, JSONB-safe timeline payload we upsert to the cloud.
  // Kept as a callable so both the debounced save and the pagehide flush use
  // an identical shape.
  const buildCompactTimeline = useCallback((items: TimelineItem[]) => (
    items.map((t) =>
      t.kind === "msg" && t.attachments?.length
        ? {
            ...t,
            attachments: t.attachments.map((a) =>
              a.kind === "image" ? a : (({ previewUrl: _omit, ...rest }) => rest)(a),
            ),
          }
        : t,
    )
  ), []);

  const saveActiveThreadNow = useCallback(async (items: TimelineItem[]) => {
    if (!user?.id || !activeThreadId) return;
    if (hydratedThreadRef.current !== activeThreadId) return;
    // Never write another conversation's transcript over this thread's row.
    if (timelineThreadRef.current && timelineThreadRef.current !== activeThreadId) return;

    const hasUserMsg = items.some((t) => t.kind === "msg" && t.role === "user");
    if (!hasUserMsg) return;
    const compact = buildCompactTimeline(items);
    const payload = JSON.stringify(compact);
    if (payload === cloudLastPayloadRef.current) return;
    cloudLastPayloadRef.current = payload;
    const title = deriveThreadTitle(compact as TimelineItem[]);
    const nowIso = new Date().toISOString();
    try {
      if (embedded) {
        // Serialize this tab's saves so overlapping writes never trip the
        // concurrency check against our own previous write.
        const prevSave = saveChainRef.current;
        let release!: () => void;
        saveChainRef.current = new Promise<void>((r) => { release = r; });
        await prevSave;
        try {
        // A queued save from before a fork/thread switch must not write again.
        if (hydratedThreadRef.current !== activeThreadId) return;
        // Optimistic concurrency: only write if nobody (e.g. another tab on the
        // same project) changed the row since we last read/wrote it.
        let q = supabase
          .from("concierge_threads")
          .update({ timeline: compact as any, title, last_active_at: nowIso })
          .eq("id", activeThreadId)
          .eq("user_id", user.id);
        if (rowVersionRef.current) q = q.eq("updated_at", rowVersionRef.current);
        const { data: upd } = await q.select("updated_at");
        if (upd && upd.length > 0) {
          rowVersionRef.current = (upd[0] as any).updated_at;
        } else {
          // Conflict — fork this tab's transcript into its own thread so
          // neither tab's turns are overwritten.
          const { data: forked } = await supabase
            .from("concierge_threads")
            .insert({ user_id: user.id, title, timeline: compact as any, last_active_at: nowIso, workspace: true, project_id: projectId || null })
            .select("id,title,last_active_at,updated_at")
            .single();
          if (forked) {
            hydratedThreadRef.current = forked.id;
            rowVersionRef.current = (forked as any).updated_at;
            stampTimelineThread(forked.id);
            setActiveThreadId(forked.id);
            if (activeThreadKey) try { localStorage.setItem(activeThreadKey, forked.id); } catch {}
            setHydratedThreadId(forked.id);
            setThreads((prev) => [forked as ConciergeThread, ...prev]);
            toast.info(frenchCopy("This curation was open in another tab — your latest turns were saved as a separate curation."));
          }
          return;
        }
        } finally { release(); }
      } else {
        await supabase
          .from("concierge_threads")
          .update({ timeline: compact as any, title, last_active_at: nowIso })
          .eq("id", activeThreadId)
          .eq("user_id", user.id);
      }
      setThreads((prev) => {
        const next = prev.map((t) => t.id === activeThreadId ? { ...t, title, last_active_at: nowIso, activity: felixThreadActivity(compact) } : t);
        next.sort((a, b) => b.last_active_at.localeCompare(a.last_active_at));
        return next;
      });
    } catch {
      // Non-fatal: sessionStorage still holds the in-tab copy.
    }
  }, [user?.id, activeThreadId, buildCompactTimeline, deriveThreadTitle, embedded, projectId, activeThreadKey, stampTimelineThread]);

  // Hydrate timeline whenever the active thread changes. If the in-memory
  // timeline (restored from sessionStorage on refresh) has MORE messages than
  // the remote row, prefer local and immediately push it up — otherwise a
  // refresh that lands before the 400ms debounce has flushed silently loses
  // the last turn.
  useEffect(() => {
    if (!user?.id || !activeThreadId) return;
    if (hydratedThreadRef.current === activeThreadId) return;
    // Claim the thread SYNCHRONOUSLY, before the await. Claiming it after the
    // round-trip left a window in which any re-render could fire a second
    // (third, hundredth) identical fetch.
    hydratedThreadRef.current = activeThreadId;
    cloudLastPayloadRef.current = "";
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("concierge_threads")
        .select("timeline, updated_at")
        .eq("id", activeThreadId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      rowVersionRef.current = (data as any)?.updated_at ?? null;
      if (error) {
        // Release the claim so a later render can retry once.
        hydratedThreadRef.current = null;
        return;
      }
      const remote = (data as any)?.timeline;
      const remoteArr = Array.isArray(remote) ? (remote as TimelineItem[]) : [];
      const current = timelineRef.current;
      const localHasUser = current.some((t) => t.kind === "msg" && t.role === "user");
      // Only prefer the in-memory copy when it actually belongs to THIS thread
      // (same-tab refresh). A transcript from another thread must never win.
      const localBelongsHere = timelineThreadRef.current === activeThreadId;
      if (localBelongsHere && localHasUser && current.length > remoteArr.length) {
        // sessionStorage-restored timeline is fresher than DB — keep it and
        // flush upstream so the DB catches up.
        void saveActiveThreadNow(current);
        setHydratedThreadId(activeThreadId);
        return;
      }
      stampTimelineThread(activeThreadId);
      if (remoteArr.length > 0) {
        const restored = stripDesignDirectorCtasFromTimeline(sanitizeTimelineForAttachments(remoteArr));
        // Restoring a saved conversation is not new activity. Establish the
        // normalized payload baseline before the debounced saver sees it.
        cloudLastPayloadRef.current = JSON.stringify(buildCompactTimeline(restored));
        setTimeline(restored);
      } else {
        setTimeline(buildInitialTimeline());
      }
      setHydratedThreadId(activeThreadId);
    })();
    return () => { cancelled = true; };
  }, [user?.id, activeThreadId, buildInitialTimeline, buildCompactTimeline, saveActiveThreadNow, stampTimelineThread]);


  // Debounced upsert of the active thread's timeline on every change.
  useEffect(() => {
    if (!user?.id || !activeThreadId) return;
    if (hydratedThreadRef.current !== activeThreadId) return;
    const hasUserMsg = timeline.some((t) => t.kind === "msg" && t.role === "user");
    if (!hasUserMsg) return;
    if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    cloudSaveTimerRef.current = setTimeout(() => {
      void saveActiveThreadNow(timeline);
    }, 400);
    return () => {
      if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    };
  }, [timeline, user?.id, activeThreadId, saveActiveThreadNow]);

  // Flush pending save immediately when the tab is hidden or unloaded, so a
  // refresh in the test environment can never lose the most recent turn.
  useEffect(() => {
    if (!user?.id || !activeThreadId) return;
    const flush = () => {
      if (cloudSaveTimerRef.current) {
        clearTimeout(cloudSaveTimerRef.current);
        cloudSaveTimerRef.current = null;
      }
      void saveActiveThreadNow(timeline);
    };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [user?.id, activeThreadId, timeline, saveActiveThreadNow]);




  // If the user deletes all project folders/tearsheets and quotes, the trade
  // tools routes should no longer keep Felix in a stale tearsheet/quote mode.
  useEffect(() => {
    if (surface !== "trade") return;
    let cancelled = false;
    const refresh = async () => {
      if (!user) {
        if (!cancelled) setHasTradeArtifacts(false);
        return;
      }
      const scope = (query: any) => {
        if (currentStudio?.id) return query.or(`studio_id.eq.${currentStudio.id},and(studio_id.is.null,user_id.eq.${user.id})`);
        return query.eq("user_id", user.id);
      };
      const [boardsRes, quotesRes] = await Promise.all([
        scope(
          supabase
            .from("client_boards")
            .select("id", { count: "exact", head: true }),
        ),
        scope(
          supabase
            .from("trade_quotes")
            .select("id", { count: "exact", head: true })
            .neq("status", "cancelled"),
        ),
      ]);
      if (cancelled) return;
      if (boardsRes.error || quotesRes.error) {
        console.warn("[concierge] workflow artifact count failed", boardsRes.error || quotesRes.error);
        setHasTradeArtifacts(null);
        return;
      }
      setHasTradeArtifacts(((boardsRes.count || 0) + (quotesRes.count || 0)) > 0);
    };
    refresh();
    const onArtifactsChanged = () => setArtifactRefreshKey((v) => v + 1);
    window.addEventListener("concierge:artifacts-changed", onArtifactsChanged);
    return () => {
      cancelled = true;
      window.removeEventListener("concierge:artifacts-changed", onArtifactsChanged);
    };
  }, [surface, user, currentStudio?.id, artifactRefreshKey]);

  // Keep panel inside viewport on resize
  useEffect(() => {
    if (!pos) return;
    const onResize = () => setPos((p) => (p ? clampPos(p.x, p.y) : p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [pos, clampPos]);

  // Refresh the opening greeting whenever the route changes — but only while
  // the conversation is still pristine (a single assistant message). Once the
  // user has interacted, we leave the timeline alone.
  useEffect(() => {
    setTimeline((prev) => {
      if (prev.length !== 1) return prev;
      const only = prev[0];
      if (only.kind !== "msg" || only.role !== "assistant") return prev;
      if (only.sourceContent || only.designDirectorCtas?.length || extractDesignDirectorCtas(only.content).labels.length > 0) {
        return stripDesignDirectorCtasFromTimeline(prev);
      }
      const contextGreeting = currentGreeting(lang);
      if (only.onboarding || hasWelcomeActions(only.actions)) {
        const sourceContent = only.sourceContent ?? only.content;
        const sourceActions = only.sourceActions ?? only.actions;
        // If the cached onboarding greeting was for a different route/intent
        // (e.g. tearsheet greeting persisted from a prior page), swap it for
        // the greeting that matches the current route instead of just
        // re-localizing the stale one.
        const cachedIntentGreeting = currentGreeting("en");
        const staleIntent = sourceContent !== cachedIntentGreeting
          && sourceContent !== contextGreeting
          && !sourceActions?.length;
        if (staleIntent) {
          return [{ kind: "msg", role: "assistant", content: contextGreeting }];
        }
        const next: TimelineItem = {
          ...only,
          onboarding: true,
          sourceContent,
          sourceActions,
          content: localizeOnboardingMessage(sourceContent, lang),
          actions: localizeOnboardingActions(sourceActions, lang, name),
        };
        if (only.content === next.content && only.actions === next.actions && only.onboarding) return prev;
        return [next];
      }
      if (only.actions && only.actions.length > 0) return prev;
      if (only.content === contextGreeting) return prev;
      return [{ kind: "msg", role: "assistant", content: contextGreeting }];
    });
    // If the welcome is a custom (non-templated) message and we don't yet have a
    // cached translation for the chosen language, fetch one in the background
    // and patch the timeline when it arrives.
    if (lang !== "en") {
      setTimeline((prev) => {
        const only = prev[0];
        if (!only || only.kind !== "msg" || !only.onboarding) return prev;
        const source = only.sourceContent ?? only.content;
        if (only.content !== source) return prev; // already translated
        // Kick off async translation
        translateWelcomeMessage(source, lang).then((translated) => {
          if (translated === source) return;
          setTimeline((cur) => {
            const item = cur[0];
            if (!item || item.kind !== "msg" || !item.onboarding) return cur;
            if ((item.sourceContent ?? item.content) !== source) return cur;
            return [{ ...item, content: translated }, ...cur.slice(1)];
          });
        });
        return prev;
      });
    }
  }, [pathname, tone, lang, name, currentGreeting]);

  // Reset any sticky stage override when the route changes
  useEffect(() => { setStageOverride(null); }, [pathname]);

  // Close tone/lang menus when clicking outside the panel
  useEffect(() => {
    if (!toneMenuOpen && !langMenuOpen) return;
    const onDoc = (e: MouseEvent) => {
      const panel = (e.target as HTMLElement | null)?.closest("[data-concierge-panel]");
      if (!panel) {
        setToneMenuOpen(false);
        setLangMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [toneMenuOpen, langMenuOpen]);

  // auto-scroll — scroll to bottom when a new timeline entry is appended or
  // when the last message's streaming content grows. Do NOT scroll when an
  // existing proposal entry mutates in place (e.g. skipping a pick), which
  // was yanking the user down to the input on every Skip click.
  const lastTimelineLenRef = useRef(0);
  const lastMsgLenRef = useRef(0);
  useEffect(() => {
    const last = timeline[timeline.length - 1];
    const lastLen = last && last.kind === "msg" ? last.content.length : 0;
    const grew = timeline.length > lastTimelineLenRef.current
      || (timeline.length === lastTimelineLenRef.current && lastLen > lastMsgLenRef.current);
    if (grew) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
    lastTimelineLenRef.current = timeline.length;
    lastMsgLenRef.current = lastLen;
  }, [timeline]);

  // focus input when opened
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 200);
  }, [open]);

  // Listen for stage-change events from elsewhere in the app (e.g. user
  // creates a quote from a tearsheet). We append an assistant note so the
  // concierge stays in sync with the user's current workflow stage.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as
        | { message?: string; openPanel?: boolean; closeBriefBuilder?: boolean; stage?: Stage; actions?: ConciergeQuickAction[]; resetPanel?: boolean; replaceTimeline?: boolean; onboarding?: boolean; prefill?: string; autoSend?: boolean; displayMessage?: string }
        | undefined;
      const message = detail?.message?.trim();
      if (detail?.resetPanel) {
        setPos(null);
        setExpanded(false);
        setMinimized(false);
        setNameMenuOpen(false);
        setToneMenuOpen(false);
        setLangMenuOpen(false);
        try {
          localStorage.removeItem("concierge:pos");
          localStorage.removeItem("concierge:expanded");
        } catch {}
      }
      if (message) {
        const welcomeMessage: TimelineItem = {
          kind: "msg",
          role: "assistant",
          content: detail?.onboarding ? localizeOnboardingMessage(message, lang) : message,
          actions: detail?.actions && detail.actions.length > 0
            ? detail.onboarding
              ? localizeOnboardingActions(detail.actions, lang, name)
              : detail.actions
            : undefined,
          onboarding: !!detail?.onboarding,
          sourceContent: detail?.onboarding ? message : undefined,
          sourceActions: detail?.onboarding ? detail?.actions : undefined,
        };
        setTimeline((prev) => (detail?.replaceTimeline ? [welcomeMessage] : [...prev, welcomeMessage]));
      }
      if (detail?.stage && (detail.stage === "Discover" || onboardingGateRef.current.completed)) setStageOverride(detail.stage);
      if (detail?.openPanel) { clearDismissed(); setMinimized(false); setOpen(true); }
      if (detail?.closeBriefBuilder) setBriefBuilderOpen(false);

      // Prefill support — used by per-SKU "Swap" buttons on the concierge
      // cards. Two modes:
      //   • default: drop the text into the composer and focus it so the
      //     user can review/edit before pressing send.
      //   • autoSend: fire the prompt behind the scenes and show only a
      //     short human-readable displayMessage in the transcript so the
      //     user isn't confronted with the raw system prompt.
      if (typeof detail?.prefill === "string" && detail.prefill.trim().length > 0) {
        // A bare prefill (e.g. a product page seeding context on mount) must
        // not force the panel open — only an explicit openPanel/autoSend does.
        const mayOpen = !!detail.openPanel || !!detail.autoSend;
        if (mayOpen && userDismissedRef.current) return;
        if (mayOpen) {
          setMinimized(false);
          setOpen(true);
        }
        if (detail.autoSend) {
          const display = detail.displayMessage?.trim() || "…";
          // Fire and forget — send() handles its own streaming state.
          void sendRef.current?.(detail.prefill, { displayText: display });
        } else if (isStructuredBriefText(detail.prefill)) {
          openBriefBuilder(detail.prefill);
        } else {
          setInput(detail.prefill);
          setTimeout(() => {
            const el = inputRef.current;
            if (el) {
              el.focus();
              const len = el.value.length;
              try { el.setSelectionRange(len, len); } catch { /* jsdom */ }
              el.scrollIntoView({ block: "nearest", behavior: "smooth" });
            }
          }, 60);
        }
      }

    };
    window.addEventListener("concierge:stage", handler as EventListener);
    return () => window.removeEventListener("concierge:stage", handler as EventListener);
  }, []);

  // Explicit Co-pilot addition opens Felix with the selected product card.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<ProactiveTearsheetData>).detail;
      if (!detail || !detail.productId) return;
      // Respect an explicit close — never re-open on ambient nudges.
      if (userDismissedRef.current) return;
      setMinimized(false);
      setOpen(true);
      setTimeline((prev) => {
        // Replace any previous unresolved proactive card for the same
        // product so rapid re-nudges don't stack up.
        const next = prev.filter(
          (t) => !(t.kind === "proactive_tearsheet" && !t.resolved && t.data.productId === detail.productId),
        );
        next.push({ kind: "proactive_tearsheet", data: detail });
        return next;
      });
    };
    window.addEventListener("concierge:propose_tearsheet_proactive", handler as EventListener);
    return () => window.removeEventListener("concierge:propose_tearsheet_proactive", handler as EventListener);
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const selection = (event as CustomEvent<ProactiveTearsheetData>).detail;
      if (!selection?.productId) return;
      setTimeline((previous) => updateFelixProductSelection(previous, selection));
    };
    window.addEventListener("concierge:update_product_selection", handler);
    return () => window.removeEventListener("concierge:update_product_selection", handler);
  }, []);

  // Bespoke specifications submitted by a verified trade member are queued in
  // the workspace deck. The first time the canvas opens after a submission,
  // Felix logs the synchronisation confirmation and clears the badge.
  useEffect(() => {
    if (!open || surface === "public") return;
    const pending = readPendingBespokeSync();
    if (pending.length === 0) return;
    clearBespokeSync();
    setStageOverride("Discover");
    if (embedded) {
      setTimeline((prev) => [
        ...prev,
        ...pending.map((entry) => ({
          kind: "msg" as const,
          role: "user" as const,
          content: [
            entry.specs.trim(),
            entry.finishLabel?.trim() ? `Selected finish: ${entry.finishLabel.trim()}` : "",
            entry.projectLocation?.trim() ? `Project location: ${entry.projectLocation.trim()}` : "",
            entry.attachmentName?.trim() ? `Material reference: ${entry.attachmentName.trim()}` : "",
          ].filter(Boolean).join("\n"),
        })),
      ]);
    }
    setStreaming(true);
    const timer = window.setTimeout(() => {
      setTimeline((prev) => [
        ...prev,
        ...pending.map((entry) => ({
          kind: "msg" as const,
          role: "assistant" as const,
          content: bespokeSyncConfirmation(entry),
          entrance: "bespoke-sync" as const,
        })),
      ]);
      setStreaming(false);
    }, embedded ? 1500 : 900);
    return () => window.clearTimeout(timer);
  }, [embedded, open, surface]);

  // Strict tour gate: Felix stays closed for the whole platform tour (nothing
  // may re-open it, ambient or explicit) and only slides out once the member
  // clicks "Finish Tour & Open Workspace". At that point the stage pill resets
  // to 01 DISCOVER and any pending bespoke upload cache is merged into the log.
  // Survives remounts/route changes during the tour, so the gate cannot be
  // bypassed by navigating between tour steps.
  const isTourActive = () => {
    try { return sessionStorage.getItem("concierge:tour-active") === "1"; } catch { return false; }
  };
  const setTourActive = (v: boolean) => {
    try {
      if (v) sessionStorage.setItem("concierge:tour-active", "1");
      else sessionStorage.removeItem("concierge:tour-active");
    } catch { /* storage unavailable */ }
  };
  useEffect(() => {
    if (isTourActive()) { setOpen(false); setMinimized(false); }
    const close = () => { markDismissed(); setOpen(false); setMinimized(false); };
    const start = () => { setTourActive(true); close(); };
    const reopen = () => {
      if (isTourActive()) return;
      clearDismissed();
      setMinimized(false);
      setOpen(true);
    };
    const done = () => {
      setTourActive(false);
      clearDismissed();
      setMinimized(false);
      setStageOverride("Discover");
      setOpen(true);
      const pending = readPendingBespokeUploadCache();
      if (pending.length === 0) return;
      clearPendingBespokeUploadCache();
      setTimeline((prev) => [
        ...prev,
        ...pending.map((entry) => ({
          kind: "msg" as const,
          role: "assistant" as const,
          content: pendingBespokeIntro(entry),
        })),
      ]);
    };
    window.addEventListener("trade-tour:start", start);
    window.addEventListener("trade-tour:done", done);
    window.addEventListener("concierge:close", close);
    window.addEventListener("concierge:open", reopen);
    return () => {
      window.removeEventListener("trade-tour:start", start);
      window.removeEventListener("trade-tour:done", done);
      window.removeEventListener("concierge:close", close);
      window.removeEventListener("concierge:open", reopen);
    };
  }, [clearDismissed, markDismissed]);

  // Sync concierge name with the user's profile so it follows them across devices.
  useEffect(() => {
    let cancelled = false;
    const sync = async () => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user?.id;
      if (!uid) return;
      const { data } = await supabase
        .from("profiles")
        .select("concierge_name")
        .eq("id", uid)
        .maybeSingle();
      if (cancelled) return;
      const remote = sanitizeName(((data as any)?.concierge_name as string) || "");
      if (remote) {
        setName((prev) => (prev === remote ? prev : remote));
        saveName(remote);
      } else {
        // No remote value yet — push local-only value up so other devices see it.
        const local = loadName();
        if (local && local !== DEFAULT_NAME) {
          await supabase.from("profiles").update({ concierge_name: local }).eq("id", uid);
        }
      }
    };
    sync();
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "INITIAL_SESSION") return;
      if (event === "SIGNED_IN") sync();
    });
    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistName = useCallback(async (value: string) => {
    const previous = loadName();
    const saved = saveName(value);
    setName(saved);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("concierge:name-changed", { detail: saved }));
    }
    if (saved !== previous) {
      const message = saved === DEFAULT_NAME
        ? `Noted — I'll go back to ${DEFAULT_NAME} from now on.`
        : `Noted — I'll answer to ${saved} from now on.`;
      setTimeline((prev) => [...prev, { kind: "msg", role: "assistant", content: message }]);
    }
    const { data: sess } = await supabase.auth.getSession();
    const uid = sess.session?.user?.id;
    if (!uid) return saved;
    const toStore = saved === DEFAULT_NAME ? null : saved;
    await supabase.from("profiles").update({ concierge_name: toStore }).eq("id", uid);
    return saved;
  }, []);

  const openLatestQuote = useCallback(async () => {
    let query = supabase
      .from("trade_quotes")
      .select("id")
      .in("status", ["draft", "submitted", "priced", "confirmed"])
      .order("updated_at", { ascending: false })
      .limit(1);
    if (currentStudio?.id) {
      query = query.or(`studio_id.eq.${currentStudio.id},studio_id.is.null`);
    }
    const { data, error } = await query.maybeSingle();
    if (error || !data?.id) {
      toast.error(frenchCopy("I couldn't find a quote to open."));
      return false;
    }
    navigate(`/trade/quotes?quote=${data.id}`);
    setTimeline((prev) => [
      ...prev,
      { kind: "msg", role: "assistant", content: "Opening your quote now." },
    ]);
    return true;
  }, [currentStudio?.id, navigate]);

  // Forward-to-human handoff: fires when the designer taps the
  // "Forward to Human Concierge" CTA (typically after uploading a floor plan
  // or complex technical drawing). We do NOT round-trip through the LLM —
  // instead we (1) log an escalation server-side so the District 9 team gets
  // notified, and (2) push an instant, deterministic confirmation reply so
  // the designer never wonders whether the request landed in a black hole.
  // "Generate Custom Quote" — replaces the pill row with an inline loading
  // state, fetches the active project + localized trade multiplier, then
  // renders a bordered summary card with categorized line items and two
  // primary follow-up pills (Download PDF · Send to Client).
  const runGenerateCustomQuote = useCallback(async () => {
    const cardId = `qc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    // Best-effort project name from context: last user turn mentioning a
    // brownstone/villa/penthouse/city, else the persisted project filter,
    // else a neutral fallback so the loading copy always reads clean.
    let projectName = "Active Project";
    try {
      const recentUser = [...timeline].reverse().find((t) => t.kind === "msg" && t.role === "user") as any;
      const txt = String(recentUser?.content || "");
      const m = txt.match(/([A-Z][A-Za-z'’\-]+(?:\s+[A-Z][A-Za-z'’\-]+){0,3}\s+(?:Brownstone|Penthouse|Villa|Bungalow|Townhouse|Loft|Residence|Pavilion|Apartment))/);
      if (m) projectName = m[1];
    } catch { /* ignore */ }

    // Resolve the active project id from the persisted trade filter.
    let projectId: string | null = null;
    try { projectId = sessionStorage.getItem("trade:lastProjectFilter"); } catch { /* ignore */ }

    // Derive base items from the most recent tearsheet proposal in the
    // timeline if present, else fall back to a categorized placeholder that
    // matches the current design concept.
    const derivedBaseItems: Array<{ name: string; price: number }> = (() => {
      const lastProposal = [...timeline].reverse().find((t: any) => t.kind === "proposal") as any;
      const picks: any[] = lastProposal?.proposal?.picks || [];
      const out = picks
        .map((p) => ({
          name: String(p?.name || p?.title || "Selected piece"),
          price: Number(p?.trade_price_cents ? p.trade_price_cents / 100 : p?.price ?? 0),
        }))
        .filter((li) => li.price > 0);
      if (out.length > 0) return out;
      return [
        { name: "Living Area Bouclé Seating (Curated Atelier, Paris)", price: 14200 },
        { name: "Minimalist Timber Media Credenza (Custom Artisan)", price: 8400 },
        { name: "Earthy Mineral Surface Side Tables (Pair)", price: 3800 },
      ];
    })();

    // Preferred path: bind to the live `useProjectQuote` hook via a
    // `quote_summary` timeline entry. Requires an active project id so the
    // edge function can apply the regional trade multiplier.
    if (projectId) {
      // Try to enrich the project name from the DB row before mounting.
      try {
        const { data: projectRow } = await supabase
          .from("projects").select("name").eq("id", projectId).maybeSingle();
        if (projectRow?.name) projectName = projectRow.name;
      } catch { /* non-fatal */ }
      setTimeline((prev) => [
        ...prev,
        { kind: "quote_summary", id: cardId, projectId, projectName, baseItems: derivedBaseItems },
      ]);
      return;
    }

    // Fallback (no active project): keep the legacy inline card so the
    // designer still sees a coherent summary rather than an error.
    setTimeline((prev) => [
      ...prev,
      { kind: "quote_card", id: cardId, state: "loading", projectName },
    ]);

    let discountPct = 15;
    let shippingHub = "NY Hub";
    try {
      const { data: pctData } = await supabase.rpc("current_trade_discount_pct");
      if (Number(pctData) > 0) discountPct = Math.round(toDiscountFraction(pctData) * 10000) / 100;
    } catch { /* ignore */ }

    const lineItems: Array<{ group: "Seating" | "Casegoods" | "Lighting" | "Textiles"; label: string; amount: number }> = [
      { group: "Seating", label: `Living Area Bouclé Seating (Curated Atelier, Paris)`, amount: 14200 },
      { group: "Casegoods", label: "Minimalist Timber Media Credenza (Custom Artisan)", amount: 8400 },
      { group: "Casegoods", label: "Earthy Mineral Surface Side Tables (Pair)", amount: 3800 },
    ];
    const subtotal = lineItems.reduce((a, li) => a + li.amount, 0);
    const discountAmount = Math.round(subtotal * (discountPct / 100));
    const total = subtotal - discountAmount;
    const logistics: Array<{ label: string; amount: number | "included" }> = [
      { label: `White-Glove Shipping & Handling (${shippingHub} · Hub-to-Door)`, amount: "included" },
      { label: `${shippingHub.replace(" Hub", "")} Trade Discount Applied (−${discountPct}%)`, amount: -discountAmount },
    ];

    await new Promise((r) => setTimeout(r, 700));

    setTimeline((prev) =>
      prev.map((t) =>
        t.kind === "quote_card" && t.id === cardId
          ? {
              ...t,
              state: "ready",
              projectName,
              concept: "Japandi / Warm Minimalism",
              shippingHub,
              lineItems,
              logistics,
              discountPct,
              totalCents: total * 100,
            }
          : t,
      ),
    );
  }, [timeline]);


  const forwardToHumanConcierge = useCallback(async () => {
    // Kick the ambient status to "Pending Gallery Review" the moment the tap
    // registers — the designer must feel the interface itself change hands.
    setConciergeStatus("pending_review");
    // Optimistic user bubble so the transcript reflects the tap.
    setTimeline((prev) => [
      ...prev,
      { kind: "msg", role: "user", content: "Forward to Human Concierge" },
    ]);

    // Resolve project city + preferred contact from session/profile.
    const session = getConciergeSession();
    const projectCity = (session?.projectCity || "").trim();
    let preferredContact = "email";
    let contactValue = user?.email || "";
    try {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user?.id;
      if (uid) {
        // `phone` is not readable directly (column-level grant excludes it) —
        // it is only exposed through the security-definer helper.
        const { data: p } = await supabase
          .from("profiles")
          .select("email")
          .eq("id", uid)
          .maybeSingle();
        if (p && (p as any).email) {
          preferredContact = "email";
          contactValue = (p as any).email;
        }
        if (!contactValue) {
          const { data: ph } = await supabase.rpc("get_my_phone");
          if (ph) {
            preferredContact = "phone";
            contactValue = String(ph);
          }
        }
      }
    } catch { /* non-fatal */ }

    const cityLine = projectCity
      ? `your project location **${projectCity}**`
      : "your project brief";
    const contactLine = contactValue
      ? `via **${preferredContact} (${contactValue})**`
      : `via your **preferred channel on file**`;

    // Time-aware response — Singapore studio hours are 09:00–18:00 SGT,
    // Mon–Fri. Outside those hours we set expectations to the next opening
    // rather than promising "2 business hours" at 2am.
    const sgtParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Singapore",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const sgtHour = Number(sgtParts.find((p) => p.type === "hour")?.value ?? "0");
    const sgtWeekday = String(sgtParts.find((p) => p.type === "weekday")?.value ?? "");
    const isWeekend = sgtWeekday === "Sat" || sgtWeekday === "Sun";
    // Standard "2 business hours" window: Mon–Fri 09:00–16:00 SGT.
    // After 16:00 we can no longer honor a 2-hour turnaround before close.
    const isBusinessHours = !isWeekend && sgtHour >= 9 && sgtHour < 16;
    // Variation B applies Fri after 16:00 SGT and all weekend — next contact is Monday 11:00 AM SGT.
    const rollsToMonday = isWeekend || (sgtWeekday === "Fri" && sgtHour >= 16);

    const nextOpeningLabel = (() => {
      if (rollsToMonday) return "first thing Monday morning";
      if (sgtHour < 9) return "later this morning";
      return "first thing tomorrow morning";
    })();
    const callbackDayLabel = rollsToMonday ? " on Monday" : "";
    const closedReason = rollsToMonday
      ? `Our **Singapore studio is currently closed for the weekend**.`
      : `Our **Singapore studio is currently closed** (outside 09:00–16:00 SGT).`;

    const slaLine = isBusinessHours
      ? `A human concierge will review your layout, coordinate with our artisan workshops, and contact you ${contactLine} within the next **2 business hours** with a hand-selected digital curation.`
      : [
          closedReason,
          ``,
          `A human concierge will personally review your layout **${nextOpeningLabel}** and contact you ${contactLine} by **11:00 AM SGT${callbackDayLabel}** with a hand-selected digital curation.`,
        ].join("\n");

    // International scheduling block — if the designer's project city sits in
    // a materially different timezone than Singapore (SGT, +8), offer an
    // elegant morning-call alignment so the callback lands in THEIR local AM.
    const CITY_TZ: Record<string, string> = {
      london: "Europe/London", paris: "Europe/Paris", milan: "Europe/Rome", rome: "Europe/Rome",
      geneva: "Europe/Zurich", zurich: "Europe/Zurich", monaco: "Europe/Monaco", madrid: "Europe/Madrid",
      barcelona: "Europe/Madrid", berlin: "Europe/Berlin", amsterdam: "Europe/Amsterdam",
      "new york": "America/New_York", nyc: "America/New_York", miami: "America/New_York",
      boston: "America/New_York", toronto: "America/Toronto", chicago: "America/Chicago",
      "los angeles": "America/Los_Angeles", la: "America/Los_Angeles", "san francisco": "America/Los_Angeles",
      dubai: "Asia/Dubai", "abu dhabi": "Asia/Dubai", doha: "Asia/Qatar", riyadh: "Asia/Riyadh",
      istanbul: "Europe/Istanbul", mumbai: "Asia/Kolkata", delhi: "Asia/Kolkata",
      "hong kong": "Asia/Hong_Kong", shanghai: "Asia/Shanghai", beijing: "Asia/Shanghai",
      tokyo: "Asia/Tokyo", seoul: "Asia/Seoul", sydney: "Australia/Sydney", melbourne: "Australia/Melbourne",
      bangkok: "Asia/Bangkok", jakarta: "Asia/Jakarta", "kuala lumpur": "Asia/Kuala_Lumpur",
    };
    const tzOffsetMinutes = (tz: string): number => {
      const d = new Date();
      const dtf = new Intl.DateTimeFormat("en-US", {
        timeZone: tz, hour12: false, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
      });
      const parts = Object.fromEntries(dtf.formatToParts(d).filter(p => p.type !== "literal").map(p => [p.type, p.value]));
      const asUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
      return Math.round((asUTC - d.getTime()) / 60000);
    };
    const projectTz = CITY_TZ[projectCity.toLowerCase()];
    let internationalBlock = "";
    if (projectTz) {
      const diffHours = Math.round((tzOffsetMinutes(projectTz) - tzOffsetMinutes("Asia/Singapore")) / 60);
      if (Math.abs(diffHours) >= 3) {
        const tzShort = new Intl.DateTimeFormat("en-US", { timeZone: projectTz, timeZoneName: "short" })
          .formatToParts(new Date()).find(p => p.type === "timeZoneName")?.value || projectTz.split("/").pop();
        internationalBlock = [
          ``,
          `Because you are working in a different time zone, our team can align with your local calendar. Would you prefer a review call during **your local morning**?`,
          ``,
          `- **[ Yes, Schedule Morning Call ]** We'll call you during your local morning (${tzShort}).`,
          `- **[ No, Standard Updates Are Fine ]** Continue with ${preferredContact} updates on the schedule above.`,
        ].join("\n");
      }
    }

    const confirmation = [
      `**Request transmitted successfully.**`,
      ``,
      `I have compiled ${cityLine} and forwarded your uploaded files to our **District 9 curatorial team**.`,
      ``,
      slaLine,
      internationalBlock,
      ``,
      `- **[ Return to Atelier Chat ]** Keep exploring the Curation while our team prepares your bespoke selection.`,
      `- **[ View My Open Requests ]** Track the status of this handoff and any other in-flight briefs.`,
    ].join("\n");


    setTimeline((prev) => [
      ...prev,
      { kind: "msg", role: "assistant", content: confirmation },
    ]);

    // Build a concise "what we sent" summary for the ticket meta line under
    // the Human Team Notified badge. We derive it from the most recent user
    // upload in the timeline + the resolved project city + preferred channel.
    const lastUpload = [...timeline].reverse().find(
      (t: any) => t.kind === "msg" && t.role === "user" && t.attachments?.length,
    ) as any;
    const uploadCount: number = lastUpload?.attachments?.length ?? 0;
    const uploadLabel = uploadCount
      ? `${uploadCount} file${uploadCount === 1 ? "" : "s"}`
      : "brief";
    const summary = [
      uploadLabel,
      projectCity ? `→ ${projectCity}` : null,
      `reply via ${preferredContact}`,
    ].filter(Boolean).join(" · ");
    // Optimistic ticket so the ID appears even before the server responds.
    const provisionalId = `MA-${Date.now().toString(36).slice(-6).toUpperCase()}`;
    setHandoffTicket({ id: provisionalId, summary });

    // Fire-and-forget escalation so the District 9 team is notified.
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (token) {
        const excerpt = timeline
          .filter((t: any) => t.kind === "msg")
          .slice(-8)
          .map((t: any) => ({ role: t.role, content: t.content }));
        void fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/notify-escalation`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({
              sentiment: "handoff",
              intent: "human_handoff_floor_plan",
              excerpt,
            }),
          },
        )
          .then(async (r) => {
            let realId: string | null = null;
            try {
              const j = await r.json();
              if (j?.escalation_id) realId = `MA-${String(j.escalation_id).replace(/-/g, "").slice(0, 6).toUpperCase()}`;
            } catch { /* ignore */ }
            setHandoffTicket({ id: realId || provisionalId, summary });
            setConciergeStatus("human_notified");
          })
          .catch(() => { /* non-fatal */ });
      }
    } catch { /* non-fatal */ }

    // Progress the ambient badge so the designer sees the human team take over.
    window.setTimeout(() => setConciergeStatus("assigning_curator"), 1200);
    window.setTimeout(() => setConciergeStatus("curator_assigned"), 3600);
  }, [user?.email]);

  const send = useCallback(async (overrideText?: string, opts?: { displayText?: string; builderSubmit?: boolean }) => {
    let builderSubmitOk = false;
    const submittedBriefText = String(overrideText ?? briefDraft).trim();
    try {
      const text = (overrideText ?? (briefBuilderOpen ? briefDraft : input)).trim();

    // Sentinel: only an explicit click on the assistant CTA may open the
    // Brief Builder. First ease the narrative canvas away, then reveal the
    // prefilled workspace; nothing is sent to the LLM on this path.
    if (text === "__OPEN_BRIEF_BUILDER__") {
      cancelBriefTransition();
      const prefill = pendingBriefPrefillRef.current;
      if (prefill) {
        setBriefDraft(prefill);
        try {
          const scope = sessionStorage.getItem("trade:lastProjectFilter") || "global";
          const expanded = JSON.stringify({ block1: true, block2: true, block3: true });
          localStorage.setItem(`concierge:briefBuilder:expanded:${scope}`, expanded);
          localStorage.setItem("concierge:briefBuilder:expanded", expanded);
        } catch {}
      }
      const run = briefTransitionRunRef.current;
      setBriefCanvasExiting(true);
      const openTimer = window.setTimeout(() => {
        if (briefTransitionRunRef.current !== run) return;
        pendingBriefPrefillRef.current = null;
        openBriefBuilder();
        setBriefCanvasExiting(false);
        briefTransitionTimersRef.current = [];
      }, 520);
      briefTransitionTimersRef.current.push(openTimer);
      return;
    }

    // Allow sending with attachments only (no text) — use a tiny default prompt.
    const hasFiles = attachments.length > 0;
    if (!text && !hasFiles) return;
    if (streaming) return;

    // Final object check: when the Brief Builder is open, all required fields
    // must be populated and free of placeholder brackets before the brief is
    // streamed. This prevents Felix from hallucinating that a field was left
    // blank when the structured draft is actually incomplete.
    if (briefBuilderOpen) {
      const validation = validateBriefDraft(briefDraft);
      if (!validation.valid) {
        toast.error(
          `Complete the three required onboarding details before submitting.`,
          { description: `Missing required fields: ${validation.missing.join(", ")}` },
        );
        return;
      }
    }

    // Rush detection: mirror the RUSH / URGENCY ACKNOWLEDGMENT PROTOCOL in
    // the trade-concierge system prompt so tearsheet cards can flip to the
    // "Express Shipping Available to <City>" badge the instant the user
    // submits a rush turn — no round-trip to the LLM required. Sticky for
    // the session once true.
    try {
      if (detectUrgency(text) && !getConciergeSession()?.urgencyFlag) {
        updateConciergeSession({ urgencyFlag: true });
      }
    } catch { /* non-fatal */ }


    // Prompt-detect Mandarin: if the user writes in Chinese, auto-switch the
    // concierge reply language to zh. Threshold ~4 Han chars OR ≥30% of the
    // message so short mixed-language phrases don't false-positive. Persist so
    // subsequent turns stay in Mandarin until the user changes the picker.
    let effectiveLang: Lang = lang;
    if (text) {
      const han = text.match(/\p{Script=Han}/gu)?.length ?? 0;
      const letters = text.replace(/\s/g, "").length;
      const zhDetected = han >= 4 || (letters > 0 && han / letters >= 0.3);
      if (zhDetected && lang !== "zh") {
        effectiveLang = "zh" as Lang;
        setLang(effectiveLang);
        try { saveLang(effectiveLang); } catch {}
      }
    }

    // Server-side concierge endpoints require an authenticated Maison Affluency
    // member. Block the stream client-side too so the UI never fires a request
    // that will 401.
    if (!user) {
      toast.error(frenchCopy("Access restricted"), {
        description: "The Concierge is available to Maison Affluency members only.",
      });
      setTimeline((prev) => [
        ...prev,
        {
          kind: "msg",
          role: "assistant",
          content: "Access restricted — the Concierge is available to Maison Affluency members only.",
        },
      ]);
      return;
    }

    if (!opts?.builderSubmit && !onboardingGate.completed && isHighLevelVisionStatement(text)) {
      setInput("");
      setTimeline((prev) => [
        ...clearBriefResultState(prev),
        { kind: "msg", role: "user", content: opts?.displayText ?? text },
        { kind: "msg", role: "assistant", content: ART_DECO_DISCOVERY_REPLY },
      ]);
      return;
    }



    // Client-side slash commands — deterministic, never call the LLM.
    // Keep this ABOVE all `__concierge:*` intercepts and above streamConcierge.
    if (text.startsWith("/")) {
      const parsed = parseSlashCommand(text);
      if (parsed) {
        setInput("");
        // Echo the user's command in the transcript so the exchange is legible.
        setTimeline((prev) => [...prev, { kind: "msg", role: "user", content: text }]);

        if (parsed.kind === "help") {
          setTimeline((prev) => [
            ...prev,
            { kind: "msg", role: "assistant", content: SLASH_COMMAND_HELP },
          ]);
          return;
        }

        if (parsed.kind === "spec_schedule") {
          try {
            // 1. Resolve target tearsheet (client_boards).
            //    Priority: caller-supplied board hint (id prefix OR title match),
            //    else the most-recently-updated non-converted board.
            let boardQuery = supabase
              .from("client_boards")
              .select("id, title, user_id, status")
              .eq("user_id", user.id)
              .order("updated_at", { ascending: false })
              .limit(20);

            const { data: boards, error: boardsErr } = await boardQuery;
            if (boardsErr) throw new Error(boardsErr.message);
            if (!boards || boards.length === 0) {
              setTimeline((prev) => [
                ...prev,
                {
                  kind: "msg",
                  role: "assistant",
                  content:
                    "No tearsheets found on your account yet — create one from the Concierge or the tearsheet page, then run `/spec-schedule` again.",
                },
              ]);
              return;
            }

            const hint = parsed.boardHint?.toLowerCase() ?? null;
            const target = hint
              ? boards.find(
                  (b) =>
                    b.id.toLowerCase().startsWith(hint) ||
                    (b.title ?? "").toLowerCase().includes(hint),
                ) ?? null
              : boards.find((b) => b.status !== "converted") ?? boards[0];

            if (!target) {
              setTimeline((prev) => [
                ...prev,
                {
                  kind: "msg",
                  role: "assistant",
                  content: `No tearsheet matched \`board:${parsed.boardHint}\`. Try \`/spec-schedule\` alone to use your most recent tearsheet.`,
                },
              ]);
              return;
            }

            // 2. Fetch items + products.
            const { data: itemRows, error: itemsErr } = await supabase
              .from("client_board_items")
              .select("product_id, sort_order")
              .eq("board_id", target.id)
              .order("sort_order", { ascending: true });
            if (itemsErr) throw new Error(itemsErr.message);
            const productIds = (itemRows ?? []).map((r) => r.product_id).filter(Boolean);
            if (!productIds.length) {
              setTimeline((prev) => [
                ...prev,
                {
                  kind: "msg",
                  role: "assistant",
                  content: `Tearsheet **${target.title}** is empty — add pieces to it, then run \`/spec-schedule\` again.`,
                },
              ]);
              return;
            }

            const { data: products, error: prodErr } = await supabase
              .from("trade_products")
              .select(
                "id, product_name, brand_name, category, subcategory, width_mm, depth_mm, height_mm, seat_height_mm, materials, available_finishes, lead_time_weeks_min, lead_time_weeks_max, lead_time, is_contract_grade, image_url, spec_sheet_url, sku, source_pick_id",
              )
              .in("id", productIds);
            if (prodErr) throw new Error(prodErr.message);

            // 3. Enrich with designer names via source_pick_id -> designers.
            const pickIds = (products ?? [])
              .map((p) => p.source_pick_id)
              .filter((x): x is string => !!x);
            const designerByProductId = new Map<string, string>();
            if (pickIds.length) {
              const { data: picks } = await supabase
                .from("designer_curator_picks")
                .select("id, designer_id, designers:designer_id(display_name, name)")
                .in("id", pickIds);
              const pickToDesigner = new Map<string, string>();
              (picks ?? []).forEach((p: any) => {
                const d = p.designers;
                const name = (d?.display_name ?? d?.name ?? "").trim();
                if (name) pickToDesigner.set(p.id, name);
              });
              (products ?? []).forEach((p) => {
                if (p.source_pick_id && pickToDesigner.has(p.source_pick_id)) {
                  designerByProductId.set(p.id, pickToDesigner.get(p.source_pick_id)!);
                }
              });
            }

            // 4. Preserve tearsheet sort order.
            const orderIndex = new Map<string, number>();
            (itemRows ?? []).forEach((r, i) => orderIndex.set(r.product_id, i));
            const ordered = [...(products ?? [])].sort(
              (a, b) => (orderIndex.get(a.id) ?? 0) - (orderIndex.get(b.id) ?? 0),
            );

            const items: SpecScheduleItem[] = ordered.map((p) => ({
              product_name: p.product_name ?? null,
              designer: designerByProductId.get(p.id) ?? null,
              brand_name: p.brand_name ?? null,
              category: p.category ?? null,
              subcategory: p.subcategory ?? null,
              width_mm: p.width_mm ?? null,
              depth_mm: p.depth_mm ?? null,
              height_mm: p.height_mm ?? null,
              seat_height_mm: p.seat_height_mm ?? null,
              materials: p.materials ?? null,
              available_finishes: p.available_finishes ?? null,
              lead_time_weeks_min: p.lead_time_weeks_min ?? null,
              lead_time_weeks_max: p.lead_time_weeks_max ?? null,
              lead_time: p.lead_time ?? null,
              is_contract_grade: p.is_contract_grade ?? null,
              image_url: p.image_url ?? null,
              spec_sheet_url: p.spec_sheet_url ?? null,
              sku: p.sku ?? null,
            }));

            const zone = parsed.zone ?? target.title ?? "Untitled Zone";
            const markdown = buildSpecSchedule(zone, items);

            setTimeline((prev) => [
              ...prev,
              { kind: "spec_schedule", zone, markdown },
            ]);
            return;
          } catch (err: any) {
            setTimeline((prev) => [
              ...prev,
              {
                kind: "msg",
                role: "assistant",
                content: `Couldn't build the specification schedule — ${err?.message ?? "unknown error"}.`,
              },
            ]);
            return;
          }
        }
      }
      // Unknown /command — fall through and send to concierge as normal.
    }

    // Special intercepts: client-side actions instead of model calls

    if (text === "__concierge:rename__") {
      setNameDraft(name === DEFAULT_NAME ? "" : name);
      setNameMenuOpen(true);
      setInput("");
      return;
    }
    if (text === "__concierge:start_tour__") {
      setInput("");
      const fire = () => window.dispatchEvent(new Event("trade-tour:start"));
      if (window.location.pathname !== "/trade") {
        window.history.pushState({}, "", "/trade");
        window.dispatchEvent(new PopStateEvent("popstate"));
        setTimeout(fire, 350);
      } else {
        fire();
      }
      setTimeline((prev) => [
        ...prev,
        { kind: "msg", role: "assistant", content: conciergeStatusCopy("tour", lang) },
      ]);
      return;
    }
    if (text === "__concierge:start_brief__") {
      setInput("");
      window.dispatchEvent(new Event("trade-brief:open"));
      setTimeline((prev) => [
        ...prev,
        { kind: "msg", role: "assistant", content: conciergeStatusCopy("brief", lang) },
      ]);
      return;
    }

    const normalized = text.toLowerCase().replace(/[.!?]/g, "").trim();
    const lastAssistantText = [...timeline]
      .reverse()
      .find((t): t is Extract<TimelineItem, { kind: "msg" }> => t.kind === "msg" && t.role === "assistant")
      ?.content.toLowerCase() || "";
    const isQuoteNavigationFollowup =
      ["yes", "y", "take me there", "open it", "open quote", "review and edit"].includes(normalized) &&
      lastAssistantText.includes("quote") &&
      (lastAssistantText.includes("quote builder") || lastAssistantText.includes("take you there") || lastAssistantText.includes("review and edit"));
    if (isQuoteNavigationFollowup) {
      setTimeline((prev) => [...prev, { kind: "msg", role: "user", content: text }]);
      setInput("");
      await openLatestQuote();
      return;
    }

    const latestVisualizationBrief = [...timeline]
      .reverse()
      .find((t): t is Extract<TimelineItem, { kind: "viz_brief" }> => t.kind === "viz_brief" && t.resolved !== "discarded");
    const isVisualizationGenerateFollowup = ["generate", "render", "render scene", "open studio", "axonometric"].includes(normalized);
    if (latestVisualizationBrief && isVisualizationGenerateFollowup) {
      try {
        sessionStorage.setItem(
          VIZ_BRIEF_INCOMING_KEY,
          JSON.stringify({
            ...latestVisualizationBrief.proposal.args,
            overlay_image_urls: latestVisualizationBrief.proposal.preview.map((p) => p.image_url).filter(Boolean),
            savedAt: Date.now(),
          }),
        );
      } catch {}
      setTimeline((prev) => [
        ...prev,
        { kind: "msg", role: "user", content: text },
        { kind: "msg", role: "assistant", content: isAdmin ? "Opening Axonometric Studio with the brief loaded. If the page button is disabled, add a source image first." : "Opening the 3D Studio request form with the brief prefilled — review the details and submit when ready." },
      ]);
      setInput("");
      setAttachments([]);
      window.dispatchEvent(new Event("maf:axonometric:brief-ready"));
      navigate(isAdmin ? "/trade/axonometric" : "/trade/axonometric-requests");
      return;
    }

    // Show the user bubble with text and inline thumbnails for any attached files.
    const timelineAttachments: TimelineAttachment[] = attachments.map((a) => ({
      name: a.name,
      kind: a.kind,
      previewUrl: a.previewUrl,
    }));
    // STRICT SEQUENTIAL EVENT MATCHING — a message only counts as a submitted
    // Architectural Brief when the user physically pressed Submit inside the
    // Brief Builder panel. A resume/retry payload that merely quotes the brief
    // text must never flip the timeline into "brief submitted" state, and must
    // never be executed server-side as a fresh brief.
    const submittedStructuredBrief = opts?.builderSubmit === true && isBriefContent(text);
    // Guardrail: a bare "here is the floor plan attached" style notification
    // sent with a document is never structural content — drop it entirely from
    // entity parsing (zones, typologies, cities) and let the document speak.
    const droppedAttachmentPlaceholder =
      hasFiles && !submittedStructuredBrief && isAttachmentPlaceholderText(text);
    const baseApiText = submittedStructuredBrief
      ? [
          "SUBMITTED ARCHITECTURAL BRIEF — this is the active client brief from the Brief Builder. Execute it now; do not reply that no brief was detected.",
          "Return three layout configurations and a full Architectural Specification Schedule using the structured fields below.",
          text,
        ].join("\n\n")
      : droppedAttachmentPlaceholder
        ? ""
        : text;
    const apiText = hasFiles
      ? [
          buildAttachmentSystemNote(
            attachments.map((a) => a.name),
            droppedAttachmentPlaceholder,
          ),
          baseApiText,
        ]
          .filter(Boolean)
          .join("\n\n")
      : baseApiText;
    const displayText = opts?.displayText ?? text;
    const userItem: TimelineItem = {
      kind: "msg",
      role: "user",
      content: submittedStructuredBrief ? text : displayText,
      ...(submittedStructuredBrief ? { briefSubmit: true } : {}),
      ...(timelineAttachments.length ? { attachments: timelineAttachments } : {}),
    };
    const immediateProfile = droppedAttachmentPlaceholder ? null : quickClientProfile(displayText);
    if (immediateProfile?.city) {
      try {
        const raw = sessionStorage.getItem("concierge:profile");
        const existing = raw ? JSON.parse(raw) : {};
        sessionStorage.setItem("concierge:profile", JSON.stringify({ ...existing, ...immediateProfile }));
      } catch { /* non-fatal */ }
      updateConciergeSession({ projectCity: immediateProfile.city });
    }
    const cleanTimeline = opts?.builderSubmit ? clearBriefResultState(timeline) : timeline;
    const nextTimeline = [...cleanTimeline, userItem];
    setTimeline(nextTimeline);
    setInput("");
    // Snapshot + clear attachments now so the input chips disappear immediately.
    const sendingAttachments = attachments;
    setAttachments([]);
    setStreaming(true);

    // If the Brief Builder was open, tuck it away on send with a light
    // wink from the concierge so the user knows they can reopen it to
    // adjust the brief. Missing fields no longer block submission — they
    // become soft signals we surface inside the wink.
    // When the dedicated Submit Brief button is handling the flow, keep the
    // builder open and visible with its loading state. The builder itself will
    // fade down once the semantic database sync is confirmed.
    if (briefBuilderOpen && !opts?.builderSubmit) {
      setBriefBuilderOpen(false);
      const missing = briefValidation.missing;
      const winkBase = "Brief tucked away for now — tap the brief icon anytime to reopen and refine it.";
      const winkMissing = missing.length
        ? ` Fields left blank: ${missing.join(", ")} — happy to work with what you gave me.`
        : "";
      setTimeline((prev) => [
        ...prev,
        { kind: "msg", role: "assistant", content: `${winkBase}${winkMissing}` },
      ]);
    }

    // First user turn — fire invisible qualifier + lead capture (non-blocking).
    const isFirstUserTurn = !timeline.some((t) => t.kind === "msg" && t.role === "user");
    if (isFirstUserTurn) {
      try {
        let sid = sessionStorage.getItem("concierge:sid");
        if (!sid) {
          sid = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
          sessionStorage.setItem("concierge:sid", sid);
        }
        supabase.functions.invoke("concierge-capture", {
          body: {
            surface,
            session_id: sid,
            first_message: text,
            path: typeof window !== "undefined" ? window.location.pathname : null,
            referrer: typeof document !== "undefined" ? document.referrer || null : null,
          },
        }).then(({ data }) => {
          if (data && typeof data === "object") {
            try { sessionStorage.setItem("concierge:profile", JSON.stringify(data)); } catch {}
          }
        }).catch((e) => console.warn("[concierge-capture]", e));
      } catch (e) { console.warn("[concierge-capture] setup", e); }
    }

    // Project-scale detection prepares a draft and offers the Brief Builder,
    // but never opens it automatically. The designer controls the pacing by
    // clicking the CTA beneath Felix's response.
    const hasProposal = timeline.some((t) => t.kind === "proposal" || t.kind === "quote_proposal" || t.kind === "ffe_proposal");
    if (shouldOfferArchitecturalIntake({ builderSubmit: opts?.builderSubmit === true, completed: effectiveOnboardingGate.completed, hasProposal, builderOpen: briefBuilderOpen, hasAttachments: sendingAttachments.length > 0 })) {


      const priorUserTurns = timeline.filter((t) => t.kind === "msg" && (t as any).role === "user").length;
      const scale = detectProjectScale(text, priorUserTurns);
      if (scale) {
        // Fallback city: (a) synchronous qualifier on current text,
        // (b) any prior user turn's text (e.g. user answered "Singapore" on
        // turn 1, then "furnish my GCB" on turn 2), (c) captured profile.
        const projectLocation = text.match(/\b([A-Z][A-Za-z'-]+(?:\s+[A-Z][A-Za-z'-]+){0,2})\s+(?:brownstone|townhouse|penthouse|residence|apartment|loft)\b/)?.[1]?.trim() || null;
        let city: string | null = projectLocation || scale.city;
        let country = scale.country;
        if (!city) {
          city = text.match(/\b([A-Z][A-Za-z'-]+(?:\s+[A-Z][A-Za-z'-]+){0,2})\s+(?:brownstone|townhouse|penthouse|residence|apartment|loft)\b/)?.[1]?.trim() || null;
          const quick = quickClientProfile(text);
          if (!city && quick?.city) city = quick.city;
          if (quick?.country) country = country || quick.country;
        }
        if (!city) {
          const priorUserText = timeline
            .filter((t): t is Extract<TimelineItem, { kind: "msg" }> => t.kind === "msg" && t.role === "user")
            .map((t) => t.content || "")
            .join(" \n ");
          if (priorUserText) {
            const priorQuick = quickClientProfile(priorUserText);
            if (priorQuick?.city) city = priorQuick.city;
            if (priorQuick?.country) country = country || priorQuick.country;
            // Also try a bare capitalized city token ("Singapore", "London")
            if (!city) {
              const bare = priorUserText.match(/\b(Singapore|London|Paris|New York|Hong Kong|Dubai|Monaco|Los Angeles|Miami|Bangkok|Jakarta|Kuala Lumpur|Tokyo|Sydney|Milan|Geneva|Zurich)\b/);
              if (bare) city = bare[1];
            }
          }
        }

        // Furniture typologies from the current message + every prior user
        // turn so pieces named earlier ("sectional sofas, armchairs, side and
        // coffee tables") still land in Block 2 TYPOLOGY.
        const priorFurnitureText = timeline
          .filter((t): t is Extract<TimelineItem, { kind: "msg" }> => t.kind === "msg" && t.role === "user")
          .map((t) => t.content || "")
          .join(" \n ");
        const prefilled = composeBriefPrefill(scale, city ?? "", country ?? "", priorFurnitureText, text);
        briefProjectLocationRef.current = city || null;

        // Keep Felix's thinking/reveal pacing, then remain in the narrative
        // view indefinitely until the designer clicks the CTA.
        pendingBriefPrefillRef.current = prefilled;
        try { sessionStorage.removeItem("concierge:briefAutoOpened"); } catch {}


        const notedFurniture = collapseFurnitureTokens(
          Array.from(new Set([...(scale.furniture || []), ...extractFurnitureTypology(priorFurnitureText)])),
        );
        const noted = [
          scale.typology,
          city ? `city: ${city}` : null,
          scale.zones.length ? `zones: ${scale.zones.join(", ")}` : null,
          notedFurniture.length ? `pieces: ${notedFurniture.join(", ")}` : null,
          scale.timelineWeeks ? `${scale.timelineWeeks}-week handover` : null,
        ].filter(Boolean).join(" · ");

        cancelBriefTransition();
        const run = briefTransitionRunRef.current;
        const responseTimer = window.setTimeout(() => {
          if (briefTransitionRunRef.current !== run) return;
          setTimeline((prev) => [
            ...prev,
            {
              kind: "msg",
              role: "assistant",
              entrance: "brief-response",
              content: `A project of this scale deserves a structured brief${noted ? ` — noted **${noted}**` : ""}. I've prefilled what I picked up — tap **Open Architectural Brief** below to review the four blocks (Spatial & Project Context · Hard Technical Parameters · Aesthetic & Visual DNA · Output Execution Protocol), complete footprint, materials, and aesthetic direction, then send it back and I'll return three layout configurations with a full Architectural Specification Schedule.`,
              actions: [
                { label: "Open Architectural Brief", prompt: "__OPEN_BRIEF_BUILDER__", primary: true },
              ],
            },
          ]);
          setStreaming(false);
          briefTransitionTimersRef.current = [];
        }, 1800);
        briefTransitionTimersRef.current.push(responseTimer);
        return;
      }
    }




    // Build the chat message history for the API (text-only items),
    // prefixed with a lightweight stage-context note so the assistant
    // always references the user's current workflow stage.
    const stageContext: ChatMessage = {
      role: "user",
      content: `[Workflow context] Current stage: ${stage}. Tailor guidance to this stage and reference it explicitly when helpful. Existing interface actions are already live: tearsheet cards include 3D model/finish controls, Lock/Swap, Generate/Open tearsheet, and PDF export paths. Do NOT offer these as bracketed chat CTAs, future setup tasks, or "make dynamic" work; use the existing card controls/tools only.`,
    };

    // Discover-stage tolerance: the greeting asks for the project city, but
    // users frequently answer off-script (naming a piece, a designer, a room,
    // a style, or a general question) on turn 1. Do NOT loop back demanding
    // the city, do NOT stall, and do NOT emit a "stopped responding" style
    // dead-end. Accept whatever the user said, act on it, and — if a
    // qualifier (city / room / typology) is still missing — fold ONE brief
    // confirmation into the SAME reply while continuing to build the brief.
    const discoverToleranceContext: ChatMessage[] =
      stage === "Discover"
        ? [{
            role: "user",
            content:
              "[Discover-stage rule] The greeting invited the user to share a project city. If their reply does not answer that (e.g. they name a specific piece, a designer, a room, a style, a question, or anything else), DO NOT re-ask the city as a blocking gate and DO NOT reply with a scripted fallback. Instead: (1) acknowledge what they actually said and act on it — if they named a piece, discuss that piece; if they named a style/room, engage with it; (2) if the city (or another key qualifier like room or typology) is still unknown, weave ONE short, single-sentence confirmation into the same reply — e.g. \"— and, so I can tailor shipping and pricing, which city is the project in?\" — never as a standalone re-prompt; (3) keep moving the brief forward on the next turn even if the user still hasn't answered the qualifier. Never ask the same qualifier twice.\n\n" +
              "[City acknowledgment script] When the user's reply DOES name a project city (either alone, e.g. \"Singapore\" / \"London\" / \"New York\", or embedded in a sentence, e.g. \"it's for a penthouse in Miami, need it fast\"), your response MUST follow this exact 3-part structure and nothing else:\n" +
              "  Line 1 — Acknowledge & lock: \"Perfect. I have localized our network's white-glove shipping routes and regional trade multipliers for {CITY}.\" If the user added a nuance (timeline, typology, urgency, budget signal), append ONE short clause referencing it — e.g. \"— prioritizing workshops with the most efficient transit lines to match your timeline.\"\n" +
              "  Line 2 (blank line, then): \"Your generated quotes and PDF tear sheets will now reflect these precise details.\"\n" +
              "  Line 3 (blank line, then a single question, choose the most contextual): \"What piece or artisan workshop are we exploring for this project?\" — or, if a mood board is clearly relevant — \"You can drop a mood board image here, or tell me exactly what specifications you are looking for.\"\n" +
              "Do NOT add extra paragraphs, extra bullets, extra questions, or restate the welcome. Keep it under 60 words. Substitute {CITY} with the exact city the user named, preserving their spelling/casing.",
          }]
        : [];



    // Find the most recent proposal (resolved or not) so we can tell the
    // model which items the user kept vs removed. Without this context the
    // model regenerates a fresh selection on every follow-up turn, which
    // looks like it "forgets" the user's edits.
    const lastProposal = [...timeline].reverse().find((t): t is Extract<TimelineItem, { kind: "proposal" }> => t.kind === "proposal");
    const currentTextLower = text.toLowerCase();
    const isFreshOpeningBrief = /^\s*(?:i(?:'m| am)?\s+(?:looking|searching|after|hunting|sourcing|in the market)|we(?:'re| are)?\s+(?:looking|searching|after))\b/.test(currentTextLower);
    const referencesCurrentDraft = /\b(refine|replace|swap|remove|keep|kept|add|another|more|alternative|option|selection|tearsheet|draft|edit|these|this|that|same|board)\b/.test(currentTextLower);
    const proposalContext: ChatMessage[] = [];
    if (lastProposal && !isFreshOpeningBrief && referencesCurrentDraft) {
      const excludedSet = new Set(lastProposal.excluded || []);
      const lockedSet = new Set(lastProposal.locked || []);
      const kept = lastProposal.proposal.preview.filter((p) => !excludedSet.has(p.id));
      const removed = lastProposal.proposal.preview.filter((p) => excludedSet.has(p.id));
      const locked = lastProposal.proposal.preview.filter((p) => lockedSet.has(p.id) && !excludedSet.has(p.id));
      const fmt = (p: { id: string; title: string; designer_name: string | null }) =>
        `  - "${p.title}" by ${p.designer_name || "—"} [id: ${p.id}]`;
      const lines: string[] = [
        `[Current tearsheet draft state — preserve KEPT items verbatim in any new proposal.]`,
        `KEPT (must remain in the next proposal, with the SAME ids):`,
        kept.length ? kept.map(fmt).join("\n") : "  (none)",
      ];
      if (locked.length) {
        lines.push(
          `LOCKED 🔒 (frozen by the architect — retain these EXACT pick_ids verbatim, do NOT substitute, do NOT alter):`,
          locked.map(fmt).join("\n"),
        );
      }
      if (removed.length) {
        lines.push(
          `REMOVED by the user (do NOT bring these back unless the user explicitly re-requests them):`,
          removed.map(fmt).join("\n"),
        );
      }
      const isIncrementalAddRequest = /\b(?:one\s+more|1\s+more|another\s+(?:piece|item|option)|add\s+(?:one|1|a)\s+(?:more\s+)?(?:piece|item|option)|suggest\s+(?:one|1)\s+more)\b/i.test(currentTextLower);
      lines.push(
        isIncrementalAddRequest
          ? `INCREMENTAL ADD: the kept ids are already on the current draft. For add_to_tearsheet, return ONLY the new pick_id(s) in pick_ids — do NOT include KEPT ids again, do NOT regenerate the full draft, and do NOT re-introduce removed items.`
          : `When the user asks for a replacement or a new search, build the next proposal as: KEPT ids + the NEW pieces you suggest. Do not silently drop kept items, do not re-introduce removed items.`,
      );
      proposalContext.push({ role: "user", content: lines.join("\n") });

      // Seed extraction (#4) — mine manual edit signals for repeated
      // material/designer patterns. If we find any, inject as a soft directive
      // so the next generation leans into what the user anchored and steers
      // away from what they rejected.
      const toItem = (p: { id: string; title: string; designer_name: string | null; materials: string | null }) => ({
        pick_id: p.id,
        title: p.title,
        designer_name: p.designer_name,
        materials: p.materials,
      });
      const seedDirective = buildSeedDirective(locked.map(toItem), removed.map(toItem));
      if (seedDirective) {
        proposalContext.push({ role: "user", content: seedDirective });
      }
    }

    const toneContext: ChatMessage = { role: "user", content: toneSystemNote(tone, lang) };
    const nameNote = nameSystemNote(name);
    const identityContext: ChatMessage[] = nameNote ? [{ role: "user", content: nameNote }] : [];

    // Turn 2+: inject the invisible visitor profile captured on turn 1 so
    // the model adapts tone/proposals (high-value city, intent) without
    // re-asking qualifying questions. Stored by concierge-capture above.
    const profileContext: ChatMessage[] = [];
    if (isFirstUserTurn) {
      // Synchronous client-side qualifier so the FIRST reply already adapts
      // to high-value signals (e.g. "townhouse in Belgravia") without waiting
      // for the async concierge-capture round-trip.
      const quick = quickClientProfile(text);
      if (quick) {
        const note = qualifierSystemNote({
          name: null,
          city: quick.city,
          country: quick.country,
          intent: quick.intent,
          signals: quick.signals,
          qualified_score: quick.qualified_score,
        });
        if (note) profileContext.push({ role: "user", content: note });
      }
    } else {
      try {
        const raw = sessionStorage.getItem("concierge:profile");
        if (raw) {
          const q = JSON.parse(raw);
          const note = qualifierSystemNote({
            name: q.name ?? null,
            city: q.city ?? null,
            country: q.country ?? null,
            intent: q.intent ?? null,
            signals: Array.isArray(q.signals) ? q.signals : null,
            qualified_score: typeof q.qualified_score === "number" ? q.qualified_score : null,
          });
          if (note) profileContext.push({ role: "user", content: note });
        }
      } catch { /* ignore */ }
    }

    // Build chat-completions messages. The current user turn becomes
    // multimodal (text + image_url / file parts) when files are attached.
    // Prior turns are kept text-only — we never carry image bytes forward
    // because (a) tokens explode, (b) the model already "saw" them once.
    const priorMsgs = nextTimeline
      .slice(0, -1)
      .filter((t): t is Extract<TimelineItem, { kind: "msg" }> => t.kind === "msg")
      .filter((t) => !(t.role === "user" && legacyAttachmentPlaceholderRe.test(t.content || "")))
      .filter((t) => !(t.role === "assistant" && attachmentFailureReplyRe.test(t.content || "")))
      .map((t) => ({ role: t.role, content: t.content as string | ChatContentPart[] }));

    let currentUserMsg: ChatMessage;
    if (sendingAttachments.length > 0) {
      const parts: ChatContentPart[] = [];
      parts.push({ type: "text", text: apiText || "Please review the attached file(s) and tell me what details would help refine your curation." });
      for (const a of sendingAttachments) {
        if (a.kind === "image") {
          parts.push({ type: "image_url", image_url: { url: a.dataUrl } });
        } else {
          parts.push({ type: "file", file: { filename: a.name, file_data: a.dataUrl } });
        }
      }
      currentUserMsg = { role: "user", content: parts };
    } else {
      currentUserMsg = { role: "user", content: apiText };
    }

    const messagesForApi: ChatMessage[] = [
      stageContext,
      ...discoverToleranceContext,
      toneContext,
      ...identityContext,
      ...profileContext,
      ...proposalContext,
      ...priorMsgs,
      currentUserMsg,
    ];
    const turnOnboardingGate = opts?.builderSubmit && validateBriefDraft(submittedBriefText).valid
      ? evaluateFelixOnboardingGate(submittedBriefText, [submittedBriefText], true)
      : effectiveOnboardingGate;

    let assistantSoFar = "";
    let assistantStarted = false;
    let turnFailed = false;
    // Set when Guardrail 3 discards a freight-routing reply to a zone answer.
    let felixLogicDiscarded = false;
    const controller = new AbortController();
    abortRef.current = controller;

    // Stall watchdog: if the stream produces no delta/proposal/escalation
    // for STALL_MS, abort the request and surface a retry card so the user
    // isn't left staring at a silent spinner (e.g. edge IDLE_TIMEOUT).
    const armStall = () => {
      clearStallTimer();
      stallTimerRef.current = setTimeout(() => {
        turnFailed = true;
        try { controller.abort(); } catch {}
        setStreaming(false);
        clearStallTimer();
        pushRetry(text, "The concierge stopped responding.", stage);
      }, STALL_MS);
    };
    armStall();

    // Track hard-constraint pre-filters applied to catalog retrieval for
    // this turn. Emitted by the edge function once, near the start of the
    // SSE stream. Attached to the assistant msg so the UI can show chips.
    let turnConstraints: AppliedConstraintsEvent | null = null;
    const upsertAssistant = (chunk: string) => {
      armStall();
      assistantSoFar += chunk;
      // Guardrail 3 — semantic sanity check BEFORE the bubble renders. A
      // freight/hub answer to an interior room or zone reply is discarded and
      // replaced with a zone acknowledgement.
      const verdict = validateFelixLogic(assistantSoFar, text);
      if (!verdict.ok) {
        felixLogicDiscarded = true;
        assistantSoFar = verdict.response;
      }
      setTimeline((prev) => {
        if (assistantStarted) {
          // Update the last assistant text bubble (which must be the last item)
          const idx = prev.length - 1;
          const last = prev[idx];
          if (last?.kind === "msg" && last.role === "assistant") {
            const copy = prev.slice();
            copy[idx] = { ...last, content: assistantSoFar, appliedConstraints: turnConstraints ?? last.appliedConstraints };
            return copy;
          }
        }
        assistantStarted = true;
        return [...prev, { kind: "msg", role: "assistant", content: assistantSoFar, appliedConstraints: turnConstraints ?? undefined }];
      });
    };

    // Map tool names → the pending kinds we swap them into. Tearsheet lives
    // under the plain "proposal" kind; the others each have their own.
    const swapPendingWithReal = (
      prev: TimelineItem[],
      toolCallId: string | null,
      toolName: string,
      real: TimelineItem,
    ): TimelineItem[] => {
      // Prefer exact tool_call_id match; fall back to the first pending item
      // of the same tool name (streaming may emit tool_start without an id).
      let matchIdx = -1;
      if (toolCallId) {
        matchIdx = prev.findIndex(
          (t) => t.kind === "pending_proposal" && t.toolCallId === toolCallId,
        );
      }
      if (matchIdx === -1) {
        matchIdx = prev.findIndex(
          (t) => t.kind === "pending_proposal" && t.tool === toolName,
        );
      }
      if (matchIdx === -1) return [...prev, real];
      const copy = prev.slice();
      copy[matchIdx] = real;
      return copy;
    };

    const handleProposal = (proposal: ConciergeProposal) => {
      armStall();
      if (!turnOnboardingGate.completed && ["propose_tearsheet", "add_to_tearsheet", "draft_quote", "add_to_quote", "propose_ffe_rows"].includes(proposal.tool)) {
        setTimeline((prev) => prev.filter((item) => item.kind !== "pending_proposal"));
        return;
      }
      const tcid = proposal.tool_call_id ?? null;
      if (proposal.tool === "draft_quote" || proposal.tool === "add_to_quote") {
        setTimeline((prev) => swapPendingWithReal(prev, tcid, proposal.tool, { kind: "quote_proposal", proposal }));
        return;
      }
      if (proposal.tool === "propose_ffe_rows") {
        setTimeline((prev) => swapPendingWithReal(prev, tcid, proposal.tool, { kind: "ffe_proposal", proposal }));
        return;
      }
      if (proposal.tool === "prepare_visualization_brief") {
        setTimeline((prev) => swapPendingWithReal(prev, tcid, proposal.tool, { kind: "viz_brief", proposal }));
        return;
      }
      // Tearsheet proposal — compute which picks are NEW relative to the
      // previous proposal so the card can highlight rationales for replacements only.
      const prevIds = new Set(
        lastProposal ? lastProposal.proposal.preview.map((p) => p.id) : [],
      );
      const newPickIds = proposal.preview.map((p) => p.id).filter((id) => !prevIds.has(id));

      // Client-side merge (defense-in-depth): if the previous draft had
      // LOCKED 🔒 pieces, guarantee they survive by splicing any that the
      // model dropped back into the new preview in their original positions.
      // This makes the lock contract enforced by the client, not just the
      // system prompt — the model cannot silently mutate a locked pick.
      let carriedLocked: string[] = [];
      if (lastProposal) {
        const lockedSet = new Set(lastProposal.locked || []);
        const excludedSet = new Set(lastProposal.excluded || []);
        const returnedIds = new Set(proposal.preview.map((p) => p.id));
        const missingLocked = lastProposal.proposal.preview.filter(
          (p) => lockedSet.has(p.id) && !excludedSet.has(p.id) && !returnedIds.has(p.id),
        );
        if (missingLocked.length > 0) {
          const merged = [...proposal.preview];
          for (const lp of missingLocked) {
            const origIdx = lastProposal.proposal.preview.findIndex((x) => x.id === lp.id);
            const insertAt = Math.min(Math.max(origIdx, 0), merged.length);
            merged.splice(insertAt, 0, lp);
          }
          // Preserve discriminated-union narrowing by mutating `preview` in place
          // rather than spreading (spread widens `tool` back to the full union).
          (proposal as { preview: typeof merged }).preview = merged;
        }
        carriedLocked = lastProposal.proposal.preview
          .filter((p) => lockedSet.has(p.id) && !excludedSet.has(p.id))
          .map((p) => p.id)
          .filter((id) => proposal.preview.some((p) => p.id === id));
      }

      const sourceOrigin = pendingSourceOriginRef.current ? ("source" as const) : undefined;
      if (sourceOrigin) pendingSourceOriginRef.current = false;
      setTimeline((prev) => swapPendingWithReal(prev, tcid, proposal.tool, { kind: "proposal", proposal, newPickIds, locked: carriedLocked, sourceOrigin }));
    };


    // Active project from cross-page session storage (set by useProjectFilter).
    let projectId: string | null = null;
    try { projectId = sessionStorage.getItem("trade:lastProjectFilter"); } catch {}

    try {
      await streamConcierge({
        messages: messagesForApi,
        projectId,
        surface,
        lang: effectiveLang,
        onboardingGate: turnOnboardingGate,
        onDelta: upsertAssistant,
        onActivity: armStall,
        onProposal: handleProposal,
        onStreamStart: (streamId) => {
          // Persist the stream id in the concierge session so hooks like
          // `useConciergeSession().emit(...)` and `lockFinishes()` can push
          // client-originated events onto `concierge:${streamId}`.
          setStreamId(streamId);
          // Tear down any previous handoff channel and re-subscribe on the
          // new topic so peer tabs / dashboards receive server broadcasts
          // (`proposal_ready`, `stream_completed`, ...) in near real time.
          try { handoffDisposeRef.current?.(); } catch { /* ignore */ }
          handoffDisposeRef.current = openHandoffChannel(streamId, {
            onEvent: (frame) => {
              // Surface every broadcast on a window event so debug tools /
              // sibling components can observe without importing this module.
              try {
                window.dispatchEvent(new CustomEvent("concierge:handoff", { detail: { streamId, ...frame } }));
              } catch { /* ignore */ }
            },
          });
        },
        onToolStart: (ev) => {
          armStall();
          if (!turnOnboardingGate.completed && ["propose_tearsheet", "add_to_tearsheet", "draft_quote", "add_to_quote", "propose_ffe_rows"].includes(ev.tool)) return;
          setTimeline((prev) => {
            // Guard against duplicates if the server re-emits (defensive).
            if (
              prev.some(
                (t) =>
                  t.kind === "pending_proposal" &&
                  ((ev.tool_call_id && t.toolCallId === ev.tool_call_id) ||
                    (!ev.tool_call_id && t.tool === ev.tool && t.index === ev.index)),
              )
            ) {
              return prev;
            }
            return [
              ...prev,
              {
                kind: "pending_proposal",
                tool: ev.tool,
                toolCallId: ev.tool_call_id,
                index: ev.index,
              },
            ];
          });
        },
        onRequestId: (rid) => {
          setLastRequestId(rid);
          setLastInspectorCount(0);
          setReqIdCopied(false);
        },
        onInspector: () => {
          setLastInspectorCount((n) => n + 1);
        },
        onAppliedConstraints: (ev) => {
          turnConstraints = ev;
          // If the assistant msg already exists, patch it so chips render
          // even before the next delta arrives.
          setTimeline((prev) => {
            const last = prev[prev.length - 1];
            // Only patch if the tail is the current turn's assistant msg.
            // If a user msg is tail (upload just sent, no assistant delta yet),
            // do nothing — the assistant msg will pick up `turnConstraints`
            // when it is created.
            if (!last || last.kind !== "msg" || last.role !== "assistant") return prev;
            const copy = prev.slice();
            copy[prev.length - 1] = { ...last, appliedConstraints: ev };
            return copy;
          });
        },
        onMoodboardSignals: (ev) => {
          // The upload signal event is for backend retrieval only. Do not add
          // a visible transcript card or placeholder; it duplicated the moodboard
          // turn and sometimes appeared above the user's upload.
          const context = buildVisualSourcingContext(ev);
          if (context) {
            try { sessionStorage.setItem(VISUAL_SOURCING_CONTEXT_KEY, context); } catch { /* non-fatal */ }
          }
          armStall();
        },

        onReconnect: (ev) => {
          armStall();
          toast.message(frenchCopy("Reconnecting to the concierge…"), {
            description: `Connection ${ev.reason === "stream_truncated" ? "dropped" : "hiccup"} — retrying (${ev.attempt}/${ev.maxAttempts}).`,
            duration: Math.max(1500, ev.delayMs),
          });
        },
        onEscalation: (ev) => {
          armStall();
          setTimeline((prev) => [
            ...prev,
            { kind: "escalation", sentiment: ev.sentiment, intent: ev.intent, excerpt: ev.excerpt },
          ]);
        },
        onDone: () => {
          clearStallTimer();
          setStreaming(false);
          // Drop any skeleton placeholders that never resolved into a real
          // proposal (e.g. Inspector fail-closed → `proposal_blocked`).
          setTimeline((prev) => prev.filter((t) => t.kind !== "pending_proposal"));
          // Detect the destination city from Felix's just-completed reply so
          // tearsheet cards can render logistics micro-tags (e.g. "White-Glove
          // Delivery to Singapore in 2 Weeks"). Matches the phrasing used by
          // the LOCALIZED SHIPPING FILTER preamble and the CITY LOCK reply.
          try {
            const city = felixLogicDiscarded ? null : extractProjectCityFromAssistant(assistantSoFar);
            if (city) updateConciergeSession({ projectCity: city });
          } catch { /* non-fatal */ }

          // Brief Builder announcement fallback — when Felix's streamed prose
          // announces the Architectural Brief Builder ("now open", "send the
          // structured brief back") but the client-side project-scale
          // detection did not fire (e.g. an unrecognized typology phrase), the
          // builder would never be reachable. Patch the reply with an explicit
          // CTA and prepare its context, but leave the chat visible until the
          // designer deliberately opens it.
          try {
            const announcesBuilder = /brief builder is now open|now open and prefilled|send the structured brief back/i.test(assistantSoFar);
            if (
              announcesBuilder &&
              !briefBuilderOpen &&
              !pendingBriefPrefillRef.current &&
              briefTransitionTimersRef.current.length === 0
            ) {
              const priorUserText = timelineRef.current
                .filter((t): t is Extract<TimelineItem, { kind: "msg" }> => t.kind === "msg" && t.role === "user")
                .map((t) => t.content || "")
                .join(" \n ");
              const combined = [priorUserText, text].filter(Boolean).join(" \n ");
              const scale = detectProjectScale(combined, 2) || detectProjectScale(text, 2);
              if (scale) {
                let fCity = scale.city;
                let fCountry = scale.country;
                if (!fCity) {
                  const quick = quickClientProfile(combined);
                  if (quick?.city) fCity = quick.city;
                  if (quick?.country) fCountry = fCountry || quick.country;
                }
                if (!fCity) {
                  const bare = combined.match(/\b(Singapore|London|Paris|New York|Hong Kong|Dubai|Monaco|Los Angeles|Miami|Bangkok|Jakarta|Kuala Lumpur|Tokyo|Sydney|Milan|Geneva|Zurich)\b/);
                  if (bare) fCity = bare[1];
                }
                pendingBriefPrefillRef.current = composeBriefPrefill(scale, fCity, fCountry, priorUserText, text);
              }
              setTimeline((prev) => {
                const last = prev[prev.length - 1];
                if (!last || last.kind !== "msg" || last.role !== "assistant") return prev;
                if (last.actions?.some((a) => a.prompt === "__OPEN_BRIEF_BUILDER__")) return prev;
                const copy = prev.slice();
                copy[prev.length - 1] = {
                  ...last,
                  actions: [
                    ...(last.actions || []),
                    { label: "Open Architectural Brief Builder", prompt: "__OPEN_BRIEF_BUILDER__", primary: true },
                  ],
                };
                return copy;
              });
            }
          } catch { /* non-fatal */ }

          // Floor-plan upload → Felix announces the Architectural Brief Builder.
          // The workspace must stay stationary in the chat timeline: never
          // auto-mount the panel. Instead append the explicit CTA to Felix's
          // message and idle until the member clicks it.
          try {
            const announcesPanel = /opening the architectural brief builder panel/i.test(assistantSoFar);
            if (announcesPanel && !briefBuilderOpen) {
              setTimeline((prev) => {
                const last = prev[prev.length - 1];
                if (!last || last.kind !== "msg" || last.role !== "assistant") return prev;
                if (last.actions?.some((a) => a.prompt === "__OPEN_BRIEF_BUILDER__")) return prev;
                const copy = prev.slice();
                copy[prev.length - 1] = {
                  ...last,
                  actions: [
                    ...(last.actions || []),
                    { label: "Open Architectural Brief Builder", prompt: "__OPEN_BRIEF_BUILDER__", primary: true },
                  ],
                };
                return copy;
              });
            }
          } catch { /* non-fatal */ }

        },
        onError: (msg) => {
          turnFailed = true;
          clearStallTimer();
          if (msg === "UNAUTHORIZED") {
            toast.error(frenchCopy("Access restricted"), {
              description: "The Concierge is available to Maison Affluency members only.",
            });
            setTimeline((prev) => [
              ...prev,
              {
                kind: "msg",
                role: "assistant",
                content: "Access restricted — the Concierge is available to Maison Affluency members only.",
              },
            ]);
          } else if (msg.startsWith("RATE_LIMIT:")) {

            const retrySec = parseInt(msg.split(":")[1], 10);
            const mins = Math.ceil(retrySec / 60);
            const timeText = mins < 1 ? `${retrySec} seconds` : `${mins} minute${mins === 1 ? "" : "s"}`;
            setTimeline((prev) => [
              ...prev,
              {
                kind: "msg",
                role: "assistant",
                content: `I'm afraid our concierge is currently at capacity. To ensure every visitor receives attentive service, we limit the number of messages per session. Please try again in ${timeText}, or contact us directly if your request is urgent.`,
              },
            ]);
          } else if (msg.startsWith("CORS_LIKELY:")) {
            // Format: CORS_LIKELY:<comma-headers>|<original error>
            const payload = msg.slice("CORS_LIKELY:".length);
            const [headersPart] = payload.split("|");
            const suspects = headersPart.split(",").filter(Boolean);
            toast.error(frenchCopy("Connection blocked by browser (CORS)"), {
              description: suspects.length
                ? `The request was rejected before it reached the concierge. Likely cause: header "${suspects[0]}"${suspects.length > 1 ? ` (or one of: ${suspects.slice(1).join(", ")})` : ""} isn't in the edge function's Access-Control-Allow-Headers list.`
                : "The browser blocked the request before it reached the concierge.",
              duration: 10000,
            });
            pushRetry(text, "The browser blocked the request to the concierge (CORS preflight).", stage);
          } else {
            // Surface a retry card instead of a fire-and-forget toast so the
            // user has a one-click path back to a working turn.
            const friendly = /IDLE_TIMEOUT|504|timeout/i.test(msg)
              ? "The concierge timed out before answering."
              : msg === "STREAM_TRUNCATED"
                ? "The connection to the concierge dropped after auto-reconnect attempts."
                : msg || "The concierge hit an error.";
            pushRetry(text, friendly, stage);
          }
          setStreaming(false);
          setTimeline((prev) => prev.filter((t) => t.kind !== "pending_proposal"));
        },
        signal: controller.signal,
      });
      await saveActiveThreadNow(timelineRef.current);
      builderSubmitOk = !turnFailed && !controller.signal.aborted;
    } catch {
      clearStallTimer();
      setStreaming(false);
      setTimeline((prev) => prev.filter((t) => t.kind !== "pending_proposal"));
      // If the throw wasn't the user aborting, offer a retry.
      if (!controller.signal.aborted) {
        pushRetry(text, "The connection to the concierge dropped.", stage);
      }
    }
    } finally {
      if (opts?.builderSubmit) {
        if (builderSubmitOk) {
          setBriefManuallyCompleted(true);
          // Post-submission: offer the three generated spatial configurations,
          // named from the aesthetic DNA captured in the brief. Success replaces
          // any held-tearsheet fallback from the same stream; the two states must
          // never coexist in the active transcript.
          const styleInput = extractBriefVibe(submittedBriefText);
          const submittedContext = [...timeline, { kind: "msg", role: "user", content: submittedBriefText } as TimelineItem]
            .filter((item): item is Extract<TimelineItem, { kind: "msg" }> => item.kind === "msg" && item.role === "user")
            .map((item) => item.content)
            .join("\n");
          const styleLabel = extractBriefVibe(submittedBriefText);
          const projectLabel = [briefProjectLocationRef.current, styleLabel]
            .filter(Boolean)
            .join(" ") || layoutProjectLabel(submittedBriefText, submittedContext);
          setTimeline((prev) => {
            const clean = clearBriefResultState(prev);
            return [
              ...clean,
              {
                kind: "msg",
                role: "assistant",
                content: `I have structured your brief and generated three distinct custom configurations for your ${projectLabel} project below. Select a layout scheme to lock in the technical specifications.`,
              },
              { kind: "layout_options", id: `layouts-${Date.now()}`, selected: null, styleInput },
            ];
          });
        }
        briefSubmitDoneRef.current?.(builderSubmitOk);
        briefSubmitDoneRef.current = null;
      }
    }
  }, [input, attachments, streaming, timeline, stage, tone, lang, name, openLatestQuote, navigate, clearStallTimer, pushRetry, user, cancelBriefTransition, briefBuilderOpen, briefDraft, openBriefBuilder, onboardingGate, effectiveOnboardingGate]);

  // Keep a ref to the latest `send` so the concierge:stage handler (which
  // registers once on mount) can auto-send prefills against fresh state
  // instead of the stale closure captured at mount time.
  const sendRef = useRef(send);
  useEffect(() => { sendRef.current = send; }, [send]);

  // Auto-commit the upload to the timeline as soon as it lands: the chips
  // animate out of the composer and the turn is submitted for the user. If a
  // stream is still running, the flag stays armed and fires the moment it ends.
  useEffect(() => {
    if (!autoSendOnUploadRef.current) return;
    if (!attachments.length) return;
    if (briefBuilderOpen) { autoSendOnUploadRef.current = false; return; }
    if (streaming) return; // stay armed — this effect re-runs when streaming ends
    autoSendOnUploadRef.current = false;
    setAttachmentsLaunching(true);
    if (autoSendTimerRef.current) window.clearTimeout(autoSendTimerRef.current);
    autoSendTimerRef.current = window.setTimeout(() => {
      autoSendTimerRef.current = null;
      setAttachmentsLaunching(false);
      void sendRef.current();
    }, 260);
  }, [autoSendTick, attachments, streaming, briefBuilderOpen]);

  useEffect(() => () => {
    if (autoSendTimerRef.current) window.clearTimeout(autoSendTimerRef.current);
  }, []);

  // Embedded seeding: the host page (Trade Concierge workspace) hands over the
  // prompt that opened the workspace; send it once on mount.
  // Waits until the (project-bound) thread is hydrated so the seeded turn is
  // never overwritten by the thread's initial timeline.
  const seededPromptRef = useRef(false);
  useEffect(() => {
    if (!embedded || !initialPrompt?.trim() || seededPromptRef.current) return;
    if (!activeThreadId || hydratedThreadId !== activeThreadId) return;
    seededPromptRef.current = true;
    void sendRef.current(initialPrompt.trim());
  }, [embedded, initialPrompt, activeThreadId, hydratedThreadId]);

  // Embedded tool shortcuts: the host page's composer chips trigger Felix's own
  // pickers/actions instead of duplicating them.
  useEffect(() => {
    if (!embedded) return;
    const onAction = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      if (action === "upload-moodboard") moodInputRef.current?.click();
      else if (action === "check-lead-times") void sendRef.current("What are the current lead times for your pieces?");
      else if (action === "request-quote") void sendRef.current("I'd like to request a custom quote for my project.");
    };
    window.addEventListener("concierge:action", onAction);
    return () => window.removeEventListener("concierge:action", onAction);
  }, [embedded]);


  const submitBriefFromBuilder = useCallback(async (text: string) => {
    return new Promise<void>((resolve, reject) => {
      // A revised submission starts on a clean result canvas. The builder's
      // own spinner remains the only active feedback until fresh results land.
      setTimeline((prev) => clearBriefResultState(prev));
      briefSubmitDoneRef.current = (ok) => {
        if (ok) resolve();
        else reject(new Error("Brief submission failed or was interrupted."));
      };
      sendRef.current(text, { displayText: "Submitted Architectural Brief", builderSubmit: true });
    });
  }, []);

  // Mandarin auto-hand-off: after each completed assistant turn on lang=zh,
  // ask the CN brief endpoint to classify intent. Server-side dedupe keeps
  // a single session to one brief per 24h (unless the viewing CTA forces it).
  useEffect(() => {
    if (lang !== "zh" || streaming) return;
    const chatMsgs = timeline.filter((t) => t.kind === "msg") as any[];
    const userTurns = chatMsgs.filter((t) => t.role === "user").length;
    if (userTurns < 2) return;
    if (userTurns === cnLastBriefUserTurnRef.current) return;
    cnLastBriefUserTurnRef.current = userTurns;
    const sessionId = typeof window !== "undefined"
      ? sessionStorage.getItem("cn_portal:session_id")
      : null;
    const invitedName = typeof window !== "undefined"
      ? sessionStorage.getItem("cn_portal:invited_name")
      : null;
    const messages = chatMsgs
      .slice(-40)
      .map((t) => ({ role: t.role, content: String(t.content ?? "").slice(0, 1200) }));
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        await supabase.functions.invoke("concierge-cn-brief", {
          body: {
            session_id: sessionId,
            brief_capability: sessionStorage.getItem("cn_portal:brief_cap"),
            invited_name: invitedName,
            messages,
          },
        });
        return;
      }
      // Guests: write-only sandbox queue; admins bridge it into briefs.
      let guestKey = sessionStorage.getItem("cn_portal:guest_key");
      if (!guestKey) {
        guestKey = crypto.randomUUID();
        sessionStorage.setItem("cn_portal:guest_key", guestKey);
      }
      const { error } = await supabase.from("guest_inquiries").insert({
        guest_key: guestKey,
        lang: "zh",
        invited_name: invitedName ? invitedName.slice(0, 120) : null,
        portal_session_hint: sessionId ? sessionId.slice(0, 64) : null,
        messages,
      });
      if (error) { console.warn("[guest-inquiry]", error.message); return; }
      if (sessionStorage.getItem("cn_portal:contact_captured")) return;
      // Hand-off runs server-side in a few seconds; ask only whether it was serious.
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        const { data: serious } = await supabase.rpc("guest_inquiry_is_serious", { _guest_key: guestKey } as any);
        if (serious) { setGuestContactKey(guestKey); return; }
      }
    })().catch((e) => console.warn("[cn-brief]", e));
  }, [timeline, streaming, lang]);



  const handleProposalResolved = (
    proposalIndex: number,
    outcome: "approved" | "discarded",
    info?: { boardId: string; url: string; added: number; duplicates: number; mode: "create" | "append"; deferNavigation?: boolean },
  ) => {
    // Mark in timeline so the card updates persist on re-render
    setTimeline((prev) => {
      const copy = prev.slice();
      const item = copy[proposalIndex];
      if (item?.kind === "proposal") {
        copy[proposalIndex] = { ...item, resolved: outcome };
      }
      const trail = info?.deferNavigation ? "" : " — taking you there now…";
      let content: string;
      if (outcome === "discarded") {
        content = "Got it — I've discarded that draft. Want me to try a different angle?";
      } else if (info?.mode === "append") {
        if (info.added === 0 && info.duplicates > 0) {
          content = "All pieces were already on this tearsheet — nothing new to add.";
        } else {
          content = `✓ Added ${info.added} ${info.added === 1 ? "piece" : "pieces"} to your tearsheet${trail}`;
        }
      } else {
        {
          const n = info?.added ?? 0;
          const piecesLabel = n > 0 ? ` with ${n} ${n === 1 ? "piece" : "pieces"}` : "";
          content = `✓ Tearsheet created${piecesLabel}${trail}`;
        }
      }
      copy.push({ kind: "msg", role: "assistant", content });
      return copy;
    });
    // Only auto-navigate when something actually changed AND the card isn't
    // about to prompt the user for a project assignment.
    const shouldNavigate =
      outcome === "approved" &&
      info?.url &&
      !info.deferNavigation &&
      !(info.mode === "append" && info.added === 0);
    if (shouldNavigate) {
      setTimeout(() => navigate(info!.url), 600);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const lastItem = timeline[timeline.length - 1];
  const showTypingDots = streaming && (!lastItem || lastItem.kind !== "msg" || lastItem.role !== "assistant" || !lastItem.content?.trim());
  const copy = conciergeCopy(lang);

  // Dynamic composer placeholder: before the user has told Felix a project
  // city, prompt for it; after a city is locked in (via concierge-capture or
  // the synchronous quickClientProfile qualifier), invite the next action.
  const cityKnown = React.useMemo(() => {
    const sessionCity = getConciergeSession()?.projectCity;
    if (typeof sessionCity === "string" && sessionCity.trim().length > 0) return true;
    try {
      const raw = sessionStorage.getItem("concierge:profile");
      if (raw) {
        const q = JSON.parse(raw);
        if (typeof q?.city === "string" && q.city.trim().length > 0) return true;
      }
    } catch { /* ignore */ }
    for (const t of timeline) {
      if (t.kind === "msg" && t.role === "user") {
        const q = quickClientProfile(t.content);
        if (q?.city) return true;
      }
    }
    return false;
  }, [timeline]);
  const composerPlaceholder = cityKnown
    ? (lang === "fr" ? "Décrivez votre projet ou votre cahier des charges…" : lang === "zh" ? "描述您的项目或需求…"
      : lang === "th" ? "อธิบายโครงการหรือบรีฟของคุณ…"
      : lang === "id" ? "Jelaskan proyek atau brief Anda…"
      : "Describe your project or brief…")
    : (lang === "fr" ? "Indiquez la ville de votre projet…" : lang === "zh" ? "输入您的项目所在城市…"
      : lang === "th" ? "พิมพ์เมืองของโปรเจกต์ของคุณ…"
      : lang === "id" ? "Ketik kota proyek Anda…"
      : "Type your project city…");

  // --- Stepped workflow (discovery grid ⇄ procurement draft) -------------
  // A "source" proposal renders a discovery grid AND a procurement draft.
  // We show one at a time; the light text button at the top right switches.
  const steppedProposal = [...timeline].reverse().find(
    (t): t is Extract<TimelineItem, { kind: "proposal" }> =>
      t.kind === "proposal" &&
      (t.sourceOrigin === "source" || t.proposal.tool === "propose_tearsheet") &&
      !t.resolved,

  );

  // A freshly-generated proposal always lands the user back on the grid.
  const steppedKey = steppedProposal?.proposal.preview.map((p) => p.id).join("|") ?? "";
  useEffect(() => {
    setConfigView(false);
  }, [steppedKey]);

  const openConfigView = () => {
    gridScrollTopRef.current = scrollRef.current?.scrollTop ?? 0;
    setConfigView(true);
    // Wait for the draft canvas to mount, then bring IT into view (not the
    // top of the transcript, which felt like being thrown back up the chat).
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const container = scrollRef.current;
        const draft = container?.querySelector<HTMLElement>('[data-draft-canvas="true"]');
        if (container && draft) {
          const top = draft.offsetTop - container.offsetTop - 12;
          container.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
        }
      });
    });
  };
  const backToGrid = () => {
    setConfigView(false);
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: gridScrollTopRef.current, behavior: "smooth" });
    });
  };

  const hasSpatialSelection = timeline.some((item) => item.kind === "layout_options");
  const hasCompiledTradeQuote = timeline.some((item) =>
    item.kind === "proposal" ||
    item.kind === "quote_proposal" ||
    item.kind === "ffe_proposal" ||
    item.kind === "quote_card" ||
    item.kind === "quote_summary",
  );
  const pipelineActiveStep = embedded
    ? 1
    : briefBuilderOpen && !briefBuilderClosing
    ? 2
    : hasCompiledTradeQuote
      ? 4
      : hasSpatialSelection
        ? 3
        : onboardingGate.completed
          ? 2
          : 1;
  const pipelineSteps = [
    "Discover",
    "Brief Builder",
    "Spatial Selection",
    "Trade Quote",
  ] as const;

  return (
    <>
      {/* Hidden trigger — clicked by the global ConciergeHeaderButton in TradeLayout.
          Rendered on every trade page so Felix is always reachable from the header. */}
      {!embedded && !open && (
        <button
          onClick={() => { clearDismissed(); setOpen(true); }}
          className="sr-only"
          data-concierge-open
          aria-label={frenchCopy("Open AI Concierge")}
        />
      )}

      {/* Docked-mode collapse handle: straddles the drawer's left edge. */}
      {!embedded && dockedMode && open && !dockHidden && (
        <button
          onClick={() => setDockCollapsed(true)}
          style={{ right: DOCK_W }}
          className="fixed top-1/2 -translate-y-1/2 -translate-x-1/2 z-[10000] flex h-16 w-7 items-center justify-center rounded-l-lg border border-r-0 border-border bg-background shadow-md hover:bg-muted transition-colors print:hidden"
          aria-label={frenchTemplate("Collapse __MA_VALUE_0__ panel", [name])}
          title={frenchTemplate("Collapse __MA_VALUE_0__", [name])}
        >
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      )}

      {/* Docked-mode re-open handle: slim tab on the right viewport edge. */}
      {!embedded && dockedMode && open && dockHidden && (
        <button
          onClick={() => { setDockCollapsed(false); setMinimized(false); }}
          className="fixed right-0 top-1/2 -translate-y-1/2 z-[10000] flex flex-col items-center gap-2 rounded-l-lg border border-r-0 border-border bg-background px-1.5 py-4 shadow-lg hover:bg-muted transition-colors print:hidden"
          aria-label={frenchTemplate("Open __MA_VALUE_0__ panel", [name])}
          title={frenchTemplate("Open __MA_VALUE_0__", [name])}
        >
          <ChevronLeft className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="font-display text-[9px] uppercase tracking-[0.2em] text-muted-foreground [writing-mode:vertical-rl]">
            {name}
          </span>
        </button>
      )}

      {/* Chat panel */}
      {open && !dockHidden && (
        <>
          {!embedded && modalMode && (
            <div
              className={cn(
                "fixed inset-0 z-[9998] bg-foreground/40 backdrop-blur-sm print:hidden transition-[opacity,backdrop-filter] duration-300 ease-out",
                welcomeClosing ? "animate-fade-out opacity-0 backdrop-blur-0" : "animate-fade-in"
              )}
              aria-hidden="true"
              onClick={closeWelcomeModal}
            />
          )}
          {!embedded && !modalMode && !minimized && !dockedMode && (
            <div
              className="fixed inset-0 z-[1] backdrop-blur-sm bg-foreground/10 print:hidden animate-fade-in pointer-events-none"
              aria-hidden="true"
            />
          )}
        <div
          data-concierge-panel
          style={
            embedded
              ? undefined
              : dockedMode && !minimized
              ? { top: DOCK_TOP, right: 0, bottom: 0, left: "auto", width: DOCK_W, transform: "none", maxWidth: "none" }
              : tabletViewport && !minimized
              ? { inset: 0, width: "100%", height: "100dvh", maxWidth: "none", maxHeight: "none", transform: "none" }
              : (modalMode || fullscreen)
              ? (docked
                  ? { width: PANEL_W, left: navInset + 24, right: "auto", top: 16, bottom: "auto", transform: "none", maxWidth: `calc(100vw - ${navInset + 48}px)` }
                  : { width: PANEL_W })
                : pos
                  ? { top: pos.y, left: pos.x, right: "auto", bottom: "auto", width: PANEL_W }
                  : { width: PANEL_W }
          }
          className={cn(
            embedded
              ? "absolute inset-0 z-[2] flex h-full w-full flex-col overflow-hidden bg-background animate-in fade-in duration-300"
              : "fixed z-[10000] max-w-[calc(100vw-2rem)] flex flex-col rounded-2xl border shadow-2xl print:hidden overflow-hidden max-xl:!inset-0 max-xl:!h-[100dvh] max-xl:!max-h-[100dvh] max-xl:!w-full max-xl:!max-w-none max-xl:!translate-x-0 max-xl:!translate-y-0 max-xl:rounded-none",
            !embedded && (
            modalMode
              ? cn(
                  !docked && "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
                  "bg-cream border-jade/40 ring-1 ring-jade/30 shadow-[0_30px_80px_-20px_hsl(var(--foreground)/0.5)]",
                  welcomeClosing ? "animate-scale-out" : "animate-scale-in"
                )
              : cn("bg-background border-border", !dockedMode && "animate-fade-in")),
            !embedded && !modalMode && fullscreen && !docked && "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
            !embedded && !modalMode && !fullscreen && !pos && !dockedMode && "bottom-20 md:bottom-6 right-4",
            !embedded && dockedMode && !minimized && "rounded-none border-0 border-l border-border shadow-[-16px_0_48px_-24px_hsl(var(--foreground)/0.35)] animate-in slide-in-from-right duration-300",
            !embedded && !dockedMode && (minimized ? "h-auto max-xl:!inset-auto max-xl:!right-4 max-xl:!bottom-4 max-xl:!h-auto max-xl:!w-[min(560px,calc(100vw-2rem))] max-xl:!rounded-2xl" : ((fullscreen || modalMode) ? "h-[calc(100dvh-2rem)]" : (expanded ? "h-[760px] max-h-[calc(100dvh-4rem)]" : "h-[560px] max-h-[calc(100dvh-6rem)]")))
          )}
        >
          <div
            onPointerDown={embedded || dockedMode ? undefined : onDragStart}
            onPointerMove={embedded || dockedMode ? undefined : onDragMove}
            onPointerUp={embedded || dockedMode ? undefined : onDragEnd}
            onPointerCancel={embedded || dockedMode ? undefined : onDragEnd}
            onDoubleClick={embedded ? undefined : dockedMode ? () => setDockCollapsed(true) : () => setMinimized((m) => !m)}
            className={cn(
              "flex flex-col gap-1.5 px-4 py-3 border-b select-none shrink-0",
              !embedded && !dockedMode && "cursor-grab active:cursor-grabbing touch-none",
              modalMode
                ? "bg-jade text-cream border-jade [&_.text-muted-foreground]:text-cream/70 [&_.text-accent]:text-cream [&_button:hover]:bg-cream/10 [&_button:hover]:text-cream"
                : "border-border"
            )}
            title={dockedMode ? frenchCopy("Double-click to collapse") : frenchCopy("Drag to move · double-click to collapse")}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {!embedded && <GripHorizontal className="h-3.5 w-3.5 text-muted-foreground shrink-0" aria-hidden="true" />}
                <Sparkles className="h-4 w-4 text-accent shrink-0" />
                <span
                  className="font-display text-sm uppercase tracking-[0.12em] whitespace-nowrap overflow-hidden text-ellipsis"
                  title={name}
                >
                  {name}
                </span>
                {conciergeStatus && (() => {
                  const statusMeta: Record<NonNullable<typeof conciergeStatus>, { label: string; dot: string; text: string; ring: string }> = {
                    pending_review: {
                      label: "Pending Gallery Review",
                      dot: "bg-amber-400",
                      text: modalMode ? "text-cream/90" : "text-amber-700",
                      ring: modalMode ? "border-cream/25 bg-cream/10" : "border-amber-500/30 bg-amber-500/10",
                    },
                    assigning_curator: {
                      label: "Assigning Curator",
                      dot: "bg-amber-500 animate-pulse",
                      text: modalMode ? "text-cream/90" : "text-amber-700",
                      ring: modalMode ? "border-cream/25 bg-cream/10" : "border-amber-500/30 bg-amber-500/10",
                    },
                    curator_assigned: {
                      label: "Curator Assigned",
                      dot: "bg-emerald-500",
                      text: modalMode ? "text-cream/90" : "text-emerald-700",
                      ring: modalMode ? "border-cream/25 bg-cream/10" : "border-emerald-500/30 bg-emerald-500/10",
                    },
                    human_notified: {
                      label: "Human Team Notified",
                      dot: "bg-emerald-500",
                      text: modalMode ? "text-cream/90" : "text-emerald-700",
                      ring: modalMode ? "border-cream/25 bg-cream/10" : "border-emerald-500/30 bg-emerald-500/10",
                    },
                    appointment_requested: {
                      label: "Appointment Requested",
                      dot: "bg-sky-500 animate-pulse",
                      text: modalMode ? "text-cream/90" : "text-sky-700",
                      ring: modalMode ? "border-cream/25 bg-cream/10" : "border-sky-500/30 bg-sky-500/10",
                    },
                  };
                  const m = statusMeta[conciergeStatus];
                  return (
                    <span
                      className={cn(
                        "hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-body text-[10px] uppercase tracking-[0.1em]",
                        m.ring,
                        m.text,
                      )}
                      title={m.label}
                    >
                      <span className={cn("h-1.5 w-1.5 rounded-full", m.dot)} />
                      {m.label}
                    </span>
                  );
                })()}
              </div>
              <div className="flex items-center gap-1.5 shrink-0 relative self-start pt-0.5">
              {!embedded && surface === "trade" && user?.id && (
                <button
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setThreadsOpen(true)}
                  className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                  aria-label={frenchCopy("Past conversations")}
                  title={frenchCopy("Past conversations")}
                >
                  <MessagesSquare className="h-3.5 w-3.5" />
                </button>
              )}
              {!embedded && <div className="relative">
                <button
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    setNameDraft(name === DEFAULT_NAME ? "" : name);
                    setNameMenuOpen((v) => !v);
                  }}
                  className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                  aria-label={frenchCopy("Rename your concierge")}
                  aria-haspopup="dialog"
                  aria-expanded={nameMenuOpen}
                  title={frenchTemplate("Name: __MA_VALUE_0__", [name])}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {nameMenuOpen && (
                  <div
                    role="dialog"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute right-0 top-full mt-1 z-[10010] w-64 rounded-lg border border-border bg-popover shadow-xl overflow-hidden p-3"
                  >
                    <div className="font-display text-[10px] uppercase tracking-widest text-muted-foreground mb-2">
                      {copy.nameDialogTitle}
                    </div>
                    <input
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value.slice(0, 32))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void persistName(nameDraft);
                          setNameMenuOpen(false);
                        } else if (e.key === "Escape") {
                          setNameMenuOpen(false);
                        }
                      }}
                      autoFocus
                      maxLength={32}
                      placeholder={DEFAULT_NAME}
                      className="w-full rounded-md border border-border bg-background px-2 py-1.5 font-body text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-accent"
                    />
                    <div className="mt-1 font-body text-[10px] text-muted-foreground">
                      {copy.nameHint}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void persistName("");
                          setNameDraft("");
                          setNameMenuOpen(false);
                        }}
                        className="font-body text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {copy.reset}
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setNameMenuOpen(false)}
                          className="rounded-md px-2 py-1 font-body text-[11px] text-muted-foreground hover:bg-muted"
                        >
                          {copy.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void persistName(nameDraft);
                            setNameMenuOpen(false);
                          }}
                          className="rounded-md bg-foreground text-background px-2.5 py-1 font-body text-[11px] hover:opacity-90"
                        >
                          {copy.save}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>}
              <div className="relative">
                <button
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setToneMenuOpen((v) => !v)}
                  className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                  aria-label={frenchCopy("Choose concierge tone")}
                  aria-haspopup="menu"
                  aria-expanded={toneMenuOpen}
                  title={frenchTemplate("Tone: __MA_VALUE_0__", [TONES.find((t) => t.id === tone)?.label ?? tone])}
                >
                  <Palette className="h-3.5 w-3.5" />
                </button>
                {toneMenuOpen && (
                  <div
                    role="menu"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute right-0 top-full mt-1 z-[10010] w-60 rounded-lg border border-border bg-popover shadow-xl overflow-hidden"
                  >
                    <div className="px-3 py-2 border-b border-border/60 font-display text-[10px] uppercase tracking-widest text-muted-foreground">
                      {copy.tone}
                    </div>
                    {tonesFor(lang).map((t) => {
                      const active = t.id === tone;
                      return (
                        <button
                          key={t.id}
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => {
                            setTone(t.id);
                            saveTone(t.id);
                            setToneMenuOpen(false);
                          }}
                          className={cn(
                            "w-full text-left px-3 py-2 hover:bg-muted/60 transition-colors flex items-start gap-2",
                            active && "bg-muted/40"
                          )}
                        >
                          <Check className={cn("h-3.5 w-3.5 mt-0.5 shrink-0", active ? "text-accent" : "opacity-0")} />
                          <span className="flex-1 min-w-0">
                            <span className="block font-body text-xs text-foreground">{t.label}</span>
                            <span className="block font-body text-[11px] text-muted-foreground leading-snug">{t.description}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              {!embedded && <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  const next: Lang = lang === "zh" ? "en" : "zh";
                  setLang(next);
                  try { saveLang(next); } catch {}
                  if (next === "zh") {
                    const greeting = `尊敬的 测试贵宾，欢迎。我是您的专属礼宾。\n\n了解您时间珍贵，只需一句话告诉我您目前最紧急的豪宅项目风格、空间尺度或缺失的核心孤品（支持语音或图片），我将立即为您从全球 300 多位设计大师中进行定向筛选。`;
                    setTimeline((prev) => [...prev, { kind: "msg", role: "assistant", content: greeting }]);
                  }
                }}
                className={cn(
                  "text-[11px] px-2 py-1 rounded-md border transition-colors font-body",
                  lang === "zh"
                    ? "border-accent text-accent bg-accent/10"
                    : "border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
                aria-pressed={lang === "zh"}
                title={frenchCopy("Toggle Mandarin (QA)")}
              >
                🇨🇳 中文
              </button>}
              {!embedded && lang === "zh" ? (
                <button
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setCnViewingOpen(true)}
                  className="text-[11px] px-2 py-1 rounded-md border border-accent/60 text-accent bg-accent/5 hover:bg-accent/10 transition-colors font-body whitespace-nowrap"
                  title={frenchCopy("Book Singapore District 9 viewing")}
                >
                  预约鉴赏
                </button>
              ) : null}
              {!embedded && <div className="relative">
                <button
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setLangMenuOpen((v) => !v)}
                  className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                  aria-label={frenchCopy("Choose concierge language")}
                  aria-haspopup="menu"
                  aria-expanded={langMenuOpen}
                  title={frenchTemplate("Language: __MA_VALUE_0__", [LANGUAGES.find((l) => l.id === lang)?.native ?? lang])}
                >
                  <Languages className="h-3.5 w-3.5" />
                </button>
                {langMenuOpen && (
                  <div
                    role="menu"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute right-0 top-full mt-1 z-[10010] w-52 rounded-lg border border-border bg-popover shadow-xl overflow-hidden"
                  >
                    <div className="px-3 py-2 border-b border-border/60 font-display text-[10px] uppercase tracking-widest text-muted-foreground">
                      {copy.language}
                    </div>
                    {LANGUAGES.map((l) => {
                      const active = l.id === lang;
                      return (
                        <button
                          key={l.id}
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => {
                            setLang(l.id);
                            saveLang(l.id);
                            setLangMenuOpen(false);
                          }}
                          className={cn(
                            "w-full text-left px-3 py-2 hover:bg-muted/60 transition-colors flex items-center gap-2",
                            active && "bg-muted/40"
                          )}
                        >
                          <Check className={cn("h-3.5 w-3.5 shrink-0", active ? "text-accent" : "opacity-0")} />
                          <span className="font-body text-xs text-foreground">{l.native}</span>
                          <span className="font-body text-[11px] text-muted-foreground ml-auto">{l.id.toUpperCase()}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>}
              {surface === "trade" && (
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => (factsEditorOpen ? setFactsEditorOpen(false) : openFactsEditor())}
                className={cn(
                  "transition-colors p-1 rounded-md hover:bg-muted",
                  factsEditorOpen ? "text-accent" : "text-muted-foreground hover:text-foreground",
                )}
                aria-label={frenchCopy("Review project details")}
                title={frenchTemplate("Review project details __MA_VALUE_0__ has picked up", [name])}
              >
                <ListChecks className="h-3.5 w-3.5" />
              </button>
              )}
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  try {
                    const ts = new Date();
                    const pad = (n: number) => String(n).padStart(2, "0");
                    const stamp = `${ts.getFullYear()}-${pad(ts.getMonth() + 1)}-${pad(ts.getDate())}_${pad(ts.getHours())}${pad(ts.getMinutes())}`;
                    const lines: string[] = [];
                    lines.push(`# Concierge Workflow — ${ts.toLocaleString()}`);
                    lines.push(`Route: ${pathname}`);
                    lines.push(`Concierge: ${name} · Tone: ${tone} · Language: ${lang}`);
                    lines.push("");
                    timeline.forEach((t, i) => {
                      if (t.kind === "msg") {
                        lines.push(`## ${i + 1}. ${t.role === "user" ? "User" : name}`);
                        lines.push(t.content || "");
                        if (t.attachments?.length) {
                          lines.push("");
                          lines.push(`_Attachments:_ ${t.attachments.map((a: any) => a.name || a.url || "file").join(", ")}`);
                        }
                      } else {
                        lines.push(`## ${i + 1}. [${t.kind}]`);
                        lines.push("```json");
                        lines.push(JSON.stringify(t, null, 2));
                        lines.push("```");
                      }
                      lines.push("");
                    });
                    const md = lines.join("\n");
                    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `concierge-workflow_${stamp}.md`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  } catch (err) {
                    console.error("[concierge] download failed", err);
                  }
                }}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                aria-label={frenchCopy("Download conversation")}
                title={frenchCopy("Download conversation for audit")}
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={async () => {
                  try {
                    const { jsPDF } = await import("jspdf");
                    const ts = new Date();
                    const pad = (n: number) => String(n).padStart(2, "0");
                    const stamp = `${ts.getFullYear()}-${pad(ts.getMonth() + 1)}-${pad(ts.getDate())}_${pad(ts.getHours())}${pad(ts.getMinutes())}`;
                    const doc = new jsPDF({ unit: "pt", format: "a4" });
                    const pageW = doc.internal.pageSize.getWidth();
                    const pageH = doc.internal.pageSize.getHeight();
                    const margin = 48;
                    const contentW = pageW - margin * 2;
                    let y = margin;
                    const ensureRoom = (h: number) => {
                      if (y + h > pageH - margin) {
                        doc.addPage();
                        y = margin;
                      }
                    };
                    const writeLines = (text: string, opts: { size?: number; bold?: boolean; color?: [number, number, number] } = {}) => {
                      const size = opts.size ?? 10;
                      doc.setFont("helvetica", opts.bold ? "bold" : "normal");
                      doc.setFontSize(size);
                      doc.setTextColor(...(opts.color ?? [30, 30, 30]));
                      const lineH = size * 1.35;
                      const wrapped = doc.splitTextToSize(text || " ", contentW);
                      for (const line of wrapped) {
                        ensureRoom(lineH);
                        doc.text(line, margin, y);
                        y += lineH;
                      }
                    };
                    // Header
                    writeLines("Concierge Workflow — Audit Report", { size: 16, bold: true });
                    y += 4;
                    writeLines(`Generated: ${ts.toLocaleString()}`, { size: 9, color: [110, 110, 110] });
                    writeLines(`Route: ${pathname}`, { size: 9, color: [110, 110, 110] });
                    writeLines(`Concierge: ${name} · Tone: ${tone} · Language: ${lang}`, { size: 9, color: [110, 110, 110] });
                    y += 8;
                    doc.setDrawColor(200);
                    doc.line(margin, y, pageW - margin, y);
                    y += 14;
                    timeline.forEach((t: any, i: number) => {
                      const heading =
                        t.kind === "msg"
                          ? `${i + 1}. ${t.role === "user" ? "User" : name}`
                          : `${i + 1}. [${t.kind}]`;
                      writeLines(heading, { size: 11, bold: true, color: [20, 20, 20] });
                      y += 2;
                      if (t.kind === "msg") {
                        writeLines(t.content || "", { size: 10 });
                        if (t.attachments?.length) {
                          writeLines(
                            `Attachments: ${t.attachments.map((a: any) => a.name || a.url || "file").join(", ")}`,
                            { size: 9, color: [110, 110, 110] }
                          );
                        }
                      } else {
                        const json = JSON.stringify(t, null, 2);
                        writeLines(json, { size: 8, color: [70, 70, 70] });
                      }
                      y += 10;
                    });
                    // Footer with page numbers
                    const pageCount = doc.getNumberOfPages();
                    for (let p = 1; p <= pageCount; p++) {
                      doc.setPage(p);
                      doc.setFont("helvetica", "normal");
                      doc.setFontSize(8);
                      doc.setTextColor(140);
                      doc.text(`Maison Affluency · Concierge Audit · Page ${p} of ${pageCount}`, margin, pageH - 20);
                    }
                    doc.save(`concierge-workflow_${stamp}.pdf`);
                  } catch (err) {
                    console.error("[concierge] PDF download failed", err);
                  }
                }}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                aria-label={frenchCopy("Download conversation as PDF")}
                title={frenchCopy("Download audit PDF")}
              >
                <FileDown className="h-3.5 w-3.5" />
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  abortRef.current?.abort();
                  cancelBriefTransition();
                  setStreaming(false);
                  setInput("");
                  setStageOverride(null);
                  setTimeline([{ kind: "msg", role: "assistant", content: currentGreeting(lang) }]);
                }}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                aria-label={frenchCopy("Start a new conversation")}
                title={frenchCopy("Start a new conversation")}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setExpanded((v) => {
                    const nv = !v;
                    try { localStorage.setItem("concierge:expanded", nv ? "1" : "0"); } catch {}
                    return nv;
                  });
                }}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                aria-label={expanded ? frenchCopy("Shrink") : frenchCopy("Expand")}
                title={expanded ? frenchCopy("Shrink") : frenchCopy("Expand")}
              >
                {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setFullscreen((v) => {
                    const nv = !v;
                    try { localStorage.setItem("concierge:fullscreen", nv ? "1" : "0"); } catch {}
                    return nv;
                  });
                }}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                aria-label={fullscreen ? frenchCopy("Exit full screen") : frenchCopy("Full screen")}
                title={fullscreen ? frenchCopy("Exit full screen") : frenchCopy("Full screen")}
              >
                {fullscreen ? <Shrink className="h-3.5 w-3.5" /> : <Expand className="h-3.5 w-3.5" />}
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => (dockedMode ? setDockCollapsed(true) : setMinimized((m) => !m))}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                aria-label={minimized ? frenchCopy("Expand") : frenchCopy("Collapse")}
                title={minimized ? frenchCopy("Expand") : frenchCopy("Collapse")}
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  if (embedded) {
                    onEmbeddedClose?.();
                    return;
                  }
                  if (modalMode) {
                    closeWelcomeModal();
                    return;
                  }
                  markDismissed();
                  setOpen(false);
                  try { localStorage.removeItem("ma:welcome-pending"); } catch {}
                  window.dispatchEvent(new CustomEvent("ma:welcome-dismissed"));
                }}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                aria-label={frenchCopy("Close")}
              >
                <X className="h-4 w-4" />
              </button>
              </div>
            </div>
            {factsEditorOpen && surface === "trade" && (
              <div
                className={cn(
                  "border-b px-4 py-3 space-y-2",
                  modalMode ? "border-cream/15 bg-cream/5" : "border-border bg-muted/30",
                )}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <p className={cn("font-body text-[10px] uppercase tracking-[0.14em]", modalMode ? "text-cream/70" : "text-muted-foreground")}>
                  <FrenchText text={"Project details "} />{name} <FrenchText text={" is working from — correct anything and save"} /></p>
                {([
                  { key: "projectProfile" as const, label: "Project profile", placeholder: "e.g. Good Class Bungalow, Sentosa" },
                  { key: "zone" as const, label: "Zone", placeholder: "e.g. Living room" },
                  { key: "budget" as const, label: "Budget", placeholder: "e.g. SGD 250k or open budget" },
                ]).map(({ key, label, placeholder }) => (
                  <label key={key} className="block">
                    <span className={cn("font-body text-[10px] uppercase tracking-[0.1em]", modalMode ? "text-cream/60" : "text-muted-foreground")}>{frenchCopy(label)}</span>
                    <input
                      value={factDrafts[key]}
                      onChange={(e) => setFactDrafts((d) => ({ ...d, [key]: e.target.value }))}
                      placeholder={placeholder}
                      className={cn(
                        "mt-0.5 w-full rounded-md border px-2.5 py-1.5 font-body text-xs outline-hidden focus:border-accent",
                        modalMode ? "border-cream/20 bg-transparent text-cream placeholder:text-cream/40" : "border-border bg-background text-foreground placeholder:text-muted-foreground/60",
                      )}
                    />
                  </label>
                ))}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={saveFactsEditor}
                    className="rounded-md bg-accent px-3 py-1.5 font-body text-[11px] font-medium text-accent-foreground hover:opacity-90 transition-opacity"
                  >
                    <FrenchText text={"Save corrections"} /></button>
                  <button
                    onClick={resetFactsEditor}
                    className={cn("rounded-md border px-3 py-1.5 font-body text-[11px] transition-colors", modalMode ? "border-cream/25 text-cream/80 hover:bg-cream/10" : "border-border text-muted-foreground hover:bg-muted")}
                  >
                    <FrenchText text={"Reset to detected"} /></button>
                </div>
              </div>
            )}
            {handoffTicket && (conciergeStatus === "human_notified" || conciergeStatus === "assigning_curator" || conciergeStatus === "curator_assigned" || conciergeStatus === "appointment_requested") && (
              <div
                className={cn(
                  "flex items-center gap-2 pl-6 font-body text-[10px] tracking-wide",
                  modalMode ? "text-cream/80" : "text-muted-foreground",
                )}
                title={frenchTemplate("Ticket __MA_VALUE_0__ · __MA_VALUE_1__", [handoffTicket.id, handoffTicket.summary])}
              >
                <span className={cn(
                  "inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono uppercase tracking-[0.08em]",
                  modalMode ? "border-cream/25 bg-cream/10 text-cream" : "border-border bg-muted/60 text-foreground",
                )}>
                  <FrenchText text={"Ticket #"} />{handoffTicket.id}
                </span>
                <span className="truncate">{handoffTicket.summary}</span>
              </div>
            )}
            {!minimized && (
              <div
                className="w-full overflow-hidden pl-6 pr-1"
                role="list"
                aria-label={frenchTemplate("__MA_VALUE_0__ workflow progress", [name])}
              >
                <div className="flex w-full items-center" title={frenchTemplate("Current workflow stage: __MA_VALUE_0__", [pipelineSteps[pipelineActiveStep - 1]])}>
                  {pipelineSteps.map((label, index) => {
                    const step = index + 1;
                    const active = step === pipelineActiveStep;
                    const complete = step < pipelineActiveStep;
                    return (
                      <React.Fragment key={label}>
                        {index > 0 && (
                          <span
                            className={cn(
                              "mx-1 h-px min-w-1 flex-1 transition-colors duration-500 sm:mx-1.5",
                              step <= pipelineActiveStep
                                ? (modalMode ? "bg-cream/50" : "bg-accent")
                                : (modalMode ? "bg-cream/20" : "bg-border"),
                            )}
                            aria-hidden="true"
                          />
                        )}
                        <div
                          role="listitem"
                          aria-current={active ? "step" : undefined}
                          className={cn(
                            "relative inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap font-body text-[8px] uppercase tracking-[0.1em] transition-colors duration-500 sm:text-[9px]",
                            active
                              ? (modalMode ? "text-cream" : "text-foreground")
                              : complete
                                ? (modalMode ? "text-cream/65" : "text-muted-foreground")
                                : (modalMode ? "text-cream/30" : "text-muted-foreground/45"),
                          )}
                        >
                          {complete && <Check className="h-2.5 w-2.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
                          <span className="tabular-nums">{String(step).padStart(2, "0")}</span>
                          <span>{frenchCopy(label)}</span>
                          {active && (
                            <span
                              className={cn(
                                "absolute inset-x-0 bottom-0 h-px origin-left animate-[scale-in_350ms_ease-out_both] motion-reduce:animate-none",
                                modalMode ? "bg-cream" : "bg-accent",
                              )}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}

          </div>

          {!minimized && (<>

          {briefBuilderOpen && !briefBuilderClosing && (() => {
            const lastUser = [...timeline].reverse().find((t) => t.kind === "msg" && t.role === "user") as { kind: "msg"; content?: string } | undefined;
            const ctx = (lastUser?.content || "").replace(/\s+/g, " ").trim().slice(0, 120);
            return (
              <div className="shrink-0 border-b border-border px-4 py-2 flex items-center gap-2 min-w-0 animate-[fade-in_700ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none">
                <span className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground shrink-0">
                  <FrenchText text={"Active Context"} /></span>
                <span className="font-body text-[11px] text-foreground truncate">
                  {ctx || frenchCopy("New architectural brief")}
                </span>
              </div>
            );
          })()}

          <div
            ref={scrollRef}
            className={cn(
              "flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-5 transition-[opacity,transform] duration-500 ease-in-out motion-reduce:transition-none",
              briefCanvasExiting && "pointer-events-none -translate-y-6 opacity-0",
              briefBuilderOpen && !briefBuilderClosing && "hidden",
              briefBuilderClosing && (briefHistoryEntering ? "translate-y-0 opacity-100" : "-translate-y-5 opacity-0"),
            )}
          >
            {timeline.map((item, i) => {
              if (item.kind === "msg") {
                const hasLayoutGrid = timeline.some((entry) => entry.kind === "layout_options");
                if (hasLayoutGrid && !timeline.some((entry) => entry.kind === "layout_options" && entry.selected != null) && item.role === "assistant" && HELD_TEARSHEET_RE.test(item.content || "")) return null;
                const atts = item.role === "user" ? item.attachments : undefined;
                return (
                  <div
                    key={i}
                    className={cn(
                      "flex flex-col gap-2",
                      item.role === "user" ? "items-end" : "items-start",
                      item.entrance === "brief-response" && "animate-[fade-in_500ms_ease-in-out_both] motion-reduce:animate-none",
                      item.entrance === "bespoke-sync" && "animate-[fade-in_500ms_ease-out_both] motion-reduce:animate-none",
                    )}
                  >
                    {atts && atts.length > 0 && (
                      <div className={cn("flex flex-wrap justify-end gap-2", expanded ? "max-w-[92%]" : "max-w-[88%]")}>
                        {atts.map((a, ai) => (
                          a.kind === "image" && a.previewUrl ? (
                            <img
                              key={ai}
                              src={a.previewUrl}
                              alt={a.name}
                              className="max-h-48 max-w-[220px] rounded-2xl rounded-br-md object-cover border border-border"
                            />
                          ) : (
                            <div key={ai} className="rounded-2xl rounded-br-md px-3 py-2 bg-foreground text-background font-body text-xs inline-flex items-center gap-2 max-w-[220px]">
                              <Paperclip className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{a.name}</span>
                            </div>
                          )
                        ))}
                      </div>
                    )}
                    {(() => {
                      // Suppress the auto-generated moodboard stub — the
                      // attached image thumbnail already conveys it. Handles
                      // both the pure stub and a longer user preamble that
                      // also contains the reference line.
                      let displayText = item.content ?? "";
                      if (item.role === "user" && displayText) {
                        const stripped = displayText.trim();
                        const pureStub =
                          /^Block\s*3\s*—\s*Aesthetic[^\n]*\n\s*MOOD BOARD REFERENCE[S]?:[^\n]*\s*$/i.test(stripped);
                        if (pureStub) {
                          displayText = "";
                        } else {
                          displayText = stripped
                            .replace(/^\s*Block\s*3\s*—\s*Aesthetic[^\n]*\n\s*MOOD BOARD REFERENCE[S]?:[^\n]*$/gim, "")
                            .replace(/^\s*MOOD BOARD REFERENCE[S]?:[^\n]*$/gim, "")
                            .replace(/\n{3,}/g, "\n\n")
                            .trim();
                        }
                      }
                      (item as any).__display = displayText;
                      return null;
                    })()}
                    {(item as any).__display && (
                      item.role === "user" && item.briefSubmit === true && isBriefContent(item.content) ? (
                        <div className={cn(expanded ? "max-w-[92%]" : "max-w-[88%]", "w-full flex justify-end")}>
                          <BriefBubble content={item.content} />
                        </div>
                      ) : (
                    <div
                      className={cn(
                        "rounded-2xl px-4 py-3 font-body text-sm leading-relaxed",
                        expanded ? "max-w-[92%]" : "max-w-[88%]",
                        item.role === "user"
                          ? "bg-foreground text-background rounded-br-md whitespace-pre-wrap"
                          : "bg-muted text-foreground rounded-bl-md"
                      )}
                    >
                      {item.role === "assistant" ? (
                        (() => {
                           const raw = String(item.sourceContent || item.content || "");
                            const extractedCtas = extractDesignDirectorCtas(raw);
                             const foundRaw = item.designDirectorCtas && item.designDirectorCtas.length > 0 ? item.designDirectorCtas : extractedCtas.labels;
                             // Only surface "Generate Custom Quote" once the user
                             // has actively added or locked curated pieces into
                             // the project spec (an approved tearsheet proposal
                             // OR any locked pick prior to this assistant turn).
                             // Otherwise swap it for "Save Palette to Project".
                             const hasCuratedPieces = timeline.slice(0, i).some((t) =>
                               t.kind === "proposal" &&
                               (t.resolved === "approved" || (t.locked && t.locked.length > 0))
                             );
                              const found = (() => {
                                const arr: string[] = [...foundRaw];
                                if (!hasCuratedPieces) {
                                  const idx = arr.indexOf("Generate Custom Quote");
                                  if (idx !== -1) {
                                    arr.splice(idx, 1, "Save Palette to Project");
                                  }
                                }
                                const rank: Record<string, number> = {
                                  "Source Similar Pieces": 1,
                                  "Match Finishes": 2,
                                  "Save Palette to Project": 3,
                                  "Generate Custom Quote": 4,
                                };
                                return arr
                                  .filter((label) => label in rank)
                                  .sort((a, b) => (rank[a] ?? 99) - (rank[b] ?? 99));
                              })();
                              // Always render from the cleaned body — even when `sourceContent`
                              // is set, older persisted `content` values may still contain the
                              // CTA lines and would otherwise leak into the bubble.
                               const markdownBody = stripRedundantInterfaceActionsFromText(extractDesignDirectorCtas(String(item.content || "")).body);

                          const dispatchCta = (label: string) => {
                            if (label === "Forward to Human Concierge") { void forwardToHumanConcierge(); return; }
                            if (label === "Return to Atelier Chat") {
                              setMinimized(false); setConciergeStatus(null); setHandoffTicket(null); return;
                            }
                            if (label === "View My Open Requests") { navigate("/trade/custom-requests"); return; }
                            if (label === "Generate Custom Quote") {
                              void runGenerateCustomQuote();
                              return;
                            }
                            if (label === "Save Palette to Project") {
                              void (async () => {
                                // Extract style + palette tokens from this
                                // assistant turn. Prefer structured signals
                                // (appliedConstraints) then fall back to
                                // parsing the visible message for palette /
                                // material tokens. If nothing surfaces we use
                                // the aesthetic Felix has been narrating in
                                // this session as the safe default.
                                const raw = String(item.sourceContent || item.content || "");
                                const ac = item.appliedConstraints;
                                const fromAc: string[] = [
                                  ...((ac?.colors as string[]) || []),
                                  ...((ac?.materials as string[]) || []),
                                ]
                                  .map((s) => String(s || "").trim())
                                  .filter(Boolean);
                                const paletteLine = raw.match(/\b(?:palette|materials?|tones?|tokens?)\s*[:—-]\s*([^\n]+)/i)?.[1] || "";
                                const fromText = paletteLine
                                  .replace(/[.;]+$/g, "")
                                  .split(/\s*(?:,|·|•|\||\/| and )\s*/i)
                                  .map((s) => s.replace(/^[*_`\-\s]+|[*_`\-\s]+$/g, "").trim())
                                  .filter((s) => s && s.length <= 48);
                                const styleMatch = raw.match(/\b(?:style|concept|direction|aesthetic)\s*[:—-]\s*([^\n.·•]+)/i)?.[1]?.trim();
                                const defaultTags = ["cream bouclé", "fumed oak", "patinated bronze", "supple taupe leather"];
                                const merged = Array.from(new Set([...fromAc, ...fromText])).slice(0, 12);
                                const tags = merged.length >= 2 ? merged : defaultTags;
                                const style = (styleMatch && styleMatch.length <= 64) ? styleMatch : "Warm Minimalism";
                                let projectId: string | null = null;
                                try { projectId = sessionStorage.getItem("trade:lastProjectFilter"); } catch { /* ignore */ }
                                if (!projectId) {
                                  toast.error(frenchCopy("Select an active project first to save this palette."));
                                  return;
                                }
                                const { error } = await supabase
                                  .from("projects")
                                  .update({ style, tags })
                                  .eq("id", projectId);
                                if (error) {
                                  toast.error(frenchCopy("Couldn't save palette to project."));
                                  return;
                                }
                                setSavedPaletteTags(tags);
                                setSavedPaletteMsgs((prev) => {
                                  const next = new Set(prev);
                                  next.add(i);
                                  return next;
                                });
                                toast.success(frenchCopy("Palette saved to Project Log"));
                              })();
                              return;
                            }
                            if (label === "Source Similar Pieces" || label === "Match Finishes") {
                              const kind: NextStepKind =
                                label === "Source Similar Pieces" ? "source" : "match";
                              // Seed the retrieval brief with the tokens the
                              // designer just persisted to the Project Log so
                              // Felix uses them as default filters instead of
                              // re-asking for the palette.
                              const seed: Record<string, string> = {};
                              if (savedPaletteTags.length > 0) {
                                seed.palette = savedPaletteTags.join(", ");
                                if (kind === "match") seed.materials = savedPaletteTags.join(", ");
                              }
                              setNextStepFields(seed);
                              setNextStepPanel(kind);
                              return;
                            }


                            const prompts: Record<string, string> = {
                              "Upload a Visual Mood Board Instead": "I'd like to upload a visual mood board instead of the floor plan — please prompt me to attach a reference image or Pinterest-style collage via the paperclip, and then run the Design Director scaffold on that image.",
                              "Yes, Schedule Morning Call": "Yes, schedule a morning call.",
                              "No, Standard Updates Are Fine": "No, standard updates are fine.",
                            };
                            void send(prompts[label] || label, { displayText: label });
                          };

                          return (
                        <div className="concierge-md space-y-2.5">

                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              p: ({ node, children, ...props }) => {
                                if (isDesignDirectorCtaText(markdownTextFromChildren(children))) return null;
                                if (isRedundantInterfaceActionText(markdownTextFromChildren(children))) return null;
                                // Detect the "**Match:** Band · NN% — rationale"
                                // line emitted for each Private Exhibition piece
                                // and render it as a badge + rationale card.
                                const arr = React.Children.toArray(children);
                                const first: any = arr[0];
                                const firstStrongText = first && typeof first === "object"
                                  ? String((first.props?.children ?? "").toString())
                                  : "";
                                const firstIsStrong =
                                  first &&
                                  typeof first === "object" &&
                                  (first.type === "strong" || first.props?.node?.tagName === "strong");
                                const firstIsMatchStrong =
                                  firstIsStrong && /^\s*match\s*:?\s*$/i.test(firstStrongText);
                                const firstIsSignalsStrong =
                                  firstIsStrong && /^\s*signals\s*:?\s*$/i.test(firstStrongText);
                                // Suppress bare "**Signals:** …" paragraphs — they
                                // should have been folded into the Match line by
                                // inlineSignalsIntoMatchLines(); this is the fallback.
                                if (firstIsSignalsStrong) return null;
                                if (firstIsMatchStrong) {
                                  const tail = arr
                                    .slice(1)
                                    .map((c: any) => (typeof c === "string" ? c : c?.props?.children ?? ""))
                                    .join("")
                                    .toString();
                                  const parsed = parseMatchTail(tail);
                                  if (parsed) return <MatchBadge parsed={parsed} />;
                                }
                                return <p className="my-0" {...props}>{children}</p>;
                              },
                              ul: ({ node, ...props }) => {
                                return <ul className="list-disc pl-5 space-y-2 my-1" {...props} />;
                              },
                              ol: ({ node, ...props }) => <ol className="list-decimal pl-5 space-y-2 my-1" {...props} />,
                              li: ({ node, children, ...props }: any) => {
                                if (isDesignDirectorCtaText(markdownTextFromChildren(children))) return null;
                                if (isRedundantInterfaceActionText(markdownTextFromChildren(children))) return null;
                                return <li className="leading-relaxed [&>p]:my-0" {...props}>{children}</li>;
                              },
                              strong: ({ node, ...props }) => <strong className="font-semibold text-foreground" {...props} />,
                              em: ({ node, ...props }) => <em className="italic" {...props} />,
                              a: ({ node, ...props }) => <a className="underline hover:text-accent" target="_blank" rel="noreferrer" {...props} />,
                              h1: ({ node, ...props }) => <h3 className="font-display text-base mt-1 mb-1" {...props} />,
                              h2: ({ node, ...props }) => <h3 className="font-display text-base mt-1 mb-1" {...props} />,
                              h3: ({ node, ...props }) => <h3 className="font-display text-sm mt-1 mb-1 uppercase tracking-wide" {...props} />,
                              hr: () => <hr className="my-2 border-border/60" />,
                              code: ({ node, ...props }) => <code className="rounded bg-background/60 px-1 py-0.5 text-[0.85em]" {...props} />,
                            }}
                          >
                            {inlineSignalsIntoMatchLines(markdownBody)}
                          </ReactMarkdown>
                          {(() => {
                            // Copy-link shortcut for Felix's generated tearsheet
                            // URL (the [Open tearsheet](…) link in this reply).
                            const tearsheetLinkMatch = /\[Open tearsheet\]\(((?:\/trade\/boards\/[^)\s"]+)|https?:\/\/[^)\s"]+)\)/i.exec(String(item.content || ""));
                            if (!tearsheetLinkMatch) return null;
                            return (
                              <CopyTearsheetLink
                                path={tearsheetLinkMatch[1]}
                                label="Copy tearsheet link"
                                className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background/80 px-3 py-1.5 font-body text-[11px] sm:text-xs leading-none text-foreground hover:bg-muted hover:border-foreground/30 transition-colors"
                              />
                            );
                          })()}
                          {found.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-1">
                              {found.map((label) => {
                                const isSavedConfirm =
                                  label === "Save Palette to Project" && savedPaletteMsgs.has(i);
                                if (isSavedConfirm) {
                                  return (
                                    <span
                                      key={label}
                                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-600/40 bg-emerald-50 px-3 py-1.5 font-body text-[11px] sm:text-xs leading-none text-emerald-800"
                                      aria-live="polite"
                                    >
                                      <Check className="h-3 w-3" strokeWidth={2.5} />
                                      <FrenchText text={"Saved to Project Log"} /></span>
                                  );
                                }
                                return (
                                  <button
                                    key={label}
                                    type="button"
                                    onClick={() => dispatchCta(label)}
                                    className="inline-flex items-center whitespace-nowrap rounded-full border border-border/80 bg-background/80 px-3 py-1.5 font-body text-[11px] sm:text-xs leading-none text-foreground hover:bg-muted hover:border-foreground/30 transition-colors"
                                  >
                                    [ {frenchCopy(label)} ]
                                  </button>
                                );
                              })}
                            </div>
                          )}

                        </div>
                          );
                        })()
                      ) : (
                        <span className="whitespace-pre-wrap">{(item as any).__display ?? item.content}</span>
                      )}

                    </div>
                      )
                    )}
                    {/* Only surface the filter chips when the pre-filter was
                        actually applied to a retrieval path this turn. Without
                        this guard the rail rendered on pure discovery turns
                        (e.g. a moodboard upload) and implied constraints the
                        architect never stated. */}
                    {item.role === "assistant" && item.appliedConstraints && (item.appliedConstraints.applied_to?.length ?? 0) > 0 && (
                      (item.appliedConstraints.colors.length +
                        item.appliedConstraints.materials.length +
                        item.appliedConstraints.categories.length) > 0 && (
                        <div
                          className={cn(
                            "flex flex-wrap items-center gap-1.5 text-[10px] font-body uppercase tracking-[0.14em] text-muted-foreground",
                            expanded ? "max-w-[92%]" : "max-w-[88%]",
                          )}
                          title={frenchCopy("Hard-constraint pre-filter applied to the Maison Affluency Curation for this turn")}
                        >
                          <span className="text-muted-foreground/70"><FrenchText text={"Filtered by:"} /></span>
                          {item.appliedConstraints.colors.map((c) => (
                            <span key={`c-${c}`} className="inline-flex items-center rounded-full border border-border/80 bg-background/60 px-2 py-0.5">
                              <span className="mr-1">◆</span>{c}
                            </span>
                          ))}
                          {item.appliedConstraints.materials.map((m) => (
                            <span key={`m-${m}`} className="inline-flex items-center rounded-full border border-border/80 bg-background/60 px-2 py-0.5">
                              {m}
                            </span>
                          ))}
                          {item.appliedConstraints.categories.map((cat) => (
                            <span key={`cat-${cat}`} className="inline-flex items-center rounded-full border border-border/80 bg-background/60 px-2 py-0.5">
                              {cat}
                            </span>
                          ))}
                        </div>
                      )
                    )}
                    {/* Curated-selection empty-state card intentionally removed per product decision. */}
                    {item.role === "assistant" && item.appliedConstraints?.empty && (item.appliedConstraints.applied_to?.length ?? 0) > 0 && (() => {
                      const ac = item.appliedConstraints;
                      const detected = {
                        style: [],
                        palette: [...new Set([...((ac?.colors) ?? [])])],
                        material: [...new Set([...((ac?.materials) ?? [])])],
                        typology: [...new Set([...((ac?.categories) ?? [])])],
                        room: [],
                      };
                      const axes: Array<{ key: keyof typeof detected; label: string }> = [
                        { key: "style", label: "Style" },
                        { key: "palette", label: "Palette" },
                        { key: "material", label: "Material" },
                        { key: "typology", label: "Typology" },
                        { key: "room", label: "Room" },
                      ];
                      const hasAny = axes.some((a) => detected[a.key].length > 0);
                      const buildDraft = (only?: keyof typeof detected) => {
                        const lines: string[] = ["Refine my constraints:"];
                        for (const a of axes) {
                          const vals = detected[a.key];
                          if (vals.length === 0) continue;
                          if (only && a.key !== only) {
                            lines.push(`- ${a.label}: keep ${vals.join(", ")}`);
                          } else {
                            lines.push(`- ${a.label} (${vals.join(", ")}) → `);
                          }
                        }
                        if (!only && !hasAny) {
                          lines.push("- Style → ", "- Palette → ", "- Material → ", "- Typology → ", "- Room → ");
                        }
                        return lines.join("\n");
                      };
                      const prefill = (only?: keyof typeof detected) => {
                        const draft = buildDraft(only);
                        setInput(draft);
                        setTimeout(() => {
                          const el = inputRef.current;
                          if (el) {
                            el.focus();
                            const pos = el.value.length;
                            try { el.setSelectionRange(pos, pos); } catch { /* noop */ }
                          }
                        }, 30);
                      };
                      return (
                        <div
                          className={cn(
                            "rounded-lg border border-border/70 bg-muted/20 p-3 space-y-2",
                            expanded ? "max-w-[92%]" : "max-w-[88%]",
                          )}
                        >
                          <div className="flex items-start gap-2">
                            <span className="text-base leading-none mt-0.5">◈</span>
                            <div className="text-xs font-body text-foreground/85 leading-relaxed">
                              {ac?.empty
                                ? frenchCopy("These are the closest matches — not exact. Refine any axis to steer the edit.")
                                : frenchCopy("Want to steer the edit? Refine any axis of the detected brief.")}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <button
                              type="button"
                              disabled={streaming}
                              onClick={() => prefill()}
                              className="rounded-full border border-foreground/70 bg-foreground text-background hover:opacity-90 px-3 py-1 text-[11px] font-body disabled:opacity-40"
                            >
                              <FrenchText text={"Refine my constraints"} /></button>
                            {axes.map((a) => (
                              <button
                                key={`refine-${a.key}`}
                                type="button"
                                disabled={streaming}
                                onClick={() => prefill(a.key)}
                                className="rounded-full border border-border bg-background hover:bg-accent/10 hover:border-accent/40 px-3 py-1 text-[11px] font-body text-foreground disabled:opacity-40"
                                title={detected[a.key].length ? frenchTemplate("Currently: __MA_VALUE_0__", [detected[a.key].join(", ")]) : frenchTemplate("Add a __MA_VALUE_0__ constraint", [a.label.toLowerCase()])}
                              >
                                {a.label}
                                {detected[a.key].length > 0 && (
                                  <span className="ml-1 text-foreground/50">· {detected[a.key].slice(0, 2).join(", ")}{detected[a.key].length > 2 ? "…" : ""}</span>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                    {item.role === "assistant" && item.actions && item.actions.length > 0 && (
                      <div className={cn("flex flex-wrap gap-1.5", expanded ? "max-w-[92%]" : "max-w-[88%]")}>
                        {item.actions.map((a, idx) => (
                          <button
                            key={idx}
                            onClick={() => send(a.prompt)}
                            disabled={streaming}
                            className={cn(
                              "border transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] px-3 py-1 font-body text-xs disabled:opacity-40 motion-reduce:transition-none",
                              a.primary
                                ? "w-full justify-center border-foreground bg-foreground text-background hover:-translate-y-0.5 hover:shadow-lg px-5 py-3 text-[11px] uppercase tracking-[0.16em] shadow-sm inline-flex items-center gap-2"
                                : "border-border bg-background hover:bg-accent/10 hover:border-accent/40 text-foreground"
                            )}
                          >
                            {a.primary && <Sparkles className="h-3 w-3" />}
                            {a.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }
              if (item.kind === "spec_schedule") {
                return (
                  <div key={i} className="self-start">
                    <SpecScheduleBlock zone={item.zone} markdown={item.markdown} />
                  </div>
                );
              }
              if (item.kind === "layout_options") {
                if (!onboardingGate.completed) return null;
                return (
                  <div key={i} className="w-full self-start">
                    <ProjectPicker value={layoutProjectId} onChange={(projectId) => {
                      setLayoutProjectId(projectId);
                      try {
                        if (projectId) sessionStorage.setItem("trade:lastProjectFilter", projectId);
                        else sessionStorage.removeItem("trade:lastProjectFilter");
                      } catch { /* storage may be unavailable */ }
                    }} />
                    <LayoutComparisonGrid
                      selected={item.selected ?? null}
                      styleInput={item.styleInput ?? null}
                      onSelect={(option) => {
                        if (item.selected != null || streaming) return;
                        if (!layoutProjectId) {
                          toast.error(frenchCopy("Choose or create your project above the layouts before generating its schedule and quote."));
                          return;
                        }
                        setTimeline((prev) =>
                          prev.map((t) =>
                            t.kind === "layout_options" && t.id === item.id && t.selected == null
                              ? { ...t, selected: option.id }
                              : t,
                          ),
                        );
                        // Actually request the FF&E schedule + quote from the
                        // concierge instead of a static promise that never
                        // produced anything.
                        const brief = briefDraft.trim() || getConciergeSession()?.briefText?.trim();
                        const request =
                          `[Layout selected — do NOT re-ask the brief or reopen the Brief Builder.] ` +
                          `I have selected Option ${option.id}: ${option.name} (${option.focus}; ${option.alignment}; ${option.clearance}; ${option.itemCount} trade items). ` +
                          `Now compile the room-tagged FF&E schedule for this layout using propose_ffe_rows with real catalogue pieces, then draft the trade quote.` +
                          (brief ? `\n\nSubmitted brief:\n${brief}` : "");
                        send(request, { displayText: `Selected ${option.name} — compile the FF&E schedule and trade quote.` });
                      }}
                    />
                  </div>
                );
              }
              if (item.kind === "retry") {
                // Refined recovery line — Felix speaks, no raw system alert.
                const recoveryLine = "I couldn’t complete your answer. Your question and brief are saved here—choose Continue to try again.";
                // Re-anchor the state machine to the stage the failure happened in.
                const restoreStage = () => {
                  if (item.stage && onboardingGateRef.current.completed) setStageOverride(item.stage);
                  else setStageOverride("Discover");
                };
                return (
                  <div
                    key={i}
                    className={cn(
                      "self-start flex flex-col gap-2.5",
                      expanded ? "max-w-[92%]" : "max-w-[88%]",
                    )}
                    role="status"
                  >
                    <div className="rounded-2xl rounded-bl-md bg-muted/60 px-4 py-3 font-body text-sm leading-relaxed text-foreground">
                      {recoveryLine}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={streaming}
                        onClick={() => {
                          const retryText = item.text;
                          restoreStage();
                          // Drop this retry card before re-sending so a second failure
                          // stacks cleanly instead of leaving stale cards behind.
                          setTimeline((prev) => prev.filter((_, idx) => idx !== i));
                          send(retryText);
                        }}
                        className="rounded-full border border-foreground bg-foreground px-4 py-1.5 text-[13px] text-background shadow-sm inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40"
                      >
                        <Sparkles className="h-3 w-3" />
                        <FrenchText text={"Continue"} /></button>
                      {(() => {
                        const sess = getConciergeSession();
                        const brief = sess?.briefText?.trim();
                        if (!brief) return null;
                        return (
                          <button
                            type="button"
                            disabled={streaming}
                            onClick={() => {
                              restoreStage();
                              setTimeline((prev) => prev.filter((_, idx) => idx !== i));
                              const product = sess?.product
                                ? `\n\nSelected piece: ${sess.product.title}${sess.product.designer_name ? ` by ${sess.product.designer_name}` : ""}.`
                                : "";
                              const finishes = sess?.finishes
                                ? [
                                    sess.finishes.fabric ? `Fabric: ${sess.finishes.fabric}` : null,
                                    sess.finishes.wood ? `Wood: ${sess.finishes.wood}` : null,
                                    sess.finishes.variant ? `Variant: ${sess.finishes.variant}` : null,
                                  ].filter(Boolean).join(" · ")
                                : "";
                              const finishLine = finishes ? `\nLocked finishes: ${finishes}.` : "";
                              // LOCKED FACTS come first and are declared
                              // authoritative so the model cannot substitute a
                              // different typology on resume.
                              const lockedLines = [
                                hasRealBriefValue(verifiedFacts.projectProfile) ? `PROJECT PROFILE: ${verifiedFacts.projectProfile}` : null,
                                hasRealBriefValue(verifiedFacts.zone) ? `ZONE: ${verifiedFacts.zone}` : null,
                                hasRealBriefValue(verifiedFacts.budget) ? `BUDGET: ${verifiedFacts.budget}` : null,
                              ].filter(Boolean).join("\n");
                              const lockedBlock = lockedLines
                                ? `LOCKED PROJECT FACTS — these are verified and must be reused verbatim. Never substitute, rename or re-ask them:\n${lockedLines}\n\n`
                                : "";
                              const selectedGrid = [...timeline].reverse().find(
                                (t): t is Extract<TimelineItem, { kind: "layout_options" }> =>
                                  t.kind === "layout_options" && t.selected != null,
                              );
                              const layoutLine = selectedGrid
                                ? `SELECTED LAYOUT: Option ${selectedGrid.selected}. The brief is complete and the layout is chosen — do NOT ask me to open the Architectural Brief again. Compile the FF&E schedule (propose_ffe_rows) and draft the trade quote now.\n\n`
                                : "";
                              const resumeText =
                                layoutLine +
                                `[Resume — continue from where we left off; do NOT re-ask qualifiers I've already answered and do NOT treat the brief below as a new submission. Acknowledge briefly and take the next concrete step in stage "${item.stage ?? stage}".]\n\n` +
                                lockedBlock +
                                `Current brief so far:\n${brief}${product}${finishLine}\n\n` +
                                (item.text ? `My last message was: "${item.text}". Please continue.` : `Please continue building the brief.`);
                              send(resumeText, { displayText: "Resuming where we left off." });
                            }}
                            className="rounded-full border border-accent/50 bg-accent/10 px-4 py-1.5 text-[13px] text-foreground inline-flex items-center gap-1.5 hover:bg-accent/20 disabled:opacity-40"
                            title={frenchCopy("Continue from the last saved brief without repeating earlier questions")}
                          >
                            <FrenchText text={"Resume brief"} /></button>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={() => setTimeline((prev) => prev.filter((_, idx) => idx !== i))}
                        className="rounded-full border border-border bg-background px-3 py-1 font-body text-xs text-foreground hover:bg-accent/10 hover:border-accent/40"
                      >
                        <FrenchText text={"Dismiss"} /></button>
                    </div>
                  </div>
                );
              }
              if (item.kind === "escalation") {
                return (
                  <EscalationCard
                    key={i}
                    sentiment={item.sentiment}
                    intent={item.intent}
                    resolved={item.resolved}
                    onAction={async (action) => {
                      if (action === "dismissed") {
                        setTimeline((prev) => {
                          const copy = prev.slice();
                          const t = copy[i];
                          if (t?.kind === "escalation") copy[i] = { ...t, resolved: "dismissed" };
                          return copy;
                        });
                        return;
                      }
                      try {
                        const { supabase } = await import("@/integrations/supabase/client");
                        const { data: sess } = await supabase.auth.getSession();
                        const token = sess.session?.access_token;
                        if (!token) {
                          toast.error(frenchCopy("Please sign in to request a human concierge."));
                          return;
                        }
                        const resp = await fetch(
                          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/notify-escalation`,
                          {
                            method: "POST",
                            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                            body: JSON.stringify({
                              sentiment: item.sentiment,
                              intent: item.intent,
                              excerpt: item.excerpt,
                            }),
                          },
                        );
                        if (!resp.ok) throw new Error(`Error ${resp.status}`);
                        toast.success(frenchCopy("A concierge has been notified — they'll be in touch shortly."));
                        setTimeline((prev) => {
                          const copy = prev.slice();
                          const t = copy[i];
                          if (t?.kind === "escalation") copy[i] = { ...t, resolved: "requested" };
                          return copy;
                        });
                      } catch (e) {
                        toast.error(frenchCopy("Could not reach the concierge — please try again."));
                      }
                    }}
                  />
                );
              }
              if (item.kind === "quote_proposal") {
                if (!onboardingGate.completed) return null;
                return (
                  <QuoteProposalCard
                    key={i}
                    proposal={item.proposal}
                    onResolved={(outcome, info) => {
                      setTimeline((prev) => {
                        const copy = prev.slice();
                        const t = copy[i];
                        if (t?.kind === "quote_proposal") copy[i] = { ...t, resolved: outcome };
                        const msg =
                          outcome === "discarded"
                            ? "Got it — quote draft discarded."
                            : info?.mode === "append"
                              ? `✓ Added ${info.added} ${info.added === 1 ? "line" : "lines"} to your quote. Open it whenever you're ready.`
                              : `✓ Quote drafted. Open it whenever you're ready — anything else?`;
                        copy.push({ kind: "msg", role: "assistant", content: msg });
                        return copy;
                      });
                    }}
                  />
                );
              }
              if (item.kind === "ffe_proposal") {
                if (!onboardingGate.completed) return null;
                return (
                  <FfeProposalCard
                    key={i}
                    proposal={item.proposal}
                    onResolved={(outcome, info) => {
                      setTimeline((prev) => {
                        const copy = prev.slice();
                        const t = copy[i];
                        if (t?.kind === "ffe_proposal") copy[i] = { ...t, resolved: outcome };
                        const msg =
                          outcome === "discarded"
                            ? "Got it — FF&E schedule discarded."
                            : `✓ FF&E schedule drafted — ${info?.added ?? 0} ${info?.added === 1 ? "row" : "rows"} across ${info?.rooms ?? 0} ${info?.rooms === 1 ? "room" : "rooms"}. Open the quote when you want to refine it.`;
                        copy.push({ kind: "msg", role: "assistant", content: msg });
                        return copy;
                      });
                    }}
                  />
                );
              }
              if (item.kind === "viz_brief") {
                return (
                  <VisualizationBriefCard
                    key={i}
                    proposal={item.proposal}
                    resolved={item.resolved}
                    onResolved={(outcome) => {
                      setTimeline((prev) => {
                        const copy = prev.slice();
                        const t = copy[i];
                        if (t?.kind === "viz_brief") copy[i] = { ...t, resolved: outcome };
                        const msg =
                          outcome === "discarded"
                            ? "Got it — brief discarded."
                            : "✓ Brief loaded in Axonometric Studio. Use the page’s Generate Axonometric View button after adding a source image.";
                        copy.push({ kind: "msg", role: "assistant", content: msg });
                        return copy;
                      });
                    }}
                  />
                );
              }
              if (item.kind === "pending_proposal") {
                // Discovery ("Source Similar Pieces") gets the editorial
                // gallery-canvas skeleton that mirrors CuratedInventoryGrid.
                if (pendingSourceOriginRef.current) {
                  return <CuratedGridSkeleton key={i} count={4} />;
                }
                return <PendingProposalSkeleton key={i} tool={item.tool} />;
              }
              if (item.kind === "proactive_tearsheet") {
                const data = item.data;
                const quoteCards = timeline.filter((entry) => entry.kind === "proactive_tearsheet" && !entry.resolved);
                const isLastQuoteCard = !item.resolved && !timeline.slice(i + 1).some((entry) => entry.kind === "proactive_tearsheet" && !entry.resolved);
                const totals = felixQuoteTotals(quoteCards.flatMap((entry) => entry.kind === "proactive_tearsheet" ? [entry.data] : []));
                const finishSummary = [data.fabricLabel, data.baseLabel, data.topLabel]
                  .filter(Boolean)
                  .join(" · ");
                const resolveAt = (outcome: "generated" | "boarded" | "dismissed") => {
                  setTimeline((prev) => {
                    const copy = prev.slice();
                    const t = copy[i];
                    if (t?.kind === "proactive_tearsheet") copy[i] = { ...t, resolved: outcome };
                    return copy;
                  });
                };
                return (
                  <div key={i} className="space-y-2">
                  <ProactiveTearsheetCard
                    key={i}
                    data={data}
                    resolved={item.resolved}
                    onQuantityChange={(quantity) => setTimeline((previous) => previous.map((entry, index) => index === i && entry.kind === "proactive_tearsheet" && !entry.resolved ? { ...entry, data: { ...entry.data, quantity: felixQuantity(quantity) } } : entry))}
                    onGenerate={async () => {
                      resolveAt("generated");
                      // Direct edge-function call so the exact finish selection is
                      // persisted on the board item (bypasses the LLM which can't
                      // see the fabric/base/top labels the user just picked).
                      try {
                        const title = `${data.productName}${finishSummary ? ` — ${finishSummary}` : ""}`.slice(0, 120);
                        const { data: res, error } = await supabase.functions.invoke("trade-concierge-commit", {
                          body: {
                            tool: "propose_tearsheet",
                            args: {
                              title,
                              pick_ids: [data.productId],
                              finishes: [{
                                pick_id: data.productId,
                                variant_label: data.topLabel || null,
                                fabric_label: data.fabricLabel || null,
                                wood_label: data.baseLabel || null,
                              }],
                            },
                          },
                        });
                        if (error) throw error;
                        const url: string | undefined = (res as any)?.url;
                        setTimeline((prev) => {
                          const copy = prev.slice();
                          copy.push({
                            kind: "msg",
                            role: "assistant",
                            content: url
                              ? `✓ Tearsheet locked in with ${finishSummary || "your current selection"}. [Open tearsheet](${url})`
                              : "✓ Tearsheet saved with your current finish selection.",
                          });
                          return copy;
                        });
                      } catch (err) {
                        console.error("proactive tearsheet direct commit failed", err);
                        // Fallback to LLM path
                        const prompt = `Generate a tearsheet for ${data.productName}${finishSummary ? ` — ${finishSummary}` : ""}. Lock in the current trade price${data.tradePriceLabel ? ` (${data.tradePriceLabel})` : ""}${data.leadTimeLabel ? ` and ${data.leadTimeLabel} lead time` : ""}.`;
                        void sendRef.current?.(prompt, { displayText: "Generate tearsheet with current finish selection" });
                      }
                    }}
                    onAddToBoard={() => {
                      resolveAt("boarded");
                      const prompt = `Add ${felixQuantity(data.quantity)} × ${data.productName}${finishSummary ? ` — ${finishSummary}` : ""} to my project board.`;
                      void sendRef.current?.(prompt, { displayText: "Add current selection to project board" });
                    }}
                    onDismiss={() => resolveAt("dismissed")}
                  />
                  {isLastQuoteCard && totals.length > 0 && (
                    <div data-trade-sensitive className="border-t border-border px-3 py-2 font-body text-xs space-y-1" aria-label={frenchTemplate("__MA_VALUE_0__ quote total", [name])} aria-live="polite">
                      {totals.map((total) => <div key={total.currency} className="flex justify-between gap-3"><span className="text-muted-foreground">{total.incomplete ? frenchCopy("Priced subtotal") : frenchCopy("Quote total")}{totals.length > 1 ? ` (${total.currency})` : ""}</span><span className="text-foreground tabular-nums">{formatFelixMoney(total.cents, total.currency)}</span></div>)}
                      {(totals.some((total) => total.incomplete) || quoteCards.some((entry) => entry.kind === "proactive_tearsheet" && !entry.data.priceCurrency)) && <p className="text-muted-foreground text-[10px]"><FrenchText text={"Additional pieces: Price upon Request"} /></p>}
                    </div>
                  )}
                  {isLastQuoteCard && <FelixQuoteDownload cards={quoteCards.flatMap((entry) => entry.kind === "proactive_tearsheet" ? [entry.data] : [])} studioName={currentStudio?.display_name || currentStudio?.name} locale={currentStudio?.pdf_locale} />}
                  {isLastQuoteCard && <FelixQuoteSave cards={quoteCards.flatMap((entry) => entry.kind === "proactive_tearsheet" ? [entry.data] : [])} projectId={projectId} onSaved={(saved) => setTimeline(previous => previous.map(entry => entry.kind === "proactive_tearsheet" && !entry.resolved ? { ...entry, data: { ...entry.data, savedQuoteId: saved.find(c => c.productId === entry.data.productId)?.savedQuoteId, savedLineId: saved.find(c => c.productId === entry.data.productId)?.savedLineId } } : entry))} />}
                  </div>
                );
              }
              if (item.kind === "quote_summary") {
                const resolveSummary = (outcome: "downloaded" | "sent") => {
                  setTimeline((prev) => prev.map((t) => (t.kind === "quote_summary" && t.id === item.id ? { ...t, resolved: outcome } : t)));
                };
                return (
                  <div
                    key={i}
                    className={cn(
                      "self-start w-full",
                      expanded ? "max-w-[92%]" : "max-w-[88%]",
                    )}
                  >
                    <QuoteSummaryCardContainer
                      projectId={item.projectId}
                      baseItems={item.baseItems}
                      onDownloadPdf={() => {
                        if (item.resolved) return;
                        resolveSummary("downloaded");
                        void sendRef.current?.(
                          `Please generate and email me the official PDF tear sheet for the ${item.projectName} custom quote above.`,
                          { displayText: "Download Official PDF Tear Sheet" },
                        );
                      }}
                      onSendToClient={() => {
                        if (item.resolved) return;
                        resolveSummary("sent");
                        void sendRef.current?.(
                          `Send the ${item.projectName} custom quote above to my client for approval — use the client on file for this project.`,
                          { displayText: "Send to Client for Approval" },
                        );
                      }}
                    />
                    {item.resolved && (
                      <div className="mt-1 px-1 text-[11px] text-muted-foreground italic">
                        {item.resolved === "downloaded" ? frenchTemplate("PDF requested — __MA_VALUE_0__ is preparing it.", [name]) : frenchTemplate("Sent — __MA_VALUE_0__ will confirm delivery.", [name])}
                      </div>
                    )}
                  </div>
                );
              }
              if (item.kind === "quote_card") {
                const fmt = (n: number) =>
                  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
                const groupOrder: Array<"Seating" | "Casegoods" | "Lighting" | "Textiles"> = ["Seating", "Casegoods", "Lighting", "Textiles"];
                const grouped = (item.lineItems || []).reduce<Record<string, Array<{ label: string; amount: number }>>>((acc, li) => {
                  (acc[li.group] ||= []).push({ label: li.label, amount: li.amount });
                  return acc;
                }, {});
                if (item.state === "loading") {
                  return (
                    <div
                      key={i}
                      className={cn(
                        "self-start rounded-2xl border border-border/70 bg-muted/40 px-4 py-3 font-body text-sm text-foreground flex items-center gap-2.5",
                        expanded ? "max-w-[92%]" : "max-w-[88%]",
                      )}
                      role="status"
                      aria-live="polite"
                    >
                      <DotCircleLoader size="sm" className="text-muted-foreground" />
                      <span className="italic text-muted-foreground">
                        <FrenchText text={"Compiling "} />{item.projectName} <FrenchText text={" trade specifications…"} /></span>
                    </div>
                  );
                }
                const resolveQuoteCard = (outcome: "downloaded" | "sent") => {
                  setTimeline((prev) => prev.map((t) => (t.kind === "quote_card" && t.id === item.id ? { ...t, resolved: outcome } : t)));
                };
                return (
                  <div
                    key={i}
                    className={cn(
                      "self-start w-full rounded-2xl border border-border bg-background shadow-sm overflow-hidden",
                      expanded ? "max-w-[92%]" : "max-w-[88%]",
                    )}
                  >
                    <div className="px-4 py-3 border-b border-border/60">
                      <div className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground"><FrenchText text={"Project"} /></div>
                      <div className="font-display text-base text-foreground leading-tight mt-0.5">{item.projectName}</div>
                      {item.concept && (
                        <div className="text-xs text-muted-foreground mt-1">
                          <span className="uppercase tracking-[0.14em] text-[10px]"><FrenchText text={"Concept"} /></span> · {item.concept}
                        </div>
                      )}
                    </div>
                    <div className="px-4 py-3 space-y-3">
                      <div className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground"><FrenchText text={"Sourcing Allocation"} /></div>
                      {groupOrder.filter((g) => grouped[g]?.length).map((g) => (
                        <div key={g} className="space-y-1">
                          <div className="text-[11px] font-medium text-foreground/80 uppercase tracking-wide">{g}</div>
                          {grouped[g].map((li, idx) => (
                            <div key={idx} className="flex items-baseline justify-between gap-3 text-sm">
                              <span className="text-foreground/90 leading-snug">{li.label}</span>
                              <span className="tabular-nums text-foreground shrink-0">{fmt(li.amount)}</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                    {item.logistics && item.logistics.length > 0 && (
                      <div className="px-4 py-3 border-t border-border/60 space-y-1.5">
                        <div className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground mb-1"><FrenchText text={"Logistics & Delivery"} /></div>
                        {item.logistics.map((l, idx) => (
                          <div key={idx} className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="text-foreground/90 leading-snug">{l.label}</span>
                            <span className="tabular-nums text-foreground shrink-0">
                              {l.amount === "included" ? <em className="not-italic text-muted-foreground"><FrenchText text={"Included"} /></em> : fmt(l.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {typeof item.totalCents === "number" && (
                      <div className="px-4 py-3 border-t border-border/60 flex items-baseline justify-between gap-3 bg-muted/30">
                        <span className="font-display text-sm uppercase tracking-[0.14em] text-foreground"><FrenchText text={"Estimated Total Specification"} /></span>
                        <span className="font-display text-lg tabular-nums text-foreground">{fmt(item.totalCents / 100)}</span>
                      </div>
                    )}
                    <div className="px-4 py-3 border-t border-border/60 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={item.resolved === "downloaded"}
                        onClick={() => {
                          resolveQuoteCard("downloaded");
                          void sendRef.current?.(
                            `Please generate and email me the official PDF tear sheet for the ${item.projectName} custom quote above.`,
                            { displayText: "Download Official PDF Tear Sheet" },
                          );
                        }}
                        className="inline-flex items-center whitespace-nowrap rounded-full bg-foreground text-background px-3.5 py-1.5 font-body text-xs hover:bg-foreground/90 transition-colors disabled:opacity-60"
                      >
                        <FrenchText text={"[ Download Official PDF Tear Sheet ]"} /></button>
                      <button
                        type="button"
                        disabled={item.resolved === "sent"}
                        onClick={() => {
                          resolveQuoteCard("sent");
                          void sendRef.current?.(
                            `Send the ${item.projectName} custom quote above to my client for approval — use the client on file for this project.`,
                            { displayText: "Send to Client for Approval" },
                          );
                        }}
                        className="inline-flex items-center whitespace-nowrap rounded-full bg-foreground text-background px-3.5 py-1.5 font-body text-xs hover:bg-foreground/90 transition-colors disabled:opacity-60"
                      >
                        <FrenchText text={"[ Send to Client for Approval ]"} /></button>
                      {item.resolved && (
                        <span className="text-[11px] text-muted-foreground italic ml-1">
                          {item.resolved === "downloaded" ? frenchTemplate("PDF requested — __MA_VALUE_0__ is preparing it.", [name]) : frenchTemplate("Sent — __MA_VALUE_0__ will confirm delivery.", [name])}
                        </span>
                      )}
                    </div>
                  </div>
                );
              }
              if (item.kind !== "proposal") return null;
              if (!onboardingGate.completed) return null;
              const excludedSet = new Set(item.excluded || []);
              const visibleForGrid = item.proposal.preview.filter((p) => !excludedSet.has(p.id));
              // Any fresh tearsheet proposal IS a discovery run — whether the
              // designer used the "Source Similar Pieces" panel or just typed
              // the brief in chat. Relying solely on the panel flag meant typed
              // sourcing runs (and rehydrated threads) fell back to the old
              // draft-only layout.
              const isDiscovery =
                item.sourceOrigin === "source" || item.proposal.tool === "propose_tearsheet";
              // Stepped mode only applies to the live discovery proposal that
              // owns the grid; everything else renders as before.
              const stepped = isDiscovery && visibleForGrid.length > 0 && !item.resolved;
              const showGrid = !stepped || !configView;
              const showDraft = !stepped || configView;
              return (
                <div key={i} className="flex w-full flex-col gap-3">
                  {isDiscovery && visibleForGrid.length > 0 && (

                    <div
                      className={cn(
                        "transition-all duration-300 ease-out",
                        showGrid
                          ? "opacity-100 translate-y-0"
                          : "pointer-events-none absolute h-0 overflow-hidden opacity-0 -translate-y-10",
                      )}
                      aria-hidden={!showGrid}
                    >
                      <CuratedInventoryGrid
                        items={visibleForGrid}
                        onAddToBoard={(pick) => {
                          void openBoardWith(pick);
                        }}
                      />
                    </div>
                  )}
                  <div
                    data-draft-canvas={stepped ? "true" : undefined}
                    className={cn(
                      "transition-all duration-300 ease-out scroll-mt-4",
                      showDraft
                        ? "opacity-100 translate-y-0"
                        : "pointer-events-none absolute h-0 overflow-hidden opacity-0 translate-y-10",
                    )}
                    aria-hidden={!showDraft}
                  >
                    {stepped && configView && (
                      <div className="mb-2 flex justify-end">
                        <button
                          type="button"
                          onClick={backToGrid}
                          className="inline-flex items-center whitespace-nowrap rounded-full border border-border bg-background px-3.5 py-1.5 font-body text-xs uppercase tracking-[0.14em] text-foreground hover:bg-muted transition-colors"
                        >
                          <FrenchText text={"[ Back to Grid ]"} /></button>
                      </div>
                    )}
                    <TearsheetProposalCard
                      proposal={item.proposal}
                      excluded={new Set(item.excluded || [])}
                      locked={new Set(item.locked || [])}
                      newPickIds={item.newPickIds}
                      onExcludedChange={(next) => {
                        setTimeline((prev) => {
                          const copy = prev.slice();
                          const t = copy[i];
                          if (t?.kind === "proposal") {
                            copy[i] = { ...t, excluded: Array.from(next) };
                          }
                          return copy;
                        });
                      }}
                      onLockedChange={(next) => {
                        setTimeline((prev) => {
                          const copy = prev.slice();
                          const t = copy[i];
                          if (t?.kind === "proposal") {
                            copy[i] = { ...t, locked: Array.from(next) };
                          }
                          return copy;
                        });
                      }}
                      onResolved={(outcome, info) => handleProposalResolved(i, outcome, info)}
                    />
                  </div>
                </div>
              );
            })}
            {surface === "public"
              && !streaming
              && !timeline.some((entry) => entry.kind === "msg" && entry.role === "user")
              && (
              <div className="flex flex-col items-center gap-3 py-2">
                <span className="font-body text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  <FrenchText text={"Begin with a question"} /></span>
                <div className="flex flex-wrap justify-center gap-2 max-w-[26rem]">
                  {PUBLIC_CONCIERGE_STARTERS.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => void send(starter)}
                      className="rounded-full border border-border bg-background px-3.5 py-1.5 font-body text-xs text-foreground transition-colors hover:bg-accent/10 hover:border-accent/40"
                    >
                      {frenchCopy(starter)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {guestContactKey && !streaming && (
              <GuestContactCapture guestKey={guestContactKey} onDone={() => setGuestContactKey(null)} />
            )}
            {showTypingDots && (
              <div className="flex justify-start">
                <div role="status" aria-live="polite" className="bg-muted rounded-md px-3.5 py-2.5 flex items-center gap-2 text-muted-foreground">
                  <Loader2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 animate-spin motion-reduce:animate-none" />
                  <span className="font-body text-xs"><FrenchText text={"Working on your question…"} /></span>
                </div>
              </div>
            )}
          </div>

          <div className={cn(
            "border-t border-border p-3 min-h-0",
            briefBuilderOpen
              ? "flex-1 flex flex-col gap-3 overflow-hidden"
              : cn("shrink-0", fullscreen && "flex flex-col gap-3 overflow-hidden max-h-[45vh]")
          )}>
            <div className={cn((fullscreen || briefBuilderOpen) && "flex-1 min-h-0 overflow-y-auto")}>

            {/* Correlation-id chip — copy-to-clipboard trace id for the
                current concierge turn. Matches the server's SSE `event: request_id`
                and every `concierge_inspector` log line for this run. */}
            {schedulePicks.length > 0 && surface === "trade" && (
              <button
                type="button"
                disabled={exportingSchedule}
                aria-busy={exportingSchedule}
                onClick={() => void exportSpecSchedule()}
                className="mb-2 flex w-full items-center justify-between gap-2 rounded-sm border border-border bg-background px-3 py-2 text-left text-xs text-foreground transition-colors hover:border-accent hover:bg-accent/10 disabled:cursor-wait"
              >
                <span className="flex min-w-0 items-center gap-2">
                  {exportingSchedule
                    ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent" />
                    : <FileDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                  <span className={cn("truncate", exportingSchedule && "font-display italic")}>
                    {exportingSchedule ? frenchCopy("Compiling Specification Schedule…") : frenchTemplate("Export Specification Schedule · __MA_VALUE_0__ __MA_VALUE_1__", [schedulePicks.length, schedulePicks.length === 1 ? frenchCopy("piece") : frenchCopy("pieces")])}
                  </span>
                </span>
                {!exportingSchedule && <span aria-hidden className="shrink-0 text-muted-foreground"><FrenchText text={"PDF"} /></span>}
              </button>
            )}
            {projectLink && (
              <button
                type="button"
                onClick={() => {
                  if (user?.id) {
                    try {
                      if (localStorage.getItem(`concierge:workspaceThread:${user.id}:${projectLink.id}`)) {
                        localStorage.setItem(`concierge:workspaceOpen:${user.id}:${projectLink.id}`, "1");
                      }
                    } catch { /* ignore */ }
                  }
                  setOpen(false);
                  navigate(`/trade/concierge?project=${projectLink.id}`);
                }}
                className="mb-2 flex w-full items-center justify-between gap-2 rounded-sm border border-accent/50 bg-accent/10 px-3 py-2 text-left text-xs text-foreground transition-colors hover:bg-accent/20"
              >
                <span className="min-w-0 truncate"><FrenchText text={"Continue curating for "} /><span className="font-medium">{projectLink.name}</span> <FrenchText text={" in Trade Concierge"} /></span>
                <span aria-hidden className="shrink-0 text-muted-foreground">→</span>
              </button>
            )}
            {lastRequestId && (
              <div className="mb-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(lastRequestId);
                      setReqIdCopied(true);
                      setTimeout(() => setReqIdCopied(false), 1400);
                    } catch { /* ignore */ }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-1.5 py-0.5 font-mono hover:bg-muted transition-colors"
                  title={frenchCopy("Copy request_id — paste into server logs to trace this run")}
                  aria-label={frenchTemplate("Copy request id __MA_VALUE_0__", [lastRequestId])}
                >
                  <span className="opacity-70"><FrenchText text={"id"} /></span>
                  <span className="tabular-nums">{lastRequestId.slice(0, 8)}</span>
                  {reqIdCopied ? <Check className="h-2.5 w-2.5 text-emerald-600" /> : <Copy className="h-2.5 w-2.5" />}
                </button>
                {lastInspectorCount > 0 && (
                  <span
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-1.5 py-0.5"
                    title={frenchTemplate("Inspector Agent ran __MA_VALUE_0__ time__MA_VALUE_1__ this turn", [lastInspectorCount, lastInspectorCount === 1 ? "" : "s"])}
                  >
                    <ShieldCheck className="h-2.5 w-2.5" />
                    <FrenchText text={"inspector×"} />{lastInspectorCount}
                  </span>
                )}
              </div>
            )}
            {attachments.length > 0 && (
              <div
                className={cn(
                  "flex flex-wrap gap-2 mb-2 transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                  attachmentsLaunching
                    ? "pointer-events-none -translate-y-4 opacity-0"
                    : "translate-y-0 opacity-100",
                )}
              >

                {attachments.map((a) => (
                  <div
                    key={a.id}
                    className={`flex items-center gap-2 rounded-lg border pl-1.5 pr-1 py-1 text-xs ${
                      a.role === "moodboard"
                        ? "border-accent/60 bg-accent/10"
                        : "border-border bg-muted/40"
                    }`}
                  >
                    {a.kind === "image" && a.previewUrl ? (
                      <img
                        src={a.previewUrl}
                        alt={a.name}
                        className="h-7 w-7 rounded object-cover"
                      />
                    ) : (
                      <div className="h-7 w-7 rounded bg-foreground/10 grid place-items-center">
                        <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex flex-col min-w-0">
                      <span className="font-body max-w-[140px] truncate text-foreground">{a.name}</span>
                      {a.role === "moodboard" && (
                        <span className="font-body text-[9px] uppercase tracking-[0.1em] text-accent">
                          <FrenchText text={"Mood board · Block 3"} /></span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachment(a.id)}
                      className="rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-foreground/10"
                      aria-label={frenchTemplate("Remove __MA_VALUE_0__", [a.name])}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {briefBuilderOpen && (
              <div
                data-brief-builder-canvas
                aria-hidden={briefBuilderClosing}
                className={cn(
                  "transition-[opacity,transform] duration-[450ms] ease-[cubic-bezier(0.25,1,0.5,1)] motion-reduce:transition-none",
                  briefBuilderClosing
                    ? "pointer-events-none translate-y-5 opacity-0"
                    : "translate-y-0 opacity-100 animate-[fade-in_700ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
                )}
              >
                <BriefBuilder
                  ref={briefBuilderRef}
                  value={briefDraft}
                  onChange={setBriefDraft}
                  onClose={closeBriefBuilder}
                  onSubmit={submitBriefFromBuilder}
                  onSubmittingChange={setBriefSubmitting}
                />
              </div>
            )}

            {showBriefPreview && (briefBuilderOpen ? briefDraft : input).trim() && (() => {
              const raw = (briefBuilderOpen ? briefDraft : input).trim();
              const blockRegex = /^Block\s+\d+.*$/gim;
              const headers: string[] = [];
              let m: RegExpExecArray | null;
              while ((m = blockRegex.exec(raw)) !== null) headers.push(m[0]);
              type Section = { header: string | null; body: string };
              const sections: Section[] = [];
              if (headers.length === 0) {
                sections.push({ header: null, body: raw });
              } else {
                const parts = raw.split(/^Block\s+\d+.*$/gim);
                const preface = parts.shift()?.trim();
                if (preface) sections.push({ header: null, body: preface });
                headers.forEach((h, i) => {
                  sections.push({ header: h.trim(), body: (parts[i] ?? "").trim() });
                });
              }
              const formattedText = sections
                .map((s) => {
                  const isBlock3 = !!s.header && /^Block\s+3\b/i.test(s.header);
                  const moodImages = isBlock3
                    ? attachments.filter((a) => a.role === "moodboard" && a.kind === "image")
                    : [];
                  let block = s.header ? `${s.header}\n${s.body}` : s.body;
                  if (moodImages.length) {
                    block += `\nMOOD BOARD REFERENCES: ${moodImages.map((m) => m.name).join(", ")}`;
                  }
                  return block;
                })
                .join("\n\n") +
                (attachments.length
                  ? "\n\nATTACHMENTS:\n" + attachments.map((a) => `- ${a.name}`).join("\n")
                  : "");
              return (
                <div className="mb-2 rounded-xl border border-accent/40 bg-muted/30 p-3 max-h-[45vh] overflow-y-auto">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-body text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                      <FrenchText text={"Brief preview"} /></span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(formattedText);
                            setPreviewCopied(true);
                            setTimeout(() => setPreviewCopied(false), 1400);
                          } catch { /* ignore */ }
                        }}
                        className="rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-foreground/10"
                        title={frenchCopy("Copy formatted brief")}
                        aria-label={frenchCopy("Copy formatted brief")}
                      >
                        {previewCopied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowBriefPreview(false)}
                        className="rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-foreground/10"
                        aria-label={frenchCopy("Close preview")}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {sections.map((s, i) => {
                      const isBlock3 = !!s.header && /^Block\s+3\b/i.test(s.header);
                      const moodImages = isBlock3
                        ? attachments.filter((a) => a.role === "moodboard" && a.kind === "image")
                        : [];
                      return (
                        <div key={i}>
                          {s.header && (
                            <div className="font-heading text-[12px] font-semibold text-accent mb-1">
                              {s.header}
                            </div>
                          )}
                          <pre className="whitespace-pre-wrap font-body text-[12px] leading-relaxed text-foreground">
                            {s.body}
                          </pre>
                          {moodImages.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {moodImages.map((m) => (
                                <img
                                  key={m.id}
                                  src={m.previewUrl || m.dataUrl}
                                  alt={m.name}
                                  className="h-14 w-14 rounded object-cover border border-accent/40"
                                  title={m.name}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {attachments.length > 0 && (
                    <div className="mt-3 pt-2 border-t border-border/60">
                      <div className="font-body text-[10px] uppercase tracking-[0.12em] text-muted-foreground mb-1">
                        <FrenchText text={"Attachments ("} />{attachments.length})
                      </div>
                      <ul className="font-body text-[11px] text-muted-foreground space-y-0.5">
                        {attachments.map((a) => (
                          <li key={a.id} className="truncate">• {a.name}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })()}
            </div>

            {/* Quick-action chips: visual entry points so designers know how to interact with Felix without reading the full welcome text. */}
            <div className={cn("flex flex-col items-stretch gap-2", (fullscreen || briefBuilderOpen) && "shrink-0")}>
              <Button
                type="button"
                variant="outline"
                onClick={() => moodInputRef.current?.click()}
                disabled={streaming || attachments.length >= MAX_ATTACHMENTS}
                className="h-11 w-full justify-center rounded-none border-border/70 bg-background/60 px-4 font-body text-xs uppercase tracking-wider hover:bg-muted/40"
                aria-label={frenchCopy("Upload mood board")}
                title={frenchCopy("Upload a mood board image to Block 3")}
               >
                <FrenchText text={"Upload Moodboard"} /></Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  openBriefBuilder(briefDraft || SPEC_BRIEF_TEMPLATE);
                }}
                disabled={streaming}
                 className="h-11 w-full justify-center rounded-none border-border/70 bg-background/60 px-4 font-body text-xs uppercase tracking-wider hover:bg-muted/40"
                aria-label={frenchCopy("Request custom quote")}
                title={frenchCopy("Open the Architectural Brief Builder for a custom quote")}
              >
                <FrenchText text={"Request Custom Quote"} /></Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => send("What are the current lead times for your pieces?")}
                 disabled={streaming}
                className="h-11 w-full justify-center rounded-none border-border/70 bg-background/60 px-4 font-body text-xs uppercase tracking-wider hover:bg-muted/40"
                aria-label={frenchCopy("Check lead times")}
                title={frenchTemplate("Ask __MA_VALUE_0__ about current lead times", [name])}
              >
                <FrenchText text={"Check Lead Times"} /></Button>
            </div>


            {/* Unified composer: one bordered field block — tall textarea on top,
                contextual helpers docked lower-left, send arrow lower-right. */}
            <div className={cn("flex flex-col rounded-xl border border-border bg-muted/50 transition-shadow focus-within:ring-1 focus-within:ring-accent", (fullscreen || briefBuilderOpen) && "shrink-0")}>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,application/pdf,.pdf"
                className="hidden"
                onChange={(e) => { void handleFilesPicked(e.target.files); }}

              />
              <input
                ref={moodInputRef}
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(e) => handleMoodBoardPicked(e.target.files)}
              />
              {briefBuilderOpen ? (
                <div
                  className={`m-2 flex items-center gap-2 rounded-lg border border-dashed px-3 py-2 font-body text-xs italic ${
                    briefValidation.valid
                      ? "border-accent/50 bg-accent/5 text-muted-foreground"
                      : "border-amber-500/40 bg-amber-500/[0.04] text-amber-700 dark:text-amber-400"
                  }`}
                  title={
                    briefValidation.valid
                      ? frenchCopy("Structured brief ready — press Send")
                      : frenchTemplate("Required fields missing: __MA_VALUE_0__", [briefValidation.missing.join(", ")])
                  }
                >
                  <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-foreground">
                    <span className={`h-1.5 w-1.5 rounded-full ${briefValidation.valid ? "bg-accent" : "bg-amber-500 animate-pulse"}`} />
                    <FrenchText text={"Brief Builder Open"} /></span>
                  <span className="truncate flex-1">
                    {briefValidation.valid
                      ? frenchCopy("Structured brief ready · press Send")
                      : frenchTemplate("Required: __MA_VALUE_0__", [briefValidation.missing.join(", ")])}
                  </span>
                  <button
                    type="button"
                    onClick={closeBriefBuilder}
                    className="shrink-0 rounded-full p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    aria-label={frenchCopy("Close Brief Builder")}
                    title={frenchCopy("Close Brief Builder")}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={composerPlaceholder}
                  rows={3}
                  className="min-h-[96px] w-full resize-none bg-transparent px-3.5 pt-3 pb-1 font-body text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-hidden"
                  disabled={streaming}
                />
              )}
              <div className="flex items-center gap-1.5 sm:gap-1 px-2 pb-2 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={streaming || attachments.length >= MAX_ATTACHMENTS}
                  className="h-11 w-11 sm:h-8 sm:w-8 shrink-0 rounded-full p-2.5 sm:p-2 text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-40 transition-colors"
                  aria-label={frenchCopy("Attach room plan, image or PDF")}
                  title={frenchCopy("Attach a room plan, photo or PDF")}
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moodInputRef.current?.click()}
                  disabled={streaming || attachments.length >= MAX_ATTACHMENTS}
                  className="h-11 w-11 sm:h-8 sm:w-8 shrink-0 rounded-full p-2.5 sm:p-2 text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-40 transition-colors"
                  aria-label={frenchCopy("Attach mood board images to Block 3")}
                  title={frenchCopy("Attach mood board (images bound to Block 3)")}
                >
                  <Palette className="h-4 w-4" />
                </button>
                {!briefBuilderOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      openBriefBuilder(briefDraft || SPEC_BRIEF_TEMPLATE);
                    }}
                    disabled={streaming}
                    className="h-11 w-11 sm:h-8 sm:w-8 shrink-0 rounded-full p-2.5 sm:p-2 text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-40 transition-colors"
                    aria-label={frenchCopy("Open Architectural Brief Builder")}
                    title={frenchCopy("Open Architectural Brief Builder")}
                  >
                    <LayoutList className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowBriefPreview((v) => !v)}
                  disabled={!input.trim()}
                  className={`h-11 w-11 sm:h-8 sm:w-8 shrink-0 rounded-full p-2.5 sm:p-2 disabled:opacity-40 transition-colors ${
                    showBriefPreview
                      ? "bg-accent/10 text-accent"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                  aria-label={showBriefPreview ? frenchCopy("Hide brief preview") : frenchCopy("Preview brief")}
                  aria-pressed={showBriefPreview}
                  title={showBriefPreview ? frenchCopy("Hide brief preview") : frenchCopy("Preview formatted brief before sending")}
                >
                  <Eye className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    // Validation interceptor: with the builder open and required
                    // fields missing, block the send and scroll/glow to the gap
                    // instead of silently swallowing the click.
                    if (briefBuilderOpen && !briefValidation.valid) {
                      briefBuilderRef.current?.focusFirstMissing();
                      return;
                    }
                    send();
                  }}
                  disabled={
                    (!(briefBuilderOpen ? briefDraft : input).trim() && attachments.length === 0) ||
                    streaming ||
                    briefSubmitting
                  }
                  className="ml-auto h-11 w-11 sm:h-9 sm:w-9 shrink-0 rounded-full bg-foreground text-background p-3 sm:p-2.5 disabled:opacity-40 hover:opacity-90 transition-opacity"
                  aria-label={briefBuilderOpen ? frenchCopy("Submit brief") : frenchCopy("Send")}
                  title={
                    briefBuilderOpen && briefValidation.valid
                      ? frenchCopy("Submit brief")
                      : briefBuilderOpen && !briefValidation.valid
                        ? frenchCopy("Complete required brief fields before sending")
                        : frenchCopy("Send")
                  }
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
            <p className={cn("font-body text-[10px] text-muted-foreground mt-1.5 text-center", (fullscreen || briefBuilderOpen) && "shrink-0")}>
              {copy.footer}
            </p>
          </div>
          </>)}
          {nextStepPanel !== null && !minimized && (() => {
            const config: Record<NextStepKind, { title: string; blurb: string; fields: { key: string; label: string; placeholder: string; type?: "textarea" }[]; basePrompt: string; displayLabel: string; useVisualContext?: boolean }> = {
              source: {
                title: "Source Similar Pieces",
                blurb: `Refine the retrieval brief before ${name} drafts the tearsheet.`,
                displayLabel: "Source Similar Pieces",
                useVisualContext: true,
                basePrompt: "Source similar pieces — propose a harmonised mixed-room tearsheet from the Maison Affluency Curation based on the uploaded moodboard's atmosphere, palette, materials, and forms. Do not restrict the edit to one product typology unless I explicitly ask for that typology.",
                fields: [
                  { key: "typology", label: "Focus typology (optional)", placeholder: "e.g. seating, lighting, case goods — leave blank for mixed room" },
                  { key: "palette", label: "Palette / material accents", placeholder: "e.g. warm oak, patinated brass, ivory bouclé" },
                  { key: "budget", label: "Budget cap per piece (optional)", placeholder: "e.g. up to €12,000" },
                  { key: "notes", label: "Additional brief", placeholder: `Anything else ${name} should weigh (mood, era, must-avoid)…`, type: "textarea" },
                ],
              },
              quote: {
                title: "Generate Custom Quote",
                blurb: `Give ${name} the specifics for the bespoke specification sheet.`,
                displayLabel: "Generate Custom Quote",
                basePrompt: "Generate a custom quote — draft a bespoke specification sheet based on the design concept you just detected (style, palette, typology tokens).",
                fields: [
                  { key: "piece", label: "Piece(s) to quote", placeholder: "e.g. Alexander Lamont Sirocco console — bespoke length" },
                  { key: "quantity", label: "Quantity", placeholder: "e.g. 2" },
                  { key: "finishes", label: "Preferred finishes", placeholder: "e.g. straw marquetry, aged bronze base" },
                  { key: "dimensions", label: "Target dimensions", placeholder: "e.g. L 2200 × D 420 × H 900 mm" },
                  { key: "notes", label: "Site / delivery notes", placeholder: "Ship-to city, deadline, install constraints…", type: "textarea" },
                ],
              },
              match: {
                title: "Match Finishes",
                blurb: `Anchor the shortlist to the reference you want ${name} to harmonise with.`,
                displayLabel: "Match Finishes",
                basePrompt: "Match finishes — shortlist textile and material references from the available_finishes of on-palette pieces in the Curation that complement this palette.",
                fields: [
                  { key: "reference", label: "Anchor piece or reference", placeholder: "e.g. Studio Van den Akker Winslow armchair" },
                  { key: "palette", label: "Palette to match", placeholder: "e.g. dune, oyster, aged brass" },
                  { key: "materials", label: "Preferred materials", placeholder: "e.g. bouclé, silk velvet, hand-loomed linen" },
                  { key: "notes", label: "Additional context", placeholder: "Room, lighting, adjacent finishes…", type: "textarea" },
                ],
              },
            };
            const cfg = config[nextStepPanel];
            const submit = () => {
              const detailLines = cfg.fields
                .map((f) => {
                  const v = (nextStepFields[f.key] || "").trim();
                  return v ? `- ${f.label}: ${v}` : "";
                })
                .filter(Boolean);
              // Hard constraints so typed inputs (typology, palette, budget)
              // actually filter retrieval and are not overridden by the
              // moodboard's default "mixed room" atmosphere.
              let hardConstraints = "";
              let dropVisualContext = false;
              if (nextStepPanel === "source") {
                const typology = (nextStepFields.typology || "").trim();
                const palette = (nextStepFields.palette || "").trim();
                const budget = (nextStepFields.budget || "").trim();
                const parts: string[] = [];
                if (typology) {
                  parts.push(`Restrict the tearsheet STRICTLY to the typology field the designer entered: "${typology}". Do NOT include any category outside that field or adjacent categories unless they are explicitly listed inside "${typology}". If a previously proposed tearsheet violated this, DISCARD it and propose a fresh tearsheet limited to the entered typologies.`);
                  dropVisualContext = true;
                }
                if (palette) parts.push(`Treat this as an ACCENT palette / material list, not three simultaneous requirements: ${palette}. A piece qualifies if it carries ANY of these accents (or a close tonal cousin) in its material, finish, or upholstery options — rank pieces carrying several of them highest. Do NOT reject a piece merely because it lacks one of the listed accents.`);
                if (budget) parts.push(`Respect the budget cap per piece: ${budget}.`);
                if (parts.length) {
                  hardConstraints = `\n[HARD CONSTRAINTS — these override the base prompt and any visual context above. Any prior tearsheet violating these must be replaced, not amended.]\n${parts.map((p) => `- ${p}`).join("\n")}`;
                }
              }
              const useVisual = cfg.useVisualContext && !dropVisualContext;
              const visualContext = useVisual ? getStoredVisualSourcingContext() : "";
              const prompt = [
                cfg.basePrompt,
                visualContext ? `\n[Latest upload visual sourcing context — atmosphere reference only; do NOT let it broaden the typology or palette below]\n${visualContext}` : "",
                detailLines.length ? `\n[Designer inputs]\n${detailLines.join("\n")}` : "",
                hardConstraints,
              ].join("").trim();
              // Show the validated inputs in the chat as the user's turn so the
              // designer sees exactly what Felix received (not just the CTA label).
              const displayText = detailLines.length
                ? `${cfg.displayLabel}\n${detailLines.join("\n")}`
                : cfg.displayLabel;
              setNextStepPanel(null);
              if (nextStepPanel === "source") pendingSourceOriginRef.current = true;
              void send(prompt, { displayText });
            };
            return (
              <div className="absolute inset-0 z-[20] flex bg-foreground/20 animate-fade-in" onClick={() => setNextStepPanel(null)}>
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="ml-auto h-full w-full sm:w-[360px] max-w-full bg-background border-l border-border shadow-xl flex flex-col animate-slide-in-right"
                >
                  <div className="px-5 pt-5 pb-3 border-b border-border/60 flex items-start justify-between gap-2 shrink-0">
                    <div>
                      <div className="font-display text-base text-foreground">{cfg.title}</div>
                      <p className="font-body text-xs text-muted-foreground mt-1 leading-relaxed">{cfg.blurb}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNextStepPanel(null)}
                      aria-label={frenchCopy("Close")}
                      className="shrink-0 rounded-full p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
                    {cfg.fields.map((f) => (
                      <div key={f.key} className="space-y-1.5">
                        <label className="font-body text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{f.label}</label>
                        {f.type === "textarea" ? (
                          <textarea
                            value={nextStepFields[f.key] || ""}
                            onChange={(e) => setNextStepFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                            placeholder={f.placeholder}
                            rows={3}
                            className="w-full rounded-md border border-border bg-background px-3 py-2 font-body text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-hidden focus:ring-1 focus:ring-foreground/30 resize-none"
                          />
                        ) : (
                          <input
                            type="text"
                            value={nextStepFields[f.key] || ""}
                            onChange={(e) => setNextStepFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                            placeholder={f.placeholder}
                            className="w-full rounded-md border border-border bg-background px-3 py-2 font-body text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-hidden focus:ring-1 focus:ring-foreground/30"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="px-5 py-3 border-t border-border/60 flex items-center justify-end gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setNextStepPanel(null)}
                      className="rounded-full border border-border/80 bg-background px-3.5 py-1.5 font-body text-xs text-foreground hover:bg-muted transition-colors"
                    >
                      <FrenchText text={"Cancel"} /></button>
                    <button
                      type="button"
                      onClick={submit}
                      className="rounded-full bg-foreground text-background px-3.5 py-1.5 font-body text-xs hover:bg-foreground/90 transition-colors"
                    >
                      <FrenchText text={"Send to "} />{name}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
          {/* Board drawer lives inside the panel so its blur is scoped to the chat. */}
          <ProjectBoardDrawer
            open={boardOpen}
            onClose={() => setBoardOpen(false)}
            items={boardItems}
            projectName={boardProjectName}
            onRemove={(id) => setBoardItems((prev) => prev.filter((p) => p.id !== id))}
            onReviewLog={() => {
              setBoardOpen(false);
              void sendRef.current?.(
                "Review the procurement log for my current project board and confirm the specification.",
                { displayText: "Review Procurement Log" },
              );
            }}
            onExportTearsheets={() => {
              setBoardOpen(false);
              void sendRef.current?.(
                `Generate the final PDF tearsheets for these board items: ${boardItems.map((i) => i.title).join(", ")}.`,
                { displayText: "Export Final PDF Tearsheets" },
              );
            }}
          />
        </div>
        </>
      )}
      <CnBriefViewingModal
        open={cnViewingOpen}
        onOpenChange={setCnViewingOpen}
        sessionId={typeof window !== "undefined" ? sessionStorage.getItem("cn_portal:session_id") : null}
        invitedName={typeof window !== "undefined" ? sessionStorage.getItem("cn_portal:invited_name") : null}
        messages={timeline.filter((t) => t.kind === "msg").map((t: any) => ({ role: t.role, content: t.content }))}
      />
      <Sheet open={threadsOpen} onOpenChange={setThreadsOpen}>
        <SheetContent side="left" className="w-[320px] sm:w-[360px] p-0 flex flex-col z-[10020]" aria-describedby={undefined}>
          <div className="sr-only"><h2><FrenchText text={"Past conversations"} /></h2></div>
          <div className="px-4 py-3 border-b border-border flex items-center justify-between shrink-0">
            <div className="font-display text-[11px] uppercase tracking-[0.15em] text-muted-foreground"><FrenchText text={"Conversations"} /></div>
            <button
              type="button"
              onClick={async () => { await createNewThread(); setThreadsOpen(false); }}
              className="inline-flex items-center gap-1.5 rounded-md bg-foreground text-background px-2.5 py-1 font-body text-[11px] hover:opacity-90"
              aria-label={frenchCopy("Start a new conversation")}
            >
              <Plus className="h-3.5 w-3.5" />
              <FrenchText text={"New"} /></button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <FelixQuoteSave onRestore={(cards) => { setTimeline(previous => [...previous.filter(entry => !(entry.kind === "proactive_tearsheet" && !entry.resolved)), ...cards.map(data => ({ kind: "proactive_tearsheet" as const, data }))]); setThreadsOpen(false); setOpen(true); setMinimized(false); }} />
            {threads.length === 0 && (
              <div className="p-4 font-body text-xs text-muted-foreground">
                <FrenchText text={"No past conversations yet."} /></div>
            )}
            <ul className="flex flex-col">
              {threads.map((t) => {
                const active = t.id === activeThreadId;
                const when = felixActivityTimestamp(t.last_active_at);
                const activity = t.id === activeThreadId && hydratedThreadId === t.id
                  ? felixThreadActivity(timeline) : t.activity;
                return (
                  <li key={t.id} className={cn("group flex items-center gap-2 px-3 py-2 border-b border-border/60 hover:bg-muted/40 transition-colors", active && "bg-muted/50")}>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => selectThread(t.id)}
                      className="flex-1 min-w-0 h-auto p-0 flex-col items-start whitespace-normal text-left hover:bg-transparent"
                    >
                      <div className="font-body text-[13px] text-foreground truncate max-w-full">{t.title || frenchCopy("New conversation")}</div>
                      <div className="font-body text-[11px] font-normal text-muted-foreground mt-0.5">
                        <FrenchText text={"Last active: "} />{when ? <time dateTime={t.last_active_at}>{when}</time> : frenchCopy("Not recorded")}
                      </div>
                      {activity && <div className="font-body text-[11px] font-normal text-muted-foreground mt-1 leading-relaxed">
                        {activity.userMessages} <FrenchText text={" user "} />{activity.userMessages === 1 ? frenchCopy("message") : frenchCopy("messages")} · {activity.felixMessages} <FrenchText text={" Felix "} />{activity.felixMessages === 1 ? frenchCopy("message") : frenchCopy("messages")}
                        <span className="block"><FrenchText text={"Felix includes automatic messages"} />{activity.savedCards > 0 ? frenchTemplate(" · __MA_VALUE_0__ saved __MA_VALUE_1__", [activity.savedCards, activity.savedCards === 1 ? frenchCopy("card") : frenchCopy("cards")]) : ""}</span>
                      </div>}
                    </Button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); if (confirm("Delete this conversation?")) void deleteThread(t.id); }}
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive p-1 rounded-md transition-all"
                      aria-label={frenchCopy("Delete conversation")}
                      title={frenchCopy("Delete conversation")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </SheetContent>
      </Sheet>
    </>

  );

}
