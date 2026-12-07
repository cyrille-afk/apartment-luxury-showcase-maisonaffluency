import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Save, RotateCw, FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog,DialogContent,DialogTitle,DialogDescription } from "@/components/ui/dialog";
import { Select,SelectTrigger,SelectValue,SelectContent,SelectItem } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { listResidenceShellLayouts } from "@/lib/residenceShells.functions";
import { getSavedResidenceRoom,listResidenceRoomPackages,saveResidenceRoom } from "@/lib/residenceRooms.functions";
import type { SavedRoomPinData } from "@/lib/residenceRooms";
import { requireEyeLevelTargets,type ProposalProduct } from "@/lib/proposalRenderDraft";
import type { RoomZone } from "@/lib/roomZone";
import { bakeAndUploadFilteredImage, renderFilterStyle, type RenderImageFilters } from "@/lib/renderImageFilters";

export type LoadedSavedRoom = SavedRoomPinData & { shellUrl: string; renderUrl: string | null };

export default function SaveResidenceRoom({ shellUrl,renderUrl,zone,pieces,disabled,onLoadSavedRoom,shellFilters,renderFilters }: { shellUrl: string|null;renderUrl: string|null;zone: RoomZone;pieces: ProposalProduct[];disabled: boolean;onLoadSavedRoom?: (saved: LoadedSavedRoom) => void;shellFilters?: RenderImageFilters | undefined;renderFilters?: RenderImageFilters | undefined }) {
  const frenchCopy = useFrenchCopy();
  const [open,setOpen] = useState(false),[layoutId,setLayoutId] = useState(""),[packageId,setPackageId] = useState(""),[view,setView] = useState("render"),[busy,setBusy] = useState(false),[feedback,setFeedback] = useState("");
  const queryClient = useQueryClient();
  const list = useServerFn(listResidenceShellLayouts),listPackages = useServerFn(listResidenceRoomPackages),loadSaved = useServerFn(getSavedResidenceRoom),save = useServerFn(saveResidenceRoom);
  const layouts = useQuery({ queryKey: ["residence-shell-layouts"],queryFn: () => list(),enabled: open,retry: false });
  const packages = useQuery({ queryKey: ["residence-room-packages",layoutId],queryFn: () => listPackages({ data: { layoutId } }),enabled: open && !!layoutId,retry: false });
  const savedRoom = useQuery({ queryKey: ["saved-residence-room",packageId,zone.room_name],queryFn: () => loadSaved({ data: { packageId, roomName: zone.room_name } }),enabled: open && !!packageId,retry: false });
  const savedPinCount = savedRoom.data ? savedRoom.data.slot_ids.filter(id => Boolean(savedRoom.data?.placement_targets[id])).length : 0;
  async function submit() {
    if (!shellUrl) return;
    setBusy(true);setFeedback("");
    try {
      requireEyeLevelTargets(pieces);
      const savedPieces = pieces.map(p => {
        if (!p.target) throw new Error("Assign every room piece a placement pin.");
        return { product_id: p.product_id ?? p.id,product_name: p.product_name,brand_name: p.brand_name,target: p.target,...(p.selected_finishes ? { selected_finishes: p.selected_finishes } : {}),...(p.material_override ? { material_override: p.material_override } : {}) };
      });
      const [bakedShellUrl, bakedRenderUrl] = await Promise.all([
        bakeAndUploadFilteredImage(shellUrl, shellFilters),
        view === "render" && renderUrl ? bakeAndUploadFilteredImage(renderUrl, renderFilters) : Promise.resolve(null),
      ]);
      await save({ data: { layoutId,packageId,roomName: zone.room_name,roomType: zone.room_type,shellUrl: bakedShellUrl,renderUrl: bakedRenderUrl,pieces: savedPieces } });
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["saved-residence-room"] }),queryClient.invalidateQueries({ queryKey: ["matching-residence-rooms"] })]);
      setFeedback(`${zone.room_name} shell and ${savedPieces.length} persistent pins saved to ${packages.data?.find(p => p.id === packageId)?.tier_name ?? "this package"}.`);
    } catch(e) { setFeedback(e instanceof Error ? e.message : "This room couldn’t be saved. Please retry."); }
    finally { setBusy(false); }
  }
  function loadIntoBuilder() {
    if (!savedRoom.data || !onLoadSavedRoom) return;
    onLoadSavedRoom({ shellUrl: savedRoom.data.shell_url, renderUrl: savedRoom.data.render_url, slot_ids: savedRoom.data.slot_ids, slot_products: savedRoom.data.slot_products, placement_targets: savedRoom.data.placement_targets });
    setFeedback(`Loaded saved ${zone.room_name} shell and ${savedPinCount} furniture pins.`);
    setOpen(false);
  }
  return <><Button size="sm" variant="outline" disabled={disabled || (!shellUrl && !onLoadSavedRoom) || !pieces.length} onClick={() => { setView(renderUrl ? "render" : "shell");setFeedback("");setOpen(true); }}><Save className="size-4" /><FrenchText text={"Save Room to Package"} /></Button>
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogTitle className="px-8"><FrenchText text={"Save "} />{zone.room_name}</DialogTitle><DialogDescription><FrenchText text={"Residence & collection"} /></DialogDescription>
      <Label htmlFor="room-save-layout"><FrenchText text={"Residence"} /></Label><Select value={layoutId} disabled={busy} onValueChange={value => { setLayoutId(value);setPackageId(""); }}><SelectTrigger id="room-save-layout"><SelectValue placeholder={frenchCopy("Select residence")} /></SelectTrigger><SelectContent>{layouts.data?.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select>
      <Label htmlFor="room-save-package"><FrenchText text={"Furniture package"} /></Label><Select value={packageId} disabled={busy || !layoutId} onValueChange={setPackageId}><SelectTrigger id="room-save-package"><SelectValue placeholder={packages.isFetching ? frenchCopy("Loading packages…") : frenchCopy("Select package")} /></SelectTrigger><SelectContent>{packages.data?.map(p => <SelectItem key={p.id} value={p.id}>{p.tier_name}</SelectItem>)}</SelectContent></Select>
      {layoutId && packages.data?.length === 0 && <p className="text-sm text-muted-foreground"><FrenchText text={"No furniture packages are assigned to this residence."} /></p>}
      {packageId && savedRoom.data && <div className="flex flex-wrap items-center justify-between gap-2 border-y border-border py-2 text-xs text-muted-foreground"><span><FrenchText text={"Saved shell & "} />{savedPinCount} <FrenchText text={" persistent pins on file"} /></span>{onLoadSavedRoom && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={loadIntoBuilder}><FolderOpen className="size-3.5" /><FrenchText text={"Load Saved Shell & Pins"} /></Button>}</div>}
      {packageId && !savedRoom.isFetching && savedRoom.data === null && <p className="text-xs text-muted-foreground"><FrenchText text={"No saved shell or furniture pins on file yet for this package."} /></p>}
      <Label htmlFor="room-save-view"><FrenchText text={"View to save"} /></Label><Select value={view} disabled={busy} onValueChange={setView}><SelectTrigger id="room-save-view"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="shell"><FrenchText text={"Empty Room Shell"} /></SelectItem>{renderUrl && <SelectItem value="render"><FrenchText text={"Staged Room View"} /></SelectItem>}</SelectContent></Select>
      {(view === "render" ? renderUrl : shellUrl) && <img src={(view === "render" ? renderUrl : shellUrl) ?? ""} alt={zone.room_name} className="aspect-video w-full object-contain" style={renderFilterStyle(view === "render" ? renderFilters : shellFilters)} />}
      <ul className="text-sm">{pieces.map((p,i) => <li key={p.id}><FrenchText text={"Pin "} />{i + 1}: {p.product_name} — {p.target ? `${p.target.x.toFixed(0)}%, ${p.target.y.toFixed(0)}%` : frenchCopy("pin missing")}</li>)}</ul>
      {(layouts.isError || packages.isError) && <Button variant="outline" onClick={() => { void layouts.refetch();if (layoutId) void packages.refetch(); }}><RotateCw className="size-4" /><FrenchText text={"Retry choices"} /></Button>}
      <Button disabled={busy || !packageId || !shellUrl || !pieces.length} onClick={() => void submit()}><Save className="size-4" />{busy ? frenchCopy("Saving…") : frenchCopy("Save Shell & Persistent Pins")}</Button>{feedback && <p role="status" className="text-sm">{feedback}</p>}
    </DialogContent></Dialog></>;
}