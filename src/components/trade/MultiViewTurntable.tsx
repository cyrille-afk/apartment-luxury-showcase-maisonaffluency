import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Orbit, Download, Save, RotateCcw, CheckCircle2, AlertTriangle, MapPin, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { prepareAiRenderImages } from "@/lib/aiRenderImages";
import { prepareProductReferenceImages } from "@/lib/productReferenceImages";
import { uploadPrivateTradeAsset } from "@/lib/privateTradeUpload";
import { type RoomZone } from "@/lib/roomZone";
import { ROOM_MASTER_VIEWS, requireRoomTurntable, publishableRoomAngles, type AngleViolation } from "@/lib/roomTurntable";
import { listResidenceShellLayouts } from "@/lib/residenceShells.functions";
import { listResidenceRoomPackages, listMatchingResidenceRooms, saveResidenceRoom } from "@/lib/residenceRooms.functions";
import { validEyeLevelTarget, type EyeLevelTarget, type ProposalProduct } from "@/lib/proposalRenderDraft";
import { bakeAndUploadFilteredImage, renderFilterStyle, type RenderImageFilters } from "@/lib/renderImageFilters";
import EyeLevelPlacementShell from "./EyeLevelPlacementShell";
import { toast } from "@/hooks/use-toast";

type SideAngleResult = {
  label: string;
  azimuth: number;
  status: "checking" | "passed" | "rejected";
  url: string | null;
  attempts: number;
  rejectedAttempts: number;
  violations: AngleViolation[];
  summary: string;
};
type GeneratedRoom = { sideAngles: SideAngleResult[]; zone: RoomZone; pieces: ProposalProduct[]; shellUrl: string | null; masterUrl: string };
interface MultiViewTurntableProps {
  sourceImageUrl: string | null | undefined;
  triggerLabel?: string;
  initialZone?: RoomZone | null;
  pieces?: ProposalProduct[];
  shellUrl?: string | null;
  lockedRoomUrl?: string | null;
  masterFilters?: RenderImageFilters | undefined;
  shellFilters?: RenderImageFilters | undefined;
}

export function MultiViewTurntable({ sourceImageUrl, triggerLabel = "Multi-View", initialZone = null, pieces = [], shellUrl = null, lockedRoomUrl = null, masterFilters, shellFilters }: MultiViewTurntableProps) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const shellInputRef = useRef<HTMLInputElement>(null);
  const [open,setOpen] = useState(false);
  const [zone,setZone] = useState<RoomZone>(initialZone ?? { x: 30,y: 30,width: 40,height: 40,room_type: "living_room",room_name: "Living Room" });
  const [verified,setVerified] = useState(false);
  const [loading,setLoading] = useState(false),[publishing,setPublishing] = useState(false),[savingRoom,setSavingRoom] = useState(false),[uploadingShell,setUploadingShell] = useState(false);
  const [retryingLabel,setRetryingLabel] = useState<string|null>(null);
  const [result,setResult] = useState<GeneratedRoom|null>(null);
  const [editingPins,setEditingPins] = useState(false);
  const [feedback,setFeedback] = useState("");
  const [layoutId,setLayoutId] = useState(""),[packageId,setPackageId] = useState("");
  const [angles,setAngles] = useState<{ label: string; url: string }[]|null>(null);
  const [savedRoomId,setSavedRoomId] = useState("");
  const list = useServerFn(listResidenceShellLayouts),listPackages = useServerFn(listResidenceRoomPackages),matchRooms = useServerFn(listMatchingResidenceRooms),save = useServerFn(saveResidenceRoom);
  const layouts = useQuery({ queryKey: ["residence-shell-layouts"],queryFn: () => list(),enabled: open,retry: false });
  const packages = useQuery({ queryKey: ["residence-room-packages",layoutId],queryFn: () => listPackages({ data: { layoutId } }),enabled: open && !!layoutId,retry: false });
  const publicationPieces = result?.pieces.map(p => ({ product_id: p.product_id ?? p.id,product_name: p.product_name,brand_name: p.brand_name })) ?? [];
  const allPassed = !!result && result.sideAngles.length === 2 && result.sideAngles.every(a => a.status === "passed" && !!a.url);
  const matchingRooms = useQuery({ queryKey: ["matching-residence-rooms",result?.zone.room_name,publicationPieces],queryFn: () => matchRooms({ data: { roomName: result?.zone.room_name ?? "",pieces: publicationPieces } }),enabled: open && allPassed && publicationPieces.length > 0,retry: false });
  const savedRoom = matchingRooms.data?.find(room => room.id === savedRoomId);
  useEffect(() => {
    const onlyRoom = matchingRooms.data?.length === 1 ? matchingRooms.data[0] : undefined;
    setSavedRoomId(onlyRoom?.id ?? "");
    if (onlyRoom) { setLayoutId(onlyRoom.residence_layout_id);setPackageId(onlyRoom.furniture_package_id); }
  },[matchingRooms.data]);
  const busy = loading || publishing || savingRoom || uploadingShell || retryingLabel !== null;
  const views = ROOM_MASTER_VIEWS.map(v => ({ ...v }));
  const selected = pieces.filter(p => (!p.room_section || p.room_section === zone.room_name));
  const initialZoneKey = JSON.stringify(initialZone);
  useEffect(() => { if (initialZone) { setZone(initialZone); } setResult(null);setAngles(null);setFeedback("");setVerified(false);setEditingPins(false); },[sourceImageUrl,initialZoneKey,lockedRoomUrl]);
  const activeShellUrl = savedRoom?.shell_url ?? result?.shellUrl ?? shellUrl ?? null;
  const placedPinCount = result ? result.pieces.filter(p => validEyeLevelTarget(p.target)).length : 0;
  const roomSetupReady = Boolean(savedRoom || (activeShellUrl && result && result.pieces.length > 0 && placedPinCount === result.pieces.length));

  function updateResultPin(pieceId: string, target: EyeLevelTarget | null) {
    setResult(prev => prev ? { ...prev, pieces: prev.pieces.map(piece => { if (piece.id !== pieceId) return piece; const { target: _old, ...rest } = piece; return target ? { ...rest, target } : rest; }) } : prev);
  }

  async function uploadRoomShell(file: File | undefined) {
    if (!file || !user || busy) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 20 * 1024 * 1024) { setFeedback("Choose a JPEG, PNG or WebP room shell under 20 MB."); return; }
    setUploadingShell(true); setFeedback("");
    try {
      const ext = file.type === "image/jpeg" ? "jpg" : file.type === "image/webp" ? "webp" : "png";
      const url = await uploadPrivateTradeAsset(`axonometric-sources/${user.id}/shell-${crypto.randomUUID()}.${ext}`, file, file.type);
      setResult(prev => prev ? { ...prev, shellUrl: url } : prev);
      setEditingPins(true);
    } catch { setFeedback("The room shell couldn’t upload. Please retry."); }
    finally { setUploadingShell(false); if (shellInputRef.current) shellInputRef.current.value = ""; }
  }

  async function saveRoomSetup() {
    if (!result || !layoutId || !packageId || !activeShellUrl || busy) return;
    setSavingRoom(true); setFeedback("");
    try {
      const bakedShellUrl = activeShellUrl === shellUrl ? await bakeAndUploadFilteredImage(activeShellUrl, shellFilters) : activeShellUrl;
      await save({ data: { layoutId, packageId, roomName: result.zone.room_name, roomType: result.zone.room_type, shellUrl: bakedShellUrl, renderUrl: result.masterUrl, pieces: result.pieces.map(p => ({ product_id: p.product_id ?? p.id, product_name: p.product_name, brand_name: p.brand_name, ...(p.target ? { target: p.target } : {}), ...(p.selected_finishes ? { selected_finishes: p.selected_finishes } : {}), ...(p.material_override ? { material_override: p.material_override } : {}) })) } });
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["matching-residence-rooms"] }), queryClient.invalidateQueries({ queryKey: ["saved-residence-room"] })]);
      setEditingPins(false);
      setFeedback(`Saved ${result.zone.room_name} shell and ${result.pieces.length} persistent furniture pins.`);
    } catch(e) { setFeedback(e instanceof Error ? e.message : "The room shell and pins couldn’t be saved."); }
    finally { setSavingRoom(false); }
  }

  async function requestSideAngle(targetLabel: string, azimuth: number, baseBody: Record<string, unknown>): Promise<SideAngleResult> {
    const { data,error } = await supabase.functions.invoke("axonometric-generate",{ body: { ...baseBody,targetAngle: targetLabel } });
    if (error) throw error;
    if (data?.error && !data?.angle) throw new Error(data.error);
    const angle = data?.angle;
    if (!angle) throw new Error(`No verification result returned for ${targetLabel}.`);
    const url = angle.url || data?.storedUrl || data?.imageUrl || null;
    if (angle.passed && url) {
      return { label: targetLabel,azimuth,status: "passed",url,attempts: angle.attempts ?? 1,rejectedAttempts: angle.rejectedAttempts ?? 0,violations: [],summary: angle.summary ?? "" };
    }
    return {
      label: targetLabel,azimuth,status: "rejected",url: null,attempts: angle.attempts ?? 3,rejectedAttempts: angle.rejectedAttempts ?? 3,
      violations: Array.isArray(angle.violations) ? angle.violations : [{ code: "inspection_failed",message: data?.error || "Angle rejected by automated checks." }],
      summary: angle.summary ?? "",
    };
  }

  async function generate() {
    if (!sourceImageUrl || busy) return;
    setLoading(true);setFeedback("");
    try {
      requireRoomTurntable(zone,views,lockedRoomUrl,verified);
      if (!lockedRoomUrl) throw new Error("Generate and verify the Eye-Level Furniture Proposal first.");
      if (!selected.length) throw new Error("The master needs its placed catalogue references.");
      const [prepared, bakedMasterUrl] = await Promise.all([
        prepareProductReferenceImages(selected),
        bakeAndUploadFilteredImage(lockedRoomUrl, masterFilters),
      ]);
      const baseBody = await prepareAiRenderImages({ mode: "multi_view",imageUrl: bakedMasterUrl,lockedRoomUrl: bakedMasterUrl,masterVerified: verified,roomZone: zone,roomType: zone.room_type,views,qualityTier: "standard",placements: prepared.pieces,browserReferenceImages: true });
      const initialSide: SideAngleResult[] = ROOM_MASTER_VIEWS.slice(1).map(v => ({ label: v.label,azimuth: v.azimuth,status: "checking",url: null,attempts: 0,rejectedAttempts: 0,violations: [],summary: "" }));
      setResult({ sideAngles: initialSide,zone: { ...zone },pieces: selected.map(p => ({ ...p })),shellUrl,masterUrl: bakedMasterUrl });setAngles(null);setSavedRoomId("");
      const outcomes = await Promise.all(ROOM_MASTER_VIEWS.slice(1).map(v => requestSideAngle(v.label,v.azimuth,baseBody)));
      setResult({ sideAngles: outcomes,zone: { ...zone },pieces: selected.map(p => ({ ...p })),shellUrl,masterUrl: bakedMasterUrl });
      const rejected = outcomes.filter(o => o.status === "rejected");
      if (rejected.length) {
        const message = `${rejected.map(r => r.label).join(" and ")} failed automated checks after regeneration and cannot be published.`;
        setFeedback(message);toast({ title: frenchCopy("Angle rejected by automated checks"),description: message,variant: "destructive" });
      }
    } catch(e) { const message = e instanceof Error ? e.message : "Try again.";setFeedback(message);toast({ title: frenchCopy("Room generation stopped"),description: message,variant: "destructive" }); }
    finally { setLoading(false); }
  }

  async function retryAngle(targetLabel: string) {
    if (!result || busy) return;
    const target = ROOM_MASTER_VIEWS.slice(1).find(v => v.label === targetLabel);
    if (!target) return;
    setRetryingLabel(targetLabel);setFeedback("");setAngles(null);
    setResult(prev => prev ? { ...prev,sideAngles: prev.sideAngles.map(a => a.label === targetLabel ? { ...a,status: "checking",violations: [] } : a) } : prev);
    try {
      const prepared = await prepareProductReferenceImages(result.pieces);
      const baseBody = await prepareAiRenderImages({ mode: "multi_view",imageUrl: result.masterUrl,lockedRoomUrl: result.masterUrl,masterVerified: true,roomZone: result.zone,roomType: result.zone.room_type,views,qualityTier: "standard",placements: prepared.pieces,browserReferenceImages: true });
      const outcome = await requestSideAngle(target.label,target.azimuth,baseBody);
      setResult(prev => prev ? { ...prev,sideAngles: prev.sideAngles.map(a => a.label === targetLabel ? outcome : a) } : prev);
      if (outcome.status === "rejected") {
        const message = `${targetLabel} was rejected again after ${outcome.attempts} attempts.`;
        setFeedback(message);toast({ title: frenchCopy("Angle rejected"),description: message,variant: "destructive" });
      }
    } catch(e) {
      const message = e instanceof Error ? e.message : "Retry failed.";
      setResult(prev => prev ? { ...prev,sideAngles: prev.sideAngles.map(a => a.label === targetLabel ? { ...a,status: "rejected",violations: [{ code: "inspection_failed",message }] } : a) } : prev);
      setFeedback(message);
    } finally { setRetryingLabel(null); }
  }

  async function publish() {
    if (!result || !allPassed || !packageId || busy) return;
    setPublishing(true);setFeedback("");
    try {
      if (!result.pieces.length) throw new Error("Attach this room's package pieces before generating and publishing.");
      const gallery = angles ?? await publishableRoomAngles(result.sideAngles.map(a => ({ label: a.label,url: a.url,passed: a.status === "passed" })),result.masterUrl);setAngles(gallery);
      const bakedShellUrl = activeShellUrl && activeShellUrl === shellUrl ? await bakeAndUploadFilteredImage(activeShellUrl, shellFilters) : activeShellUrl;
      await save({ data: { layoutId: savedRoom?.residence_layout_id ?? layoutId,packageId: savedRoom?.furniture_package_id ?? packageId,roomName: result.zone.room_name,roomType: result.zone.room_type,...(savedRoom ? { savedRoomId: savedRoom.id,expectedSignature: savedRoom.selection_signature } : {}),shellUrl: bakedShellUrl,renderUrl: gallery[0]?.url ?? null,galleryViews: gallery,pieces: result.pieces.map(p => ({ product_id: p.product_id ?? p.id,product_name: p.product_name,brand_name: p.brand_name,...(p.target ? { target: p.target } : {}),...(p.selected_finishes ? { selected_finishes: p.selected_finishes } : {}),...(p.material_override ? { material_override: p.material_override } : {}) })) } });
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["matching-residence-rooms"] }), queryClient.invalidateQueries({ queryKey: ["saved-residence-room"] })]);
      setFeedback(`Published all three ${result.zone.room_name} angles to the Private Viewing Room.`);
    } catch(e) { setFeedback(e instanceof Error ? e.message : "The gallery could not be published."); }
    finally { setPublishing(false); }
  }
  async function download() {
    if (!result) return;
    const passed = result.sideAngles.filter(a => a.status === "passed" && a.url);
    if (!passed.length) return;
    try {
      for (const angle of passed) {
        const response = await fetch(angle.url!);if (!response.ok) throw new Error("Download failed.");
        const blobUrl = URL.createObjectURL(await response.blob());
        const a = document.createElement("a");a.href = blobUrl;a.download = `${result.zone.room_name}-${angle.azimuth < 0 ? "terrace-side" : "living-wall"}.png`;a.click();URL.revokeObjectURL(blobUrl);
      }
    } catch { setFeedback("The verified angles could not download. Please retry."); }
  }
  return <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}><DialogTrigger asChild><Button variant="outline" size="sm" disabled={!sourceImageUrl}><Orbit className="size-4" />{triggerLabel}</Button></DialogTrigger>
    <DialogContent className="max-w-4xl max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle><FrenchText text={"Multi-View Turntable"} /></DialogTitle></DialogHeader>
      <div className="space-y-5">
        <figure className="space-y-2">{lockedRoomUrl ? <img src={lockedRoomUrl} alt={frenchCopy("Master Eye-Level Furniture Proposal")} className="max-h-[50dvh] w-full object-contain" style={renderFilterStyle(masterFilters)} /> : <p role="status" className="text-sm text-muted-foreground"><FrenchText text={"Generate an Eye-Level Furniture Proposal for this room first."} /></p>}<figcaption className="text-sm"><FrenchText text={"01 · Master Perspective · "} />{zone.room_name}</figcaption></figure>
        <label className="flex items-center gap-3 text-sm"><Checkbox checked={verified} disabled={busy || !lockedRoomUrl} onCheckedChange={value => setVerified(value === true)} /><FrenchText text={"Master furniture count, console position and walls verified"} /></label>
        <fieldset className="space-y-2"><legend className="text-sm font-medium"><FrenchText text={"Locked catalogue references · "} />{selected.length}</legend><div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{pieces.map(p => <label key={p.id} className="flex min-w-0 items-center gap-3"><img src={p.image_url} alt={p.product_name} className="size-12 object-contain" /><span className="min-w-0 text-sm">{p.product_name}{p.room_section && p.room_section !== zone.room_name && <span className="block text-xs text-muted-foreground">{p.room_section} <FrenchText text={" · excluded from this room"} /></span>}</span></label>)}</div></fieldset>
        <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-muted-foreground">{zone.room_name} <FrenchText text={" · Master / −25° / +25° · Auto-checked"} /></span><Button onClick={() => void generate()} disabled={busy || !lockedRoomUrl || !verified || !selected.length}>{loading ? <Loader2 className="size-4 animate-spin" /> : <Orbit className="size-4" />}{loading ? frenchCopy("Generating & checking…") : frenchCopy("Generate 3 Room Angles")}</Button></div>
        {result && <>
          <div className="grid gap-4 sm:grid-cols-3">
            <figure className="space-y-1.5"><div className="aspect-[16/10] overflow-hidden bg-muted/20"><img src={result.masterUrl} alt={ROOM_MASTER_VIEWS[0].label} className="size-full object-contain" /></div><figcaption className="text-xs font-medium">{ROOM_MASTER_VIEWS[0].label}</figcaption><p className="text-xs text-muted-foreground"><FrenchText text={"Verified master (unchanged)"} /></p></figure>
            {result.sideAngles.map(angle => (
              <figure key={angle.label} className="space-y-1.5">
                <div className="flex aspect-[16/10] items-center justify-center overflow-hidden bg-muted/20 p-3 text-center">
                  {angle.status === "checking" && <span className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-4 animate-spin" /><FrenchText text={"Generating & checking…"} /></span>}
                  {angle.status === "passed" && angle.url && <img src={angle.url} alt={angle.label} className="size-full object-contain" />}
                  {angle.status === "rejected" && <div className="space-y-2 text-left text-xs text-destructive"><p className="flex items-center gap-1.5 font-medium"><AlertTriangle className="size-3.5 shrink-0" /><FrenchText text={"Rejected after "} />{angle.attempts} <FrenchText text={" attempts"} /></p><ul className="list-disc space-y-1 pl-4">{angle.violations.map((v, idx) => <li key={`${v.code}-${idx}`}>{v.message}</li>)}</ul></div>}
                </div>
                <figcaption className="text-xs font-medium">{angle.label}</figcaption>
                {angle.status === "passed" && <p className="flex items-center gap-1 text-xs text-muted-foreground"><CheckCircle2 className="size-3.5 shrink-0" />{angle.rejectedAttempts > 0 ? frenchTemplate("Passed on attempt __MA_VALUE_0__ (__MA_VALUE_1__ rejected)", [angle.attempts, angle.rejectedAttempts]) : frenchCopy("Passed checks")}</p>}
                {angle.status === "rejected" && <Button variant="outline" size="sm" disabled={busy} onClick={() => void retryAngle(angle.label)}><RotateCcw className="size-3.5" /><FrenchText text={"Retry angle"} /></Button>}
              </figure>
            ))}
          </div>
          {result.sideAngles.some(a => a.status === "passed") && <Button variant="outline" onClick={() => void download()}><Download className="size-4" /><FrenchText text={"Download verified angles"} /></Button>}
          <div className="space-y-3 border-t border-border pt-4"><Label><FrenchText text={"Publish "} />{result.zone.room_name}</Label>
            {!allPassed && <p role="status" className="text-sm text-muted-foreground"><FrenchText text={"All side angles must pass automated armchair, console and wall checks before publishing."} /></p>}
            {allPassed && matchingRooms.isFetching && <p className="text-sm text-muted-foreground"><FrenchText text={"Checking saved room packages…"} /></p>}
            {allPassed && !!matchingRooms.data?.length && <Select value={savedRoomId} disabled={busy} onValueChange={value => { setSavedRoomId(value);const room = matchingRooms.data?.find(r => r.id === value);if (room) { setLayoutId(room.residence_layout_id);setPackageId(room.furniture_package_id); } }}><SelectTrigger aria-label={frenchCopy("Matching saved room package")}><SelectValue placeholder={frenchCopy("Select matching saved room package")} /></SelectTrigger><SelectContent>{matchingRooms.data.map(room => <SelectItem key={room.id} value={room.id}>{room.residence_name} · {room.tier_name} · {room.room_name}</SelectItem>)}</SelectContent></Select>}
            {allPassed && savedRoom && <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><CheckCircle2 className="size-3.5 shrink-0" /><FrenchText text={"Saved room shell & "} />{savedRoom.pin_count} <FrenchText text={" persistent furniture pins ready."} /></p>}
            {allPassed && matchingRooms.isError && <Button variant="outline" onClick={() => void matchingRooms.refetch()}><FrenchText text={"Retry saved rooms"} /></Button>}
            {allPassed && !matchingRooms.isFetching && matchingRooms.data?.length === 0 && <div className="space-y-3 border border-border p-3">
              <p role="status" className="text-sm text-muted-foreground">{activeShellUrl ? frenchTemplate("Room shell ready · __MA_VALUE_0__ of __MA_VALUE_1__ furniture pins placed.", [placedPinCount, result.pieces.length]) : frenchCopy("Attach an empty eye-level room shell and place pins for all pieces to save and publish.")}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => shellInputRef.current?.click()}><Upload className="size-3.5" />{uploadingShell ? frenchCopy("Uploading shell…") : activeShellUrl ? frenchCopy("Replace Room Shell") : frenchCopy("Upload Room Shell")}</Button>
                <input ref={shellInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e => void uploadRoomShell(e.target.files?.[0])} />
                {activeShellUrl && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setEditingPins(v => !v)}><MapPin className="size-3.5" />{editingPins ? frenchCopy("Hide Furniture Pins") : frenchCopy("Place / Edit Furniture Pins")}</Button>}
              </div>
              {editingPins && activeShellUrl && <EyeLevelPlacementShell url={activeShellUrl} products={result.pieces} disabled={busy} onTarget={updateResultPin} />}
            </div>}
            <div className="grid gap-3 sm:grid-cols-2"><Select value={layoutId} disabled={busy || !allPassed || !!savedRoom} onValueChange={value => { setLayoutId(value);setPackageId(""); }}><SelectTrigger aria-label={frenchCopy("Residence")}><SelectValue placeholder={frenchCopy("Select residence")} /></SelectTrigger><SelectContent>{layouts.data?.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select><Select value={packageId} disabled={busy || !allPassed || !layoutId || !!savedRoom} onValueChange={setPackageId}><SelectTrigger aria-label={frenchCopy("Furniture package")}><SelectValue placeholder={frenchCopy("Select furniture package")} /></SelectTrigger><SelectContent>{packages.data?.map(p => <SelectItem key={p.id} value={p.id}>{p.tier_name}</SelectItem>)}</SelectContent></Select></div>{(layouts.isError || packages.isError) && <Button variant="outline" onClick={() => { void layouts.refetch();void packages.refetch(); }}><FrenchText text={"Retry residences"} /></Button>}
            <div className="flex flex-wrap gap-2">
              {allPassed && !savedRoom && !matchingRooms.isFetching && matchingRooms.data?.length === 0 && <Button type="button" variant="outline" disabled={busy || !packageId || !roomSetupReady} onClick={() => void saveRoomSetup()}>{savingRoom ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}{savingRoom ? frenchCopy("Saving room…") : frenchCopy("Save Room Shell & Pins")}</Button>}
              <Button disabled={busy || !allPassed || matchingRooms.isFetching || matchingRooms.isError || !packageId || !result.pieces.length || !roomSetupReady || (!!matchingRooms.data?.length && !savedRoom)} onClick={() => void publish()}>{publishing ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}{publishing ? frenchCopy("Publishing…") : savedRoom ? frenchCopy("Publish 3-Angle Room Gallery") : frenchCopy("Save Room & Publish 3-Angle Gallery")}</Button>
            </div></div></>}
        {feedback && <p role="status" className="text-sm">{feedback}</p>}
      </div>
    </DialogContent></Dialog>;
}
