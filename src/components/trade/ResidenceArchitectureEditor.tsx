import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listResidenceArchitecture, publishResidenceArchitecture } from "@/lib/residenceArchitecture.functions";
import { ensurePublicStorageImageUrl } from "@/lib/renderImageFilters";
import { ROOM_TYPES, type RoomType } from "@/lib/roomZone";
import CloudUpload from "./CloudUpload";
import PrivateTradeImage from "./PrivateTradeImage";

export default function ResidenceArchitectureEditor({ layoutId, projectId, disabled }: { layoutId: string; projectId: string; disabled: boolean }) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const list = useServerFn(listResidenceArchitecture), save = useServerFn(publishResidenceArchitecture);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["residence-architecture", layoutId], queryFn: () => list({ data: { layoutId } }), retry: false });
  const [name, setName] = useState("Living Room"), [type, setType] = useState<RoomType>("living_room");
  const [shell, setShell] = useState(""), [schematic, setSchematic] = useState("");
  const [busy, setBusy] = useState(false), [feedback, setFeedback] = useState("");
  return <section className="space-y-3 border-t border-border pt-4" aria-label={frenchCopy("Assigned empty room shells")}>
    <h3 className="font-display text-xl"><FrenchText text={"Assigned Empty Room Shells"} /></h3>
    <div className="flex flex-wrap gap-2">{query.data?.map(room => <Button key={room.room_name} type="button" variant="outline" size="sm" disabled={busy || disabled} onClick={() => { setName(room.room_name); setType(room.room_type as RoomType); setShell(room.shell_url); setSchematic(room.camera_schematic_url ?? ""); setFeedback(""); }}>{room.room_name}</Button>)}</div>
    {query.isError && <Button type="button" variant="outline" onClick={() => void query.refetch()}><FrenchText text={"Retry room assignments"} /></Button>}
    <Label htmlFor="assigned-room-name"><FrenchText text={"Room Name"} /></Label><Input id="assigned-room-name" value={name} disabled={busy || disabled} maxLength={120} onChange={e => setName(e.target.value)} />
    <Label htmlFor="assigned-room-type"><FrenchText text={"Room Type"} /></Label><Select value={type} disabled={busy || disabled} onValueChange={value => setType(value as RoomType)}><SelectTrigger id="assigned-room-type"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(ROOM_TYPES).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select>
    {shell && <PrivateTradeImage src={shell} alt={frenchTemplate("__MA_VALUE_0__ assigned empty shell", [name])} className="max-h-48 w-full object-contain" />}
    <CloudUpload folder={`viewing-room/${projectId}/shells`} accept="image/png,image/jpeg,image/webp" label="Upload / Swap Empty Shell" disabled={busy || disabled} onUpload={urls => setShell(urls[0] ?? "")} />
    <Label htmlFor="assigned-shell-url"><FrenchText text={"Empty shell image"} /></Label><Input id="assigned-shell-url" value={shell} disabled={busy || disabled} onChange={e => setShell(e.target.value)} />
    {schematic && <PrivateTradeImage src={schematic} alt={frenchTemplate("__MA_VALUE_0__ camera sightline schematic", [name])} className="max-h-40 w-full object-contain" />}
    <CloudUpload folder={`viewing-room/${projectId}/schematics`} accept="image/png,image/jpeg,image/webp" label="Upload Camera Schematic" disabled={busy || disabled} onUpload={urls => setSchematic(urls[0] ?? "")} />
    <Label htmlFor="assigned-schematic-url"><FrenchText text={"Camera schematic image"} /></Label><Input id="assigned-schematic-url" value={schematic} disabled={busy || disabled} onChange={e => setSchematic(e.target.value)} />
    <Button type="button" variant="outline" disabled={busy || disabled || !shell || !name.trim()} onClick={async () => {
      setBusy(true); setFeedback("");
      try {
        const shellUrl = await ensurePublicStorageImageUrl(shell, `viewing-room/${projectId}/shells`);
        const schematicUrl = schematic ? await ensurePublicStorageImageUrl(schematic, `viewing-room/${projectId}/schematics`) : null;
        await save({ data: { layoutId, roomName: name.trim(), roomType: type, shellUrl, schematicUrl } });
        await client.invalidateQueries({ queryKey: ["residence-architecture", layoutId] });
        setFeedback(`${name.trim()} assignment saved.`);
      } catch (e) { setFeedback(e instanceof Error ? e.message : "The room assignment couldn’t be saved."); }
      finally { setBusy(false); }
    }}><Save className="size-4" />{busy ? frenchCopy("Saving…") : frenchCopy("Save Room Assignment")}</Button>
    {feedback && <p role="status" className="text-sm">{feedback}</p>}
  </section>;
}