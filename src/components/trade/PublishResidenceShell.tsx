import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listResidenceShellLayouts } from "@/lib/residenceShells.functions";
import { publishResidenceArchitecture } from "@/lib/residenceArchitecture.functions";
import { ensurePublicStorageImageUrl, renderFilterStyle, type RenderImageFilters } from "@/lib/renderImageFilters";
import type { RoomType } from "@/lib/roomZone";
import type { CameraSchematicData } from "@/lib/residenceCameraSchematic";

export default function PublishResidenceShell({ shellUrl, roomName, roomType, disabled, filters, prepareImages }: {
  shellUrl: string | null; roomName: string; roomType: RoomType; disabled: boolean;
  filters?: RenderImageFilters | undefined;
  prepareImages: () => Promise<{ shellUrl: string; schematicUrl: string; floorplanUrl: string; cameraSchematicData: CameraSchematicData }>;
}) {
  const frenchCopy = useFrenchCopy();
  const [open, setOpen] = useState(false), [layoutId, setLayoutId] = useState("");
  const [name, setName] = useState(roomName), [busy, setBusy] = useState(false), [feedback, setFeedback] = useState("");
  const list = useServerFn(listResidenceShellLayouts), publish = useServerFn(publishResidenceArchitecture);
  const client = useQueryClient();
  const layouts = useQuery({ queryKey: ["residence-shell-layouts"], queryFn: () => list(), enabled: open, retry: false });
  return <>
    <Button variant="outline" size="sm" className="h-auto min-h-9 whitespace-normal" disabled={disabled || !shellUrl} onClick={() => { setName(roomName); setFeedback(""); setOpen(true); }}><Send className="size-4 shrink-0" /><FrenchText text={"Publish Active Shell to Residence"} /></Button>
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}><DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogTitle><FrenchText text={"Publish Active Shell to Residence"} /></DialogTitle><DialogDescription><FrenchText text={"Empty room, camera schematic & 3D floor plan"} /></DialogDescription>
      {shellUrl && <img src={shellUrl} alt={frenchCopy("Active empty eye-level shell")} className="aspect-video w-full object-contain" style={renderFilterStyle(filters)} />}
      <Label htmlFor="publish-shell-layout"><FrenchText text={"Residence Layout"} /></Label><Select value={layoutId} disabled={busy} onValueChange={setLayoutId}><SelectTrigger id="publish-shell-layout"><SelectValue placeholder={frenchCopy("Select residence")} /></SelectTrigger><SelectContent>{layouts.data?.map(layout => <SelectItem key={layout.id} value={layout.id}>{layout.name}</SelectItem>)}</SelectContent></Select>
      <Label htmlFor="publish-shell-room"><FrenchText text={"Room Name"} /></Label><Input id="publish-shell-room" value={name} maxLength={120} disabled={busy} onChange={e => setName(e.target.value)} />
      {layouts.isError && <Button variant="outline" onClick={() => void layouts.refetch()}><FrenchText text={"Retry residences"} /></Button>}
      <Button disabled={busy || !layoutId || !name.trim() || !shellUrl} onClick={async () => {
        setBusy(true); setFeedback("");
        try {
          const images = await prepareImages();
          const [shellPublicUrl, schematicPublicUrl, floorplanPublicUrl, sourcePlanPublicUrl] = await Promise.all([
            ensurePublicStorageImageUrl(images.shellUrl, "axonometric/shells"),
            ensurePublicStorageImageUrl(images.schematicUrl, "axonometric/schematics"),
            ensurePublicStorageImageUrl(images.floorplanUrl, "axonometric/floorplans"),
            ensurePublicStorageImageUrl(images.cameraSchematicData.floorplanUrl, "axonometric/floorplans"),
          ]);
          await publish({ data: { layoutId, roomName: name.trim(), roomType, shellUrl: shellPublicUrl, schematicUrl: schematicPublicUrl, floorplanUrl: floorplanPublicUrl, cameraSchematicData: { ...images.cameraSchematicData, floorplanUrl: sourcePlanPublicUrl } } });
          await Promise.all([client.invalidateQueries({ queryKey: ["residence-architecture"] }), client.invalidateQueries({ queryKey: ["saved-residence-room"] }), client.invalidateQueries({ queryKey: ["matching-residence-rooms"] }), client.invalidateQueries({ queryKey: ["viewing-room-renders"] })]);
          setFeedback(`Published ${name.trim()} to ${layouts.data?.find(l => l.id === layoutId)?.name ?? "this residence"}.`);
        } catch (e) { setFeedback(e instanceof Error ? e.message : "The shell couldn’t be published. Please retry."); }
        finally { setBusy(false); }
      }}><Send className="size-4" />{busy ? frenchCopy("Publishing…") : frenchCopy("Publish All Three Visuals")}</Button>
      {feedback && <p role="status" className="text-sm">{feedback}</p>}
    </DialogContent></Dialog>
  </>;
}