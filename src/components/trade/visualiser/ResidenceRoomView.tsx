import { useEffect,useRef,useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Image, Map, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select,SelectTrigger,SelectValue,SelectContent,SelectItem } from "@/components/ui/select";
import { generateResidenceVisualization } from "@/lib/viewingRoom.functions";
import { roomSelectionKey,type ResidenceRoom } from "@/lib/residenceRooms";
import type { VisualizationChoice } from "@/lib/residenceVisualization";
import { prepareProductReferenceImages } from "@/lib/productReferenceImages";
import type { ViewingRoomChoice,ViewingRoomSlot } from "@/lib/viewingRoom";

export default function ResidenceRoomView({ token,packageId,rooms,roomId,onRoom,choices,slots = [],selectedPieces = {},disabled }: { token: string;packageId: string;rooms: ResidenceRoom[];roomId: string;onRoom: (id: string) => void;choices: VisualizationChoice[];slots?: ViewingRoomSlot[];selectedPieces?: Record<string,ViewingRoomChoice>;disabled: boolean }) {
  const generate = useServerFn(generateResidenceVisualization);
  const [results,setResults] = useState<Record<string,{ url: string;signature: string }>>({});
  const [mobileView,setMobileView] = useState<"room" | "keyplan">("room");
  const viewStorageKey = `ma-residence-mobile-view-v1:${encodeURIComponent(token)}:${encodeURIComponent(packageId)}`;
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(viewStorageKey);
      setMobileView(saved === "keyplan" ? "keyplan" : "room");
    } catch { setMobileView("room"); }
  }, [viewStorageKey]);
  function selectMobileView(view: "room" | "keyplan") {
    setMobileView(view);
    try { window.localStorage.setItem(viewStorageKey, view); }
    catch { /* View switching remains available when browser storage is blocked. */ }
  }
  const [busy,setBusy] = useState(false),[error,setError] = useState("");
  const activeRequest = useRef(0);
  const room = rooms.find(r => r.id === roomId) ?? rooms[0];
  if (!room) return null;
  const signature = roomSelectionKey(choices,room.slot_ids);
  const result = results[room.id];
  const current = result?.signature === signature ? result.url : null;
  const allRooms = roomId === "all";
  async function update() {
    if (!room || busy) return;
    const request = ++activeRequest.current;
    setBusy(true);setError("");
    try {
      const activeSlots = slots.filter(slot => room.slot_ids.includes(slot.id));
      if (!activeSlots.length || activeSlots.length !== room.slot_ids.length) {
        throw new Error("The active room pieces couldn’t be matched. Reload the page and try again.");
      }
      const activePieces = activeSlots.map(slot => {
        const piece = selectedPieces[slot.id] ?? slot;
        return { slotId: slot.id,id: piece.id,product_name: piece.product_name,image_url: piece.image_url };
      });
      const prepared = await prepareProductReferenceImages(activePieces);
      const referenceImages = Object.fromEntries(prepared.pieces.map(piece => [piece.slotId,piece.reference_image_data]));
      const generated = await generate({ data: { token,packageId,shellUrl: room.shell_url,roomRenderId: room.id,choices,referenceImages } });
      if (activeRequest.current === request) {
        setResults(all => ({ ...all,[room.id]: { url: generated.url,signature } }));
        setMobileView("room");
      }
    }
    catch(e) { setError(e instanceof Error ? e.message : "The room view couldn’t be updated. Please retry."); }
    finally { if (activeRequest.current === request) setBusy(false); }
  }
  return <section aria-label="Residence room view" className="space-y-4 border-b border-border pb-6 pt-6">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:flex sm:flex-wrap sm:justify-between"><div className="col-span-2 min-w-0 space-y-2 sm:w-72"><label htmlFor="buyer-room" className="text-xs text-muted-foreground">Room</label><Select value={allRooms ? "all" : room.id} disabled={busy} onValueChange={id => { setError("");onRoom(id); }}><SelectTrigger id="buyer-room" className="min-h-12 min-w-0 font-display text-lg"><SelectValue /></SelectTrigger><SelectContent>{rooms.map(r => <SelectItem key={r.id} value={r.id}>{r.room_name}</SelectItem>)}<SelectItem value="all">Entire Collection</SelectItem></SelectContent></Select></div>
      {!allRooms && <Button className="col-span-2 min-h-11 w-full min-w-0 whitespace-normal sm:w-auto" variant="outline" disabled={busy || disabled || !room.slot_ids.length} onClick={() => void update()}><Wand2 className="size-4 shrink-0" />{busy ? "Updating Room View…" : result ? "Update Room View" : "Visualize My Selection"}</Button>}</div>
    {!allRooms && <div role="group" aria-label="Residence view" className="grid grid-cols-2 gap-1 border border-border p-1 lg:hidden">
      <Button variant={mobileView === "room" ? "default" : "ghost"} aria-pressed={mobileView === "room"} className="min-h-11 min-w-0" onClick={() => selectMobileView("room")}><Image className="size-4 shrink-0" />Room View</Button>
      <Button variant={mobileView === "keyplan" ? "default" : "ghost"} aria-pressed={mobileView === "keyplan"} className="min-h-11 min-w-0" onClick={() => selectMobileView("keyplan")}><Map className="size-4 shrink-0" />Keyplan</Button>
    </div>}
    {!allRooms && <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
      <figure className={`relative min-w-0 ${mobileView === "room" ? "block" : "hidden lg:block"}`}><img src={current ?? room.shell_url} alt={`${room.room_name}${current ? " — your selected furniture" : " — empty residence"}`} className="aspect-[16/9] max-h-[65dvh] w-full bg-muted/20 object-contain" /><figcaption className="mt-2 break-words text-sm text-muted-foreground">{current ? "Your selected furniture" : `Empty ${room.room_name.toLowerCase()}`}</figcaption></figure>
      <aside aria-label="Architectural Keyplan" className={`min-w-0 space-y-4 border border-border p-4 ${mobileView === "keyplan" ? "block" : "hidden lg:block"}`}>
        <h3 className="font-display text-xl">Architectural Keyplan</h3>
        <figure className="space-y-2">{room.rendered_floorplan_url ? <img src={room.rendered_floorplan_url} alt="Residence 3D rendered floor plan" className="aspect-[4/3] w-full object-contain" /> : <div className="flex aspect-[4/3] items-center justify-center bg-muted/20 text-sm text-muted-foreground">3D floor plan pending</div>}<figcaption className="text-xs text-muted-foreground">Residence Floor Plan</figcaption></figure>
        <figure className="space-y-2">{room.camera_schematic_url ? <img src={room.camera_schematic_url} alt={`${room.room_name} camera sightline schematic`} className="aspect-[4/3] w-full object-contain" /> : <div className="flex aspect-[4/3] items-center justify-center bg-muted/20 text-sm text-muted-foreground">Camera schematic pending</div>}<figcaption className="text-xs text-muted-foreground">{room.room_name} · CAMERA → VIEW DIRECTION</figcaption></figure>
      </aside>
    </div>}
    {!allRooms && !room.slot_ids.length && <p className="text-sm text-muted-foreground">Furniture placement for this room is awaiting approval.</p>}
    {busy && <p role="status" className="text-sm text-muted-foreground">Staging your selected room pieces…</p>}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </section>;
}