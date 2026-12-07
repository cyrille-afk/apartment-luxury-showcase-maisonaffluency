import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RotateCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listResidenceShellLayouts } from "@/lib/residenceShells.functions";
import { listResidenceRoomPackages, publishStagedRenderToPackage } from "@/lib/residenceRooms.functions";
import { bakeAndUploadFilteredImage, ensurePublicStorageImageUrl, renderFilterStyle, type RenderImageFilters } from "@/lib/renderImageFilters";
import { ROOM_TYPES, type RoomType } from "@/lib/roomZone";

export default function PublishStagedRender({
  renderUrl,
  shellUrl = null,
  defaultRoomName = "Living Room",
  defaultRoomType = "living_room",
  disabled = false,
  renderFilters,
  shellFilters,
}: {
  renderUrl: string | null;
  shellUrl?: string | null;
  defaultRoomName?: string;
  defaultRoomType?: RoomType;
  disabled?: boolean;
  renderFilters?: RenderImageFilters | undefined;
  shellFilters?: RenderImageFilters | undefined;
}) {
  const frenchCopy = useFrenchCopy();
  const [open, setOpen] = useState(false);
  const [layoutId, setLayoutId] = useState("");
  const [packageId, setPackageId] = useState("");
  const [roomName, setRoomName] = useState(defaultRoomName);
  const [roomType, setRoomType] = useState<RoomType>(defaultRoomType);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const queryClient = useQueryClient();
  const listLayouts = useServerFn(listResidenceShellLayouts);
  const listPackages = useServerFn(listResidenceRoomPackages);
  const publish = useServerFn(publishStagedRenderToPackage);
  const layouts = useQuery({ queryKey: ["residence-shell-layouts"], queryFn: () => listLayouts(), enabled: open, retry: false });
  const packages = useQuery({ queryKey: ["residence-room-packages", layoutId], queryFn: () => listPackages({ data: { layoutId } }), enabled: open && !!layoutId, retry: false });

  async function submit() {
    if (!renderUrl || !layoutId || !packageId || !roomName.trim()) return;
    setBusy(true);
    setFeedback("");
    try {
      const bakedRender = await bakeAndUploadFilteredImage(renderUrl, renderFilters);
      const publicRenderUrl = await ensurePublicStorageImageUrl(bakedRender, "axonometric/staged");
      let publicShellUrl: string | null = null;
      if (shellUrl) {
        const bakedShell = await bakeAndUploadFilteredImage(shellUrl, shellFilters);
        publicShellUrl = await ensurePublicStorageImageUrl(bakedShell, "axonometric/shells");
      }
      await publish({
        data: {
          layoutId,
          packageId,
          roomName: roomName.trim(),
          roomType,
          renderUrl: publicRenderUrl,
          ...(publicShellUrl ? { shellUrl: publicShellUrl } : {}),
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["viewing-room-renders"] }),
        queryClient.invalidateQueries({ queryKey: ["saved-residence-room"] }),
        queryClient.invalidateQueries({ queryKey: ["matching-residence-rooms"] }),
      ]);
      const layoutLabel = layouts.data?.find(l => l.id === layoutId)?.name ?? "this residence";
      const tierLabel = packages.data?.find(p => p.id === packageId)?.tier_name ?? "this package";
      setFeedback(`Published ${roomName.trim()} staged render to ${layoutLabel} · ${tierLabel}.`);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "The staged render couldn’t be published. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="h-auto min-h-9 whitespace-normal"
        disabled={disabled || !renderUrl}
        onClick={() => {
          setRoomName(defaultRoomName || "Living Room");
          setRoomType(defaultRoomType);
          setFeedback("");
          setOpen(true);
        }}
      >
        <Send className="size-4 shrink-0" /><FrenchText text={"Publish Staged Render to Package"} /></Button>
      <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogTitle><FrenchText text={"Publish Staged Render to Package"} /></DialogTitle>
          <DialogDescription><FrenchText text={"Shown immediately in the Private Viewing Room for this residence, tier, and room."} /></DialogDescription>
          {renderUrl && (
            <img src={renderUrl} alt={frenchCopy("Verified staged room render")} className="aspect-video w-full object-contain" style={renderFilterStyle(renderFilters)} />
          )}
          <Label htmlFor="publish-staged-layout"><FrenchText text={"Residence Layout"} /></Label>
          <Select value={layoutId} disabled={busy} onValueChange={value => { setLayoutId(value); setPackageId(""); }}>
            <SelectTrigger id="publish-staged-layout"><SelectValue placeholder={frenchCopy("Select residence")} /></SelectTrigger>
            <SelectContent>{layouts.data?.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
          </Select>
          <Label htmlFor="publish-staged-package"><FrenchText text={"Package Tier"} /></Label>
          <Select value={packageId} disabled={busy || !layoutId} onValueChange={setPackageId}>
            <SelectTrigger id="publish-staged-package"><SelectValue placeholder={packages.isFetching ? frenchCopy("Loading packages…") : frenchCopy("Select package tier")} /></SelectTrigger>
            <SelectContent>{packages.data?.map(p => <SelectItem key={p.id} value={p.id}>{p.tier_name}</SelectItem>)}</SelectContent>
          </Select>
          {layoutId && packages.data?.length === 0 && (
            <p className="text-sm text-muted-foreground"><FrenchText text={"No furniture packages are assigned to this residence."} /></p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="publish-staged-room"><FrenchText text={"Room"} /></Label>
              <Input id="publish-staged-room" value={roomName} maxLength={120} disabled={busy} onChange={e => setRoomName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="publish-staged-room-type"><FrenchText text={"Room Type"} /></Label>
              <Select value={roomType} disabled={busy} onValueChange={v => { const t = v as RoomType; setRoomType(t); setRoomName(ROOM_TYPES[t]); }}>
                <SelectTrigger id="publish-staged-room-type"><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(ROOM_TYPES).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          {(layouts.isError || packages.isError) && (
            <Button variant="outline" onClick={() => { void layouts.refetch(); if (layoutId) void packages.refetch(); }}>
              <RotateCw className="size-4" /><FrenchText text={"Retry"} /></Button>
          )}
          <Button disabled={busy || !layoutId || !packageId || !roomName.trim() || !renderUrl} onClick={() => void submit()}>
            <Send className="size-4" />{busy ? frenchCopy("Publishing…") : frenchCopy("Publish Staged Render to Package")}
          </Button>
          {feedback && <p role="status" className="text-sm">{feedback}</p>}
        </DialogContent>
      </Dialog>
    </>
  );
}