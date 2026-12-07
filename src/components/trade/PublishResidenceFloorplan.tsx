import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { listResidenceShellLayouts } from "@/lib/residenceShells.functions";
import { publishResidenceFloorplan } from "@/lib/residenceArchitecture.functions";
import { bakeAndUploadFilteredImage, renderFilterStyle, type RenderImageFilters } from "@/lib/renderImageFilters";

export default function PublishResidenceFloorplan({ url, filters }: { url: string; filters?: RenderImageFilters | undefined }) {
  const frenchCopy = useFrenchCopy();
  const [open, setOpen] = useState(false), [layoutId, setLayoutId] = useState("");
  const [busy, setBusy] = useState(false), [feedback, setFeedback] = useState("");
  const list = useServerFn(listResidenceShellLayouts), publish = useServerFn(publishResidenceFloorplan);
  const client = useQueryClient();
  const layouts = useQuery({ queryKey: ["residence-shell-layouts"], queryFn: () => list(), enabled: open, retry: false });
  return <>
    <Button variant="outline" className="h-auto min-h-10 whitespace-normal" onClick={() => { setFeedback(""); setOpen(true); }}><Send className="size-4 shrink-0" /><FrenchText text={"Publish as Residence 3D Floor Plan"} /></Button>
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}><DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogTitle><FrenchText text={"Publish Residence 3D Floor Plan"} /></DialogTitle><DialogDescription><FrenchText text={"Assign this plan to a residence."} /></DialogDescription>
      <img src={url} alt={frenchCopy("Residence 3D floor plan to publish")} className="aspect-video w-full object-contain" style={renderFilterStyle(filters)} />
      <Label htmlFor="publish-plan-layout"><FrenchText text={"Residence Layout"} /></Label><Select value={layoutId} disabled={busy} onValueChange={setLayoutId}><SelectTrigger id="publish-plan-layout"><SelectValue placeholder={frenchCopy("Select residence")} /></SelectTrigger><SelectContent>{layouts.data?.map(layout => <SelectItem key={layout.id} value={layout.id}>{layout.name}</SelectItem>)}</SelectContent></Select>
      {layouts.isError && <Button variant="outline" onClick={() => void layouts.refetch()}><FrenchText text={"Retry residences"} /></Button>}
      <Button disabled={busy || !layoutId} onClick={async () => {
        setBusy(true); setFeedback("");
        try {
          const floorplanUrl = await bakeAndUploadFilteredImage(url, filters);
          await publish({ data: { layoutId, floorplanUrl } });
          await Promise.all([client.invalidateQueries({ queryKey: ["residence-architecture"] }), client.invalidateQueries({ queryKey: ["viewing-room-renders"] })]);
          setFeedback(`Published to ${layouts.data?.find(layout => layout.id === layoutId)?.name ?? "this residence"}.`);
        } catch (error) { setFeedback(error instanceof Error ? error.message : "The floor plan couldn’t be published. Please retry."); }
        finally { setBusy(false); }
      }}><Send className="size-4" />{busy ? frenchCopy("Publishing…") : frenchCopy("Publish Floor Plan")}</Button>
      {feedback && <p role="status" className="text-sm">{feedback}</p>}
    </DialogContent></Dialog>
  </>;
}