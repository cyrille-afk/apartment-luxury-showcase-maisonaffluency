import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { DotCircleLoader, PageLoader } from "@/components/ui/dot-circle-loader";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "@/lib/router-compat";
import { Upload, Loader2, FileBox, AlertTriangle, CheckCircle2, XCircle, Info, Box } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useStudio } from "@/hooks/useStudio";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";

type CadDoc = {
  id: string;
  file_name: string;
  format: string;
  status: "pending" | "parsing" | "ready" | "failed" | "unsupported";
  error: string | null;
  parsed_geometry: any;
  created_at: string;
};

type Room = {
  label: string | null;
  bbox_mm: { w: number; d: number; h: number };
  area_m2: number;
  polygon: Array<[number, number]>;
};

type FitResult = {
  ok: boolean;
  verdict: "pass" | "warn" | "fail" | "unknown";
  reasons: Array<{ code: string; severity: string; message: string }>;
  room: Room;
  product: { id: string; cad_asset_id?: string | null; bbox_mm: { w: number; d: number; h: number } | null; source: string };
  clearance_mm: number;
};

type ProductCadAsset = {
  id: string;
  variant_label: string | null;
  file_url: string;
  file_format: string;
  file_size_bytes: number | null;
  version: string | null;
};

type ProductCadGeometry = {
  cad_asset_id: string;
  status: "pending" | "parsing" | "ready" | "failed" | "unsupported";
  bbox_mm: { w: number; d: number; h: number } | null;
  error: string | null;
};

const ACCEPTED = ".dxf,.dwg,.obj,.fbx,.skp,.step,.iges,.3ds,.rfa";
const PRODUCT_CAD_FORMATS = ["dwg", "fbx", "obj", "skp"];

export default function TradeSpatialFit() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user, loading: authLoading } = useAuth();
  const { currentStudio } = useStudio();
  const [params] = useSearchParams();
  const [docs, setDocs] = useState<CadDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [productId, setProductId] = useState<string>(params.get("product_id") || "");
  const [productName, setProductName] = useState<string>(params.get("product_name") || "");
  const [clearance, setClearance] = useState<number>(600);
  const [fitting, setFitting] = useState(false);
  const [fitResult, setFitResult] = useState<FitResult | null>(null);
  const [selectedRoomLabel, setSelectedRoomLabel] = useState<string | null>(null);
  const [productAssets, setProductAssets] = useState<ProductCadAsset[]>([]);
  const [productGeometry, setProductGeometry] = useState<Record<string, ProductCadGeometry>>({});
  const [selectedCadAssetId, setSelectedCadAssetId] = useState<string>("");
  const [parsingAssetId, setParsingAssetId] = useState<string | null>(null);

  const fetchDocs = async () => {
    setLoading(true);
    const q = supabase
      .from("cad_documents")
      .select("id, file_name, format, status, error, parsed_geometry, created_at")
      .order("created_at", { ascending: false })
      .limit(20);
    const { data } = currentStudio
      ? await q.eq("studio_id", currentStudio.id)
      : await q;
    setDocs((data as CadDoc[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    if (!authLoading && user) fetchDocs();
  }, [user, authLoading, currentStudio?.id]);

  const loadProductAssets = async (pid: string) => {
    const { data: assets } = await supabase
      .from("trade_product_cad_assets")
      .select("id, variant_label, file_url, file_format, file_size_bytes, version")
      .eq("product_id", pid)
      .eq("is_active", true)
      .in("file_format", PRODUCT_CAD_FORMATS)
      .order("variant_label", { ascending: true, nullsFirst: true })
      .order("file_format", { ascending: true });
    const list = (assets as ProductCadAsset[]) || [];
    setProductAssets(list);
    setSelectedCadAssetId((prev) => (prev && list.some((a) => a.id === prev) ? prev : list[0]?.id || ""));

    if (list.length) {
      const { data: geometry } = await supabase
        .from("product_cad_asset_geometry")
        .select("cad_asset_id, status, bbox_mm, error")
        .in("cad_asset_id", list.map((a) => a.id));
      const map: Record<string, ProductCadGeometry> = {};
      for (const row of (geometry as ProductCadGeometry[]) || []) map[row.cad_asset_id] = row;
      setProductGeometry(map);
    } else {
      setProductGeometry({});
      setSelectedCadAssetId("");
    }
  };

  useEffect(() => {
    const pid = productId.trim();
    if (!pid) {
      setProductAssets([]);
      setProductGeometry({});
      setSelectedCadAssetId("");
      return;
    }
    loadProductAssets(pid);
  }, [productId]);

  const activeDoc = useMemo(() => docs.find((d) => d.id === activeDocId) || null, [docs, activeDocId]);
  const rooms: Room[] = useMemo(() => activeDoc?.parsed_geometry?.rooms || [], [activeDoc]);
  const selectedCadAsset = useMemo(
    () => productAssets.find((asset) => asset.id === selectedCadAssetId) || null,
    [productAssets, selectedCadAssetId],
  );

  useEffect(() => {
    if (rooms.length && !selectedRoomLabel) setSelectedRoomLabel(rooms[0].label || "__first__");
  }, [rooms, selectedRoomLabel]);

  const handleUpload = async (file: File) => {
    if (!user) return;
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!ext || !ACCEPTED.includes(ext)) {
      toast({ title: frenchCopy("Unsupported file"), description: `Choose one of: ${ACCEPTED}` });
      return;
    }
    setUploading(true);
    const folder = currentStudio?.id || user.id;
    const path = `${folder}/${crypto.randomUUID()}-${file.name}`;
    const { error: upErr } = await supabase.storage.from("cad-uploads").upload(path, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
    if (upErr) {
      setUploading(false);
      toast({ title: frenchCopy("Upload failed"), description: upErr.message, variant: "destructive" });
      return;
    }
    const { data: row, error: insErr } = await supabase
      .from("cad_documents")
      .insert({
        studio_id: currentStudio?.id || null,
        uploaded_by: user.id,
        file_path: path,
        file_name: file.name,
        format: ext,
        file_size_bytes: file.size,
        status: "pending",
      })
      .select("id")
      .single();
    if (insErr || !row) {
      setUploading(false);
      toast({ title: frenchCopy("Could not register file"), description: insErr?.message || "Unknown error", variant: "destructive" });
      return;
    }
    // Kick off parsing
    const { error: fnErr } = await supabase.functions.invoke("cad-parse-upload", {
      body: { cad_document_id: row.id },
    });
    setUploading(false);
    if (fnErr) {
      toast({ title: frenchCopy("Parsing failed"), description: fnErr.message, variant: "destructive" });
    } else {
      toast({ title: frenchCopy("Floor plan parsed"), description: frenchCopy("Rooms extracted — pick one to check product fit.") });
    }
    await fetchDocs();
    setActiveDocId(row.id);
    setSelectedRoomLabel(null);
  };

  const handleCheckFit = async () => {
    if (!activeDoc) return;
    if (!productId) {
      toast({ title: frenchCopy("Product required"), description: frenchCopy("Paste a trade_product UUID to check fit.") });
      return;
    }
    setFitting(true);
    setFitResult(null);
    const room = rooms.find((r) => (r.label || "__first__") === selectedRoomLabel) || rooms[0];
    const { data, error } = await supabase.functions.invoke<FitResult>("cad-check-fit", {
      body: {
        cad_document_id: activeDoc.id,
        room_label: room?.label || undefined,
        product_id: productId,
        cad_asset_id: selectedCadAssetId || undefined,
        variant_label: selectedCadAsset?.variant_label || undefined,
        clearance_mm: clearance,
      },
    });
    setFitting(false);
    if (error || !data) {
      toast({ title: frenchCopy("Check failed"), description: error?.message || "Unknown error", variant: "destructive" });
      return;
    }
    setFitResult(data);
  };

  const handleParseProductAsset = async (asset: ProductCadAsset) => {
    setParsingAssetId(asset.id);
    const { data, error } = await supabase.functions.invoke("cad-parse-product-asset", {
      body: { cad_asset_id: asset.id },
    });
    setParsingAssetId(null);
    if (error) {
      toast({ title: frenchCopy("CAD ingestion failed"), description: error.message, variant: "destructive" });
      return;
    }
    if ((data as any)?.ok === false) {
      toast({ title: frenchCopy("CAD asset stored, not parsed"), description: (data as any)?.error || `.${asset.file_format.toUpperCase()} is not parseable yet.` });
    } else {
      toast({ title: frenchCopy("Product CAD ingested"), description: frenchCopy("Geometry is ready for Spatial Fit.") });
    }
    if (productId) await loadProductAssets(productId);
  };

  if (authLoading) return <PageLoader />;
  if (!user) return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <p className="text-muted-foreground"><FrenchText text={"Sign in to use Spatial Fit."} /></p>
    </div>
  );

  return (
    <div className="min-h-screen bg-background py-10 px-4">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="space-y-2">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <p className="font-body text-[10px] uppercase tracking-[0.22em] text-muted-foreground"><FrenchText text={"Trade Tools"} /></p>
              <h1 className="font-display text-3xl text-foreground"><FrenchText text={"Spatial Fit"} /></h1>
            </div>
            <Link
              to="/trade/spatial-fit/audit"
              className="font-body text-xs text-muted-foreground hover:text-foreground underline underline-offset-4 mt-2"
            >
              <FrenchText text={"View audit log →"} /></Link>
          </div>
          <p className="font-body text-sm text-muted-foreground max-w-2xl">
            <FrenchText text={"Select a parsed floor plan, then ingest the CAD/3D file already attached to the product and run a clearance check against the chosen room."} /></p>
          <div className="mt-3 max-w-2xl rounded border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200">
            <p className="font-medium"><FrenchText text={"Product CAD ingestion uses the product's attached "} /><strong><FrenchText text={"DWG / FBX / OBJ / SKP"} /></strong> <FrenchText text={" assets."} /></p>
            <p className="mt-1">
              <FrenchText text={"Only "} /><strong><FrenchText text={"OBJ"} /></strong> <FrenchText text={" currently parses into geometry. DWG, FBX and SKP are listed, stored and selected here, but return an unsupported status until their converters land."} /></p>
            <p className="mt-1">
              <FrenchText text={"Floor plans still need detected rooms from DXF/OBJ; product dimensions are used only as a fallback when attached CAD is not parseable yet."} /></p>
          </div>
        </header>


        {/* Upload */}
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-primary" />
            <h2 className="font-display text-base"><FrenchText text={"Upload floor plan for room detection"} /></h2>
          </div>
          <input
            type="file"
            accept={ACCEPTED}
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUpload(f);
              e.target.value = "";
            }}
            className="block w-full text-sm file:mr-3 file:py-2 file:px-3 file:rounded file:border file:border-border file:bg-muted file:text-foreground"
          />
          {uploading && (
            <p className="text-xs text-muted-foreground flex items-center gap-2">
              <Loader2 className="h-3 w-3 animate-spin" /> <FrenchText text={" Uploading and parsing…"} /></p>
          )}
          <p className="text-[11px] text-muted-foreground">
            <FrenchText text={"Visible to "} />{currentStudio ? <strong>{currentStudio.name}</strong> : frenchCopy("you only")}<FrenchText text={". Files are private."} /></p>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Box className="h-4 w-4 text-primary" />
            <h2 className="font-display text-base"><FrenchText text={"Product-attached CAD assets"} /></h2>
          </div>
          <div>
            <Label className="text-xs"><FrenchText text={"Trade product ID"} /></Label>
            <Input
              placeholder={frenchCopy("UUID of the trade_product to ingest")}
              value={productId}
              onChange={(e) => { setProductId(e.target.value); setFitResult(null); }}
              className="mt-1 font-mono text-xs"
            />
            {productName && <p className="text-[11px] text-muted-foreground mt-1">{productName}</p>}
          </div>
          {!productId ? (
            <p className="text-sm text-muted-foreground"><FrenchText text={"Open Spatial Fit from a trade product sheet, or paste a trade product ID above."} /></p>
          ) : productAssets.length === 0 ? (
            <p className="text-sm text-muted-foreground"><FrenchText text={"No active DWG / FBX / OBJ / SKP assets are attached to this product yet."} /></p>
          ) : (
            <ul className="divide-y divide-border/60 border border-border/60 rounded">
              {productAssets.map((asset) => {
                const geometry = productGeometry[asset.id];
                const selected = selectedCadAssetId === asset.id;
                return (
                  <li key={asset.id} className={selected ? "bg-muted/60" : "bg-background"}>
                    <div className="flex items-center justify-between gap-3 px-3 py-2">
                      <button
                        type="button"
                        onClick={() => { setSelectedCadAssetId(asset.id); setFitResult(null); }}
                        className="flex-1 text-left min-w-0"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="font-body text-sm text-foreground uppercase tracking-wide">.{asset.file_format}</span>
                          <span className="font-body text-xs text-muted-foreground truncate">
                            {asset.variant_label || frenchCopy("Default asset")}{asset.version ? ` · ${asset.version}` : ""}
                          </span>
                        </span>
                        <span className="block text-[11px] text-muted-foreground mt-0.5">
                          {geometry?.status === "ready" && geometry.bbox_mm
                            ? frenchTemplate("Ready · __MA_VALUE_0__×__MA_VALUE_1__×__MA_VALUE_2__ mm", [geometry.bbox_mm.w, geometry.bbox_mm.d, geometry.bbox_mm.h])
                            : geometry?.status === "unsupported"
                              ? geometry.error || frenchTemplate(".__MA_VALUE_0__ is stored but not parseable yet.", [asset.file_format.toUpperCase()])
                              : geometry?.status === "failed"
                                ? geometry.error || frenchCopy("Parse failed.")
                                : geometry?.status || frenchCopy("Not ingested yet")}
                        </span>
                      </button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleParseProductAsset(asset)}
                        disabled={parsingAssetId === asset.id}
                      >
                        {parsingAssetId === asset.id ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> : <FileBox className="h-3.5 w-3.5 mr-2" />}
                        <FrenchText text={"Ingest"} /></Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Existing docs */}
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FileBox className="h-4 w-4 text-primary" />
            <h2 className="font-display text-base"><FrenchText text={"Floor plans"} /></h2>
          </div>
          {loading ? <p className="text-sm text-muted-foreground"><FrenchText text={"Loading…"} /></p>
            : docs.length === 0 ? <p className="text-sm text-muted-foreground"><FrenchText text={"No floor plans yet."} /></p>
            : (
              <ul className="divide-y divide-border/60 border border-border/60 rounded">
                {docs.map((d) => (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => { setActiveDocId(d.id); setSelectedRoomLabel(null); setFitResult(null); }}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-left hover:bg-muted/40 ${activeDocId === d.id ? "bg-muted/60" : ""}`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="font-body text-sm text-foreground truncate">{d.file_name}</span>
                        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">.{d.format}</span>
                      </span>
                      <span className="text-[11px] flex items-center gap-1">
                        {d.status === "ready" && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                        {d.status === "failed" && <XCircle className="h-3 w-3 text-destructive" />}
                        {d.status === "unsupported" && <Info className="h-3 w-3 text-amber-600" />}
                        {(d.status === "pending" || d.status === "parsing") && <Loader2 className="h-3 w-3 animate-spin" />}
                        <span className="text-muted-foreground">{d.status}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
        </Card>

        {/* Active doc */}
        {activeDoc && (
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base flex items-center gap-2">
                <FileBox className="h-4 w-4 text-primary" /> {activeDoc.file_name}
              </h2>
              {activeDoc.parsed_geometry?.bbox_mm && (
                <p className="text-[11px] text-muted-foreground">
                  <FrenchText text={"Plan bbox: "} />{activeDoc.parsed_geometry.bbox_mm.w} × {activeDoc.parsed_geometry.bbox_mm.d} <FrenchText text={" mm"} /></p>
              )}
            </div>

            {activeDoc.status === "unsupported" && (
              <div className="text-sm text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded p-3 space-y-2">
                <p className="font-medium">
                  {activeDoc.error || frenchTemplate(".__MA_VALUE_0__ isn't parsed in this phase.", [activeDoc.format?.toUpperCase()])}
                </p>
                {activeDoc.format === "dwg" ? (
                  <p className="text-xs">
                    <FrenchText text={"Native "} /><strong><FrenchText text={"DWG"} /></strong> <FrenchText text={" parsing is Phase 2 — a LibreDWG WebAssembly converter will run inside "} /><code><FrenchText text={"cad-parse"} /></code><FrenchText text={", no manual export required. The file is safely stored against this project and will re-parse automatically once Phase 2 ships. If you need a fit check today, export the plan as "} /><strong><FrenchText text={"DXF"} /></strong> <FrenchText text={" (AutoCAD 2018 DXF is most reliable) and re-upload."} /></p>
                ) : (
                  <p className="text-xs">
                    <FrenchText text={"Spatial Fit currently parses "} /><strong><FrenchText text={"DXF"} /></strong> <FrenchText text={" and "} /><strong><FrenchText text={"OBJ"} /></strong><FrenchText text={". DWG is next (Phase 2, LibreDWG WASM); FBX/SKP/STEP/IGES/RFA are on the roadmap after that. The file is kept against this project — re-upload as DXF or OBJ if you need a fit check now."} /></p>
                )}
              </div>
            )}
            {activeDoc.status === "failed" && (
              <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded p-3">
                {activeDoc.error || frenchCopy("Parse failed.")}
              </p>
            )}

            {rooms.length > 0 && (
              <>
                <RoomSvg rooms={rooms} selectedLabel={selectedRoomLabel} onSelect={setSelectedRoomLabel} />
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs"><FrenchText text={"Room"} /></Label>
                    <select
                      className="w-full mt-1 border border-border bg-background rounded px-2 py-2 text-sm"
                      value={selectedRoomLabel || ""}
                      onChange={(e) => setSelectedRoomLabel(e.target.value)}
                    >
                      {rooms.map((r, i) => {
                        const key = r.label || `__first__`;
                        return (
                          <option key={i} value={key}>
                            {(r.label || frenchTemplate("Room __MA_VALUE_0__", [i + 1]))} — {r.bbox_mm.w}×{r.bbox_mm.d}<FrenchText text={"mm · "} />{r.area_m2}m²
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <Label className="text-xs"><FrenchText text={"Clearance around product (mm)"} /></Label>
                    <Input
                      type="number"
                      value={clearance}
                      onChange={(e) => setClearance(Number(e.target.value) || 0)}
                      min={0}
                      step={50}
                      className="mt-1"
                    />
                  </div>
                </div>

                <div className="border-t border-border pt-4 space-y-3">
                  <div className="text-xs text-muted-foreground">
                    <FrenchText text={"Product asset: "} />{selectedCadAsset
                      ? <span className="text-foreground uppercase">.{selectedCadAsset.file_format}</span>
                      : frenchCopy("No attached CAD asset selected")}
                    {selectedCadAsset?.variant_label ? ` · ${selectedCadAsset.variant_label}` : ""}
                  </div>
                  <Button onClick={handleCheckFit} disabled={fitting || !productId}>
                    {fitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Box className="h-4 w-4 mr-2" />}
                    <FrenchText text={"Check fit with selected product CAD"} /></Button>
                </div>
              </>
            )}

            {activeDoc.status === "ready" && rooms.length === 0 && (
              <p className="text-sm text-muted-foreground"><FrenchText text={"No closed rooms detected. Make sure room outlines are closed polylines on a layer named ROOM, SPACE or A-AREA."} /></p>
            )}
          </Card>
        )}

        {fitResult && <FitResultCard r={fitResult} />}

        <p className="text-[11px] text-muted-foreground">
          <FrenchText text={"Product CAD assets are managed in "} /><Link to="/trade/admin/cad-assets" className="underline"><FrenchText text={"CAD & 3D Assets"} /></Link><FrenchText text={"; Spatial Fit ingests the selected attached asset here before checking room clearance."} /></p>
      </div>
    </div>
  );
}

function RoomSvg({ rooms, selectedLabel, onSelect }: { rooms: Room[]; selectedLabel: string | null; onSelect: (s: string) => void }) {
  // Compute global bounds across all polygons
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const r of rooms) for (const [x, y] of r.polygon) {
    if (x < minX) minX = x; if (y < minY) minY = y;
    if (x > maxX) maxX = x; if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX)) return null;
  const w = maxX - minX || 1;
  const h = maxY - minY || 1;
  const pad = Math.max(w, h) * 0.05;
  const vb = `${minX - pad} ${minY - pad} ${w + pad * 2} ${h + pad * 2}`;
  return (
    <div className="border border-border/60 rounded bg-muted/20 p-2">
      <svg viewBox={vb} className="w-full h-64" preserveAspectRatio="xMidYMid meet" style={{ transform: "scaleY(-1)" }}>
        {rooms.map((r, i) => {
          const key = r.label || `__first__`;
          const selected = selectedLabel === key;
          const pts = r.polygon.map(([x, y]) => `${x},${y}`).join(" ");
          return (
            <polygon
              key={i}
              points={pts}
              onClick={() => onSelect(key)}
              style={{ cursor: "pointer" }}
              fill={selected ? "hsl(var(--primary) / 0.25)" : "hsl(var(--muted-foreground) / 0.08)"}
              stroke={selected ? "hsl(var(--primary))" : "hsl(var(--muted-foreground) / 0.5)"}
              strokeWidth={Math.max(w, h) / 300}
            />
          );
        })}
      </svg>
    </div>
  );
}

function FitResultCard({ r }: { r: FitResult }) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const tone = r.verdict === "pass" ? "emerald" : r.verdict === "warn" ? "amber" : r.verdict === "fail" ? "destructive" : "muted";
  const Icon = r.verdict === "pass" ? CheckCircle2 : r.verdict === "fail" ? XCircle : AlertTriangle;
  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Icon className={`h-5 w-5 ${tone === "emerald" ? "text-emerald-600" : tone === "amber" ? "text-amber-600" : tone === "destructive" ? "text-destructive" : "text-muted-foreground"}`} />
        <h3 className="font-display text-base uppercase tracking-wide">{r.verdict}</h3>
      </div>
      <div className="grid sm:grid-cols-2 gap-3 text-xs">
        <div>
          <p className="font-body uppercase tracking-wider text-muted-foreground"><FrenchText text={"Room"} /></p>
          <p>{r.room.label || frenchCopy("Unlabelled")} — {r.room.bbox_mm.w}×{r.room.bbox_mm.d} <FrenchText text={" mm"} /></p>
        </div>
        <div>
          <p className="font-body uppercase tracking-wider text-muted-foreground"><FrenchText text={"Product"} /></p>
          <p>
            {r.product.bbox_mm
              ? frenchTemplate("__MA_VALUE_0__×__MA_VALUE_1__×__MA_VALUE_2__ mm", [r.product.bbox_mm.w, r.product.bbox_mm.d, r.product.bbox_mm.h])
              : frenchCopy("No geometry available — declared dimensions missing too.")}
          </p>
        </div>
      </div>
      <ul className="space-y-1.5 text-sm">
        {r.reasons.map((reason, i) => (
          <li key={i} className="flex items-start gap-2">
            {reason.severity === "error" ? <XCircle className="h-3.5 w-3.5 text-destructive mt-0.5" />
              : reason.severity === "warn" ? <AlertTriangle className="h-3.5 w-3.5 text-amber-600 mt-0.5" />
              : <Info className="h-3.5 w-3.5 text-muted-foreground mt-0.5" />}
            <span>{reason.message}</span>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-muted-foreground"><FrenchText text={"Clearance applied: "} />{r.clearance_mm} <FrenchText text={" mm around the product on every side."} /></p>
    </Card>
  );
}
