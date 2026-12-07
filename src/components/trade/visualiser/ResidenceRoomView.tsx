import { useFrenchCopy, useFrenchTemplate } from "@/components/FrenchText";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, Image, Map as MapIcon, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { generateResidenceVisualization, rerenderResidencePiece, updateResidenceRoomSurgicalDiff } from "@/lib/viewingRoom.functions";
import { roomSelectionKey, type ResidenceRoom } from "@/lib/residenceRooms";
import { diffRoomSelections, snapshotRoomChoices, type RoomSlotSnapshot } from "@/lib/residenceRoomDiff";
import { extractStageCardPiece, type VisualizationChoice } from "@/lib/residenceVisualization";
import { prepareAvailableReferenceImages } from "@/lib/productReferenceImages";
import type { ViewingRoomChoice, ViewingRoomSlot } from "@/lib/viewingRoom";
import { useResidenceMobileView } from "@/lib/useResidenceMobileView";
import ResidenceCameraSchematic from "./ResidenceCameraSchematic";
import { residenceSchematicMode } from "@/lib/residenceCameraSchematic";
import ResidenceRoomLightbox, { RoomExpandButton, RoomPinOverlay, type ResidenceRoomPin } from "./ResidenceRoomLightbox";
import ResidenceCuratedAlternativesDock from "./ResidenceCuratedAlternativesDock";
import { resolveRoomHotspotPins } from "@/lib/residenceRoomPins";

type RoomHotspots = NonNullable<ResidenceRoom["hotspots"]>;

export default function ResidenceRoomView({
  token,
  packageId,
  rooms,
  roomId,
  onRoom,
  choices,
  slots = [],
  selectedPieces = {},
  currency = "USD",
  slotAlternatives,
  loadingAlternatives = false,
  recommendationsUnavailable = false,
  onActivePinChange,
  onSwapPiece,
  onInspectPiece,
  disabled,
  onCustomize,
}: {
  token: string;
  packageId: string;
  rooms: ResidenceRoom[];
  roomId: string;
  onRoom: (id: string) => void;
  choices: VisualizationChoice[];
  slots?: ViewingRoomSlot[];
  selectedPieces?: Record<string, ViewingRoomChoice>;
  currency?: string;
  slotAlternatives?: ViewingRoomChoice[];
  loadingAlternatives?: boolean;
  recommendationsUnavailable?: boolean;
  onActivePinChange?: (slotId: string | null) => void;
  onSwapPiece?: (slot: ViewingRoomSlot, option: ViewingRoomChoice) => void;
  onInspectPiece?: (slot: ViewingRoomSlot, option: ViewingRoomChoice) => void;
  disabled: boolean;
  onCustomize?: () => void;
}) {
  const frenchCopy = useFrenchCopy();
  const frenchTemplate = useFrenchTemplate();
  const generate = useServerFn(generateResidenceVisualization);
  const rerenderPieceFn = useServerFn(rerenderResidencePiece);
  const surgicalDiffFn = useServerFn(updateResidenceRoomSurgicalDiff);
  const [results, setResults] = useState<Record<string, { url: string; signature: string; snapshot: Record<string, RoomSlotSnapshot>; hotspots: RoomHotspots }>>({});
  const { mobileView, selectMobileView, revealRoom } = useResidenceMobileView(token, packageId);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [rerenderingPinId, setRerenderingPinId] = useState<string | null>(null);
  const [rerenderError, setRerenderError] = useState("");
  const [inlineActivePin, setInlineActivePin] = useState<string | null>(null);
  const [activationRevision, setActivationRevision] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const activeRequest = useRef(0);
  const selectInlinePin = (id: string | null) => { setInlineActivePin(id); onActivePinChange?.(id); };
  const hoverInlinePin = (id: string, interaction: "hover" | "click" = "hover") => {
    if (interaction === "hover" && window.matchMedia("(hover: none)").matches) return;
    setActivationRevision(revision => revision + 1);
    selectInlinePin(id);
    window.__lovableEvents?.track?.("project.viewing_room_hotspot_activated", { interaction });
  };
  useEffect(() => { setInlineActivePin(null); onActivePinChange?.(null); }, [roomId]);
  useEffect(() => {
    if (!inlineActivePin) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector('[role="dialog"]')) return;
      selectInlinePin(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inlineActivePin]);
  const room = rooms.find(r => r.id === roomId) ?? rooms[0];
  if (!room) return null;
  const displayRoomName = frenchCopy(room.room_name);
  const cardSlots = slots;
  const signature = roomSelectionKey(choices, cardSlots.map(slot => slot.id));
  const defaultSnapshot = snapshotRoomChoices(cardSlots, {});
  const currentSnapshot = snapshotRoomChoices(cardSlots, selectedPieces);
  const result = results[room.id];
  const publishedRenderUrl = room.render_url ?? null;
  const current = result?.url ?? publishedRenderUrl;
  const baselineSnapshot = result?.snapshot ?? defaultSnapshot;
  const diff = current ? diffRoomSelections(baselineSnapshot, currentSnapshot) : { changed: [], unchangedNames: [] };
  const hasPendingChanges = Boolean(current && diff.changed.length > 0);
  const allRooms = roomId === "all";
  const showSchematic = residenceSchematicMode(room.camera_schematic_data, room.camera_schematic_url, [room.floorplan_url, room.rendered_floorplan_url]) !== null;
  const savedHotspots = room.hotspots && Object.keys(room.hotspots).length ? room.hotspots : room.placement_targets;
  const pins = resolveRoomHotspotPins(cardSlots, selectedPieces, result?.hotspots ?? savedHotspots, { allowEstimated: !current });
  const activeSlot = inlineActivePin ? cardSlots.find(slot => slot.id === inlineActivePin) ?? null : null;
  const activePinData = activeSlot ? pins.find(pin => pin.id === activeSlot.id) ?? null : null;
  const activeDockAlternatives = activeSlot ? (slotAlternatives ?? activeSlot.alternatives) : [];
  async function update() {
    if (!room || busy) return;
    if (current) {
      if (!diff.changed.length) {
        setError("");
        setNotice(frenchCopy("Room view already matches your current selection. Swap a piece or change a finish to update."));
        return;
      }
      const request = ++activeRequest.current;
      setBusy(true); setError(""); setNotice(""); setRerenderError(""); selectInlinePin(null);
      try {
        const changedSlotIds = new Set(diff.changed.map(item => item.slot_id));
        const changedCards = diff.changed.flatMap(item => {
          const slot = cardSlots.find(s => s.id === item.slot_id);
          if (!slot) return [];
          return [{ item, slot, card: extractStageCardPiece(slot, selectedPieces[slot.id] ?? slot) }];
        });
        if (!changedCards.length) throw new Error(frenchCopy("The modified piece couldn’t be found in this collection."));
        const prepared = await prepareAvailableReferenceImages(changedCards.map(entry => entry.card));
        const readyBySlot = new Map(prepared.pieces.map(piece => [piece.slot_id, piece]));
        const changes = changedCards.map(({ item, slot, card }) => {
          const ready = readyBySlot.get(card.slot_id);
          if (!ready && !card.studio_image_url?.startsWith("https://")) {
            throw new Error(frenchTemplate("__MA_VALUE_0__: studio photo could not be prepared.", [card.product_name]));
          }
          const { image_url: _image, ...targetPiece } = ready ?? card;
          const pin = pins.find(p => p.id === slot.id);
          return {
            targetPiece,
            previousProductName: item.previousProductName,
            changeKind: item.changeKind,
            pin: pin ? { x: pin.x, y: pin.y } : { x: 50, y: 65 },
          };
        });
        const unchangedPieces = cardSlots
          .filter(slot => !changedSlotIds.has(slot.id))
          .map(slot => {
            const piece = selectedPieces[slot.id] ?? slot;
            return { slot_id: slot.id, product_name: piece.product_name, brand_name: piece.brand_name ?? "", dimensions: piece.dimensions, category: piece.category, subcategory: piece.subcategory, quantity: piece.quantity ?? slot.quantity ?? 1 };
          });
        const updated = await surgicalDiffFn({
          data: {
            token,
            packageId,
            roomRenderId: room.id,
            currentRenderUrl: current,
            changes,
            unchangedPieces,
          },
        });
        if (activeRequest.current === request) {
          setResults(all => ({ ...all, [room.id]: { url: updated.url, signature, snapshot: currentSnapshot, hotspots: updated.hotspots } }));
          setNotice(frenchTemplate("Updated only __MA_VALUE_0__ while keeping the rest of the room untouched.", [changes.map(c => c.targetPiece.product_name).join(", ")]));
          revealRoom();
        }
      } catch (e) {
        if (activeRequest.current === request) {
          setError(e instanceof Error ? frenchCopy(e.message) : frenchCopy("The room view couldn’t be updated. Please retry."));
        }
      } finally {
        if (activeRequest.current === request) setBusy(false);
      }
      return;
    }
    const request = ++activeRequest.current;
    setBusy(true); setError(""); setNotice(""); setRerenderError(""); selectInlinePin(null);
    try {
      if (!cardSlots.length) throw new Error(frenchCopy("This collection has no pieces to stage yet."));
      const cards = cardSlots.map(slot => extractStageCardPiece(slot, selectedPieces[slot.id] ?? slot));
      const prepared = await prepareAvailableReferenceImages(cards);
      const readyBySlot = new Map(prepared.pieces.map(piece => [piece.slot_id, piece]));
      // Keep cards with a valid HTTPS studio photo even if browser CORS blocked encoding so the server can fetch them.
      const activePieces = cards.flatMap(card => {
        const ready = readyBySlot.get(card.slot_id);
        if (ready) { const { image_url: _image, ...piece } = ready; return [piece]; }
        if (card.studio_image_url?.startsWith("https://")) { const { image_url: _image, ...piece } = card; return [piece]; }
        return [];
      });
      if (!prepared.pieces.length && !activePieces.length) throw new Error(frenchCopy("None of the active room pieces have a loadable studio photo to visualize."));
      const dropped = cards.filter(card => !activePieces.some(piece => piece.slot_id === card.slot_id)).map(card => card.product_name);
      const generated = await generate({ data: { token, packageId, shellUrl: room.shell_url, roomRenderId: room.id, choices, activePieces } });
      if (activeRequest.current === request) {
        setResults(all => ({ ...all, [room.id]: { url: generated.url, signature, snapshot: currentSnapshot, hotspots: generated.hotspots } }));
        const skippedNames = dropped.length ? dropped : prepared.skipped.filter(name => !activePieces.some(piece => piece.product_name === name));
        if (skippedNames.length) setNotice(frenchTemplate("Staged without __MA_VALUE_0__ — photo could not be loaded.", [skippedNames.join(", ")]));
        revealRoom();
      }
    }
    catch (e) { setError(e instanceof Error ? frenchCopy(e.message) : frenchCopy("The room view couldn’t be updated. Please retry.")); }
    finally { if (activeRequest.current === request) setBusy(false); }
  }
  async function rerenderSinglePiece(pin: ResidenceRoomPin) {
    if (!room || !current || busy || rerenderingPinId) return;
    const slot = cardSlots.find(s => s.id === pin.id);
    if (!slot) { setRerenderError(frenchCopy("This piece is no longer in the active room.")); return; }
    const request = ++activeRequest.current;
    setRerenderingPinId(pin.id); setRerenderError(""); setNotice("");
    try {
      const piece = selectedPieces[slot.id] ?? slot;
      const card = extractStageCardPiece(slot, piece);
      const prepared = await prepareAvailableReferenceImages([card]);
      const ready = prepared.pieces[0];
      if (!ready && !card.studio_image_url?.startsWith("https://")) throw new Error(frenchTemplate("__MA_VALUE_0__: studio photo could not be prepared.", [card.product_name]));
      const { image_url: _image, ...targetPiece } = ready ?? card;
      const otherPieces = cardSlots
        .filter(other => other.id !== slot.id)
        .map(other => {
          const active = selectedPieces[other.id] ?? other;
            return { slot_id: other.id, product_name: active.product_name, brand_name: active.brand_name ?? "", dimensions: active.dimensions, category: active.category, subcategory: active.subcategory, quantity: active.quantity ?? other.quantity ?? 1 };
        });
      const updated = await rerenderPieceFn({
        data: {
          token,
          packageId,
          roomRenderId: room.id,
          currentRenderUrl: current,
          targetPiece,
          pin: { x: pin.x, y: pin.y },
          otherPieces,
        },
      });
      if (activeRequest.current === request) {
        setResults(all => ({ ...all, [room.id]: { url: updated.url, signature, snapshot: currentSnapshot, hotspots: updated.hotspots } }));
        setNotice(frenchTemplate("Re-rendered __MA_VALUE_0__ with its exact catalog reference.", [card.product_name]));
        selectInlinePin(null);
      }
    } catch (e) {
      if (activeRequest.current === request) {
        setRerenderError(e instanceof Error ? frenchCopy(e.message) : frenchTemplate("Couldn’t re-render __MA_VALUE_0__. Please retry.", [pin.productName]));
      }
    } finally {
      if (activeRequest.current === request) setRerenderingPinId(null);
    }
  }
  return <section aria-label={frenchCopy("Residence room view")} className="space-y-3 border-b border-border pb-3 pt-2">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:flex sm:flex-wrap sm:justify-between"><div className="col-span-2 min-w-0 space-y-2 sm:w-72"><label htmlFor="buyer-room" className="text-xs text-muted-foreground">{frenchCopy("Room")}</label><Select value={allRooms ? "all" : room.id} disabled={busy} onValueChange={id => { setError(""); onRoom(id); }}><SelectTrigger id="buyer-room" className="min-h-12 min-w-0 font-display text-lg"><SelectValue /></SelectTrigger><SelectContent>{rooms.map(r => <SelectItem key={r.id} value={r.id}>{frenchCopy(r.room_name)}</SelectItem>)}<SelectItem value="all">{frenchCopy("Entire Collection")}</SelectItem></SelectContent></Select></div>
      {!allRooms && <div role="group" aria-label={frenchCopy("Residence view")} className="col-span-2 order-2 grid grid-cols-2 gap-1 border border-border p-1 sm:order-3 sm:basis-full lg:hidden">
        <Button variant={mobileView === "keyplan" ? "default" : "ghost"} aria-pressed={mobileView === "keyplan"} className="min-h-11 min-w-0" onClick={() => selectMobileView("keyplan")}><MapIcon className="size-4 shrink-0" />{frenchCopy("Keyplan")}</Button>
        <Button variant={mobileView === "room" ? "default" : "ghost"} aria-pressed={mobileView === "room"} className="min-h-11 min-w-0" onClick={() => selectMobileView("room")}><Image className="size-4 shrink-0" />{frenchCopy("Room View")}</Button>
      </div>}
    </div>
    {!allRooms && <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
      <figure className={`relative flex aspect-video max-h-[46vh] min-w-0 items-center justify-center bg-muted/20 lg:max-h-[clamp(10rem,calc(100vh-36rem),46vh)] ${mobileView === "room" ? "flex" : "hidden lg:flex"}`}>
        <div className="relative aspect-video h-full max-w-full">
          <Button variant="ghost" aria-label={frenchTemplate("Tap to expand __MA_VALUE_0__", [displayRoomName])} onClick={() => setExpanded(true)} className="h-full w-full cursor-zoom-in rounded-none p-0 hover:bg-transparent">
            <img src={current ?? room.shell_url} alt={frenchTemplate(current ? "__MA_VALUE_0__ — your selected furniture" : "__MA_VALUE_0__ — empty residence", [displayRoomName])} className="h-full w-full object-contain" />
          </Button>
          {current && <RoomPinOverlay pins={pins} activePin={inlineActivePin} onSelectPin={id => { if (id && id !== inlineActivePin) hoverInlinePin(id, "click"); else selectInlinePin(id); }} onHoverPin={hoverInlinePin} staged showPopover={false} onRerenderPiece={rerenderSinglePiece} rerenderingPinId={rerenderingPinId} disabled={busy || disabled} compact />}
        </div>
        <RoomExpandButton onClick={() => setExpanded(true)} />
      </figure>
      {activeSlot ? (
        <ResidenceCuratedAlternativesDock
          key={activeSlot.id}
          slot={activeSlot}
          selectedPiece={selectedPieces[activeSlot.id] ?? activeSlot}
          alternatives={activeDockAlternatives}
          activationRevision={activationRevision}
          currency={currency}
          loading={loadingAlternatives}
          recommendationsUnavailable={recommendationsUnavailable}
          disabled={busy || disabled}
          pin={activePinData}
          staged={Boolean(current)}
          rerendering={rerenderingPinId === activeSlot.id}
          onRerenderPiece={rerenderSinglePiece}
          onSwapPiece={onSwapPiece}
          onInspectPiece={onInspectPiece}
          onClose={() => selectInlinePin(null)}
          className="max-h-[26rem] lg:h-full lg:max-h-[clamp(10rem,calc(100vh-36rem),46vh)]"
        />
      ) : (
        <aside aria-label={frenchCopy("Architectural Keyplan")} className={`min-w-0 space-y-3 border border-border p-3 lg:grid lg:max-h-[clamp(10rem,calc(100vh-36rem),46vh)] ${showSchematic ? "lg:grid-rows-[auto_minmax(0,1fr)_minmax(0,1fr)]" : "lg:grid-rows-[auto_minmax(0,1fr)]"} lg:space-y-0 lg:gap-2 ${mobileView === "keyplan" ? "block" : "hidden lg:block"}`}>
          <h3 className="font-display text-xl">{frenchCopy("Architectural Keyplan")}</h3>
          <figure className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto] gap-1">{room.rendered_floorplan_url ? <img src={room.rendered_floorplan_url} alt={frenchCopy("Residence 3D rendered floor plan")} className="aspect-[4/3] w-full object-contain lg:h-full lg:min-h-0" /> : <div className="flex aspect-[4/3] items-center justify-center bg-muted/20 text-sm text-muted-foreground lg:aspect-auto">{frenchCopy("3D floor plan pending")}</div>}<figcaption className="text-xs text-muted-foreground">{frenchCopy("Residence Floor Plan")}</figcaption></figure>
          {showSchematic && <figure className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto] gap-1"><ResidenceCameraSchematic data={room.camera_schematic_data} schematicUrl={room.camera_schematic_url} floorplanUrl={room.floorplan_url || room.rendered_floorplan_url} roomName={displayRoomName} /><figcaption className="text-xs text-muted-foreground">{frenchTemplate("__MA_VALUE_0__ · CAMERA → VIEW DIRECTION", [displayRoomName])}</figcaption></figure>}
        </aside>
      )}
    </div>}
    {!allRooms && <ResidenceRoomLightbox open={expanded} onOpenChange={setExpanded} imageUrl={current ?? room.shell_url} roomName={displayRoomName} staged={Boolean(current)} pins={pins} onRerenderPiece={rerenderSinglePiece} rerenderingPinId={rerenderingPinId} rerenderError={rerenderError} disabled={busy || disabled} />}
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-2">
      {!allRooms && <p className="break-words text-sm text-muted-foreground">{hasPendingChanges ? frenchTemplate("Updated __MA_VALUE_0__ — click Update Room View", [diff.changed.map(c => c.currentProductName).join(", ")]) : result ? frenchCopy("Your selected furniture") : publishedRenderUrl ? frenchCopy("Verified residence visualization") : frenchTemplate("Empty __MA_VALUE_0__", [displayRoomName.toLowerCase()])}</p>}
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-2">{onCustomize && <Button variant="link" className="h-auto px-0 text-xs" onClick={onCustomize}>{frenchCopy("Customize Pieces")}<ArrowDown className="size-3.5" /></Button>}{!allRooms && <Button className="min-h-11 min-w-0 whitespace-normal" variant={hasPendingChanges ? "default" : "outline"} disabled={busy || disabled || !cardSlots.length} onClick={() => void update()}><Wand2 className="size-4 shrink-0" />{busy ? frenchCopy("Updating Room View…") : current ? frenchCopy("Update Room View") : frenchCopy("Visualize My Selection")}</Button>}</div>
    </div>
    {(busy || Boolean(rerenderingPinId)) && <p role="status" className="text-sm text-muted-foreground">{rerenderingPinId ? frenchCopy("Re-rendering exact catalog piece while keeping the rest of the room untouched…") : current ? frenchCopy("Updating only the modified piece while keeping the rest of the room identical…") : frenchCopy("Staging your selected room pieces…")}</p>}{notice && !busy && !rerenderingPinId && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}{(error || rerenderError) && !busy && !rerenderingPinId && <p role="alert" className="text-sm text-destructive">{error || rerenderError}</p>}
  </section>;
}
