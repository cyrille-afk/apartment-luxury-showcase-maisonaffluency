import { useFrenchCopy, useFrenchTemplate } from "@/components/FrenchText";
import { useState } from "react";
import { parseCameraSchematic, residenceCameraGeometry, residenceSchematicMode } from "@/lib/residenceCameraSchematic";

export default function ResidenceCameraSchematic({ data, schematicUrl, floorplanUrl, roomName }: { data: unknown; schematicUrl?: string | null | undefined; floorplanUrl?: string | null | undefined; roomName: string }) {
  const frenchCopy = useFrenchCopy();
  const frenchTemplate = useFrenchTemplate();
  const parsed = parseCameraSchematic(data);
  const [source, setSource] = useState<{ url: string; width: number; height: number } | null>(null);
  const [failedUrl, setFailedUrl] = useState("");
  const active = parsed && parsed.floorplanUrl !== failedUrl ? parsed : null;
  const geometry = active && source?.url === active.floorplanUrl ? residenceCameraGeometry(active, source.width, source.height) : null;
  const fallback = residenceSchematicMode(null, schematicUrl, [floorplanUrl]) === "image" ? schematicUrl : null;
  if (!active) return fallback ? <img src={fallback} alt={frenchTemplate("__MA_VALUE_0__ camera sightline floor plan", [roomName])} className="aspect-[4/3] w-full object-contain lg:h-full lg:min-h-0" /> : null;
  return <div className="relative aspect-[4/3] min-h-0 w-full lg:h-full">
    <img src={active.floorplanUrl} alt="" className="hidden" onLoad={event => setSource({ url: active.floorplanUrl, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} onError={() => setFailedUrl(active.floorplanUrl)} />
    {geometry && source && <svg role="img" aria-label={frenchTemplate("__MA_VALUE_0__ camera sightline schematic", [roomName])} viewBox={`0 0 ${geometry.crop.width} ${geometry.crop.height}`} className="h-full w-full" preserveAspectRatio="xMidYMid meet">
      <image href={active.floorplanUrl} x={-geometry.crop.x} y={-geometry.crop.y} width={source.width} height={source.height} />
      <g stroke="hsl(var(--background))" strokeLinejoin="round" strokeLinecap="round">
        <line x1={geometry.guide.position.x} y1={geometry.guide.position.y} x2={geometry.guide.target.x} y2={geometry.guide.target.y} strokeWidth={Math.max(9, geometry.guide.size * .48)} />
        <line x1={geometry.guide.position.x} y1={geometry.guide.position.y} x2={geometry.guide.target.x} y2={geometry.guide.target.y} stroke="hsl(var(--destructive))" strokeWidth={Math.max(5, geometry.guide.size * .28)} />
        <polygon points={`${geometry.guide.target.x},${geometry.guide.target.y} ${geometry.guide.left.x},${geometry.guide.left.y} ${geometry.guide.right.x},${geometry.guide.right.y}`} fill="hsl(var(--destructive))" strokeWidth={4} />
        <circle cx={geometry.guide.position.x} cy={geometry.guide.position.y} r={Math.max(8, geometry.guide.size * .52)} fill="hsl(var(--destructive))" strokeWidth={5} />
        {([{ label: frenchCopy("CAMERA"), point: geometry.guide.cameraBadge }, { label: frenchCopy("VIEW DIRECTION"), point: geometry.guide.directionBadge }]).map(({ label, point }) => <text key={label} x={point.x} y={point.y} textAnchor="middle" dominantBaseline="middle" fontSize={Math.max(12, Math.round(Math.min(geometry.crop.width, geometry.crop.height) * .024))} fontWeight={700} fill="hsl(var(--destructive))" strokeWidth={4} paintOrder="stroke">{label}</text>)}
      </g>
    </svg>}
  </div>;
}