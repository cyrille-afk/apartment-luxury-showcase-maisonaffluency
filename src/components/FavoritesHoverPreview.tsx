import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { useNavigate } from "@/lib/router-compat";
import { HoverCard, HoverCardTrigger, HoverCardContent } from "@/components/ui/hover-card";
import { supabase } from "@/integrations/supabase/client";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { usePublicImageAlt } from "@/hooks/usePublicImageAlt";

interface RecentPick {
  id: string;
  title: string | null;
  subtitle: string | null;
  image_url: string;
  designerName: string | null;
  materials: string | null;
  category: string | null;
}

interface Props {
  favCount: number;
  children: React.ReactNode;
}

const LS_KEY = "public_favorites";
const MAX_RECENT = 4;

function readRecentIds(): string[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    const arr: string[] = raw ? JSON.parse(raw) : [];
    // Most recently added are at the end of the array.
    return arr.slice(-MAX_RECENT).reverse();
  } catch {
    return [];
  }
}

const FavoritesHoverPreview = ({ favCount, children }: Props) => {
  const imageAlt = usePublicImageAlt();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [picks, setPicks] = useState<RecentPick[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const ids = readRecentIds();
    if (ids.length === 0) {
      setPicks([]);
      return;
    }
    setLoading(true);
    (async () => {
      const { data } = await supabase
        .from("designer_curator_picks_public")
        .select("id, title, subtitle, image_url, designer_id, materials, materials_description, category, subcategory")
        .in("id", ids);
      if (cancelled) return;

      const designerIds = [...new Set((data || []).map((d) => d.designer_id).filter((id): id is string => id !== null))];
      const { data: designers } = designerIds.length > 0
        ? await supabase.from("designers").select("id, name").in("id", designerIds)
        : { data: [] };
      if (cancelled) return;
      const designerNames = new Map((designers || []).map((d) => [d.id, d.name]));
      const byId = new Map((data || []).map((d): [string, RecentPick] => [d.id, {
        id: d.id,
        title: d.title,
        subtitle: d.subtitle,
        image_url: d.image_url ?? "",
        designerName: d.designer_id ? designerNames.get(d.designer_id) ?? null : null,
        materials: d.materials || d.materials_description,
        category: d.subcategory || d.category,
      }]));
      const ordered = ids.map((id) => byId.get(id)).filter((pick): pick is RecentPick => Boolean(pick));

      // Self-heal: prune IDs that no longer resolve so the count matches reality.
      try {
        const raw = localStorage.getItem(LS_KEY);
        const all: string[] = raw ? JSON.parse(raw) : [];
        const resolvable = new Set((data || []).map((d: any) => d.id));
        // Only prune IDs we actually queried this pass (the recent slice).
        const queried = new Set(ids);
        const pruned = all.filter((id) => !queried.has(id) || resolvable.has(id));
        if (pruned.length !== all.length) {
          localStorage.setItem(LS_KEY, JSON.stringify(pruned));
          window.dispatchEvent(new Event("public_favorites_changed"));
        }
      } catch { /* ignore */ }

      setPicks(ordered);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [open]);

  const isEmpty = favCount === 0;

  return (
    <HoverCard openDelay={120} closeDelay={120} open={open} onOpenChange={setOpen}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent align="end" className="w-80 p-0 bg-background border-border">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <span className="font-display text-sm tracking-wide text-foreground">Recent Favorites</span>
          <button
            onClick={() => { setOpen(false); navigate("/favorites"); }}
            className="font-body text-[10px] uppercase tracking-[0.15em] text-foreground hover:text-primary transition-colors"
          >
            View all{favCount > 0 ? ` (${favCount})` : ""}
          </button>
        </div>

        {isEmpty ? (
          <div className="px-4 py-8 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
              <Heart className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="font-display text-sm text-foreground mb-1">Save pieces you love</p>
            <p className="font-body text-xs text-muted-foreground">
              Tap the heart on any piece to keep it close at hand.
            </p>
          </div>
        ) : loading || picks === null ? (
          <div className="grid grid-cols-2 gap-2 p-3">
            {Array.from({ length: Math.min(favCount, MAX_RECENT) }).map((_, i) => (
              <div key={i} className="aspect-square bg-muted animate-pulse rounded" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 p-3">
            {picks.map((p) => (
              <button
                key={p.id}
                onClick={() => { setOpen(false); navigate("/favorites"); }}
                className="group text-left"
              >
                <div className="aspect-square overflow-hidden rounded bg-muted">
                  <img
                    src={
                      p.image_url?.startsWith("http")
                        ? p.image_url.replace(
                            /\/image\/upload\/(?:[^/]+\/)?(v\d+\/)/,
                            "/image/upload/w_240,h_240,c_fill,q_auto,f_auto/$1"
                          )
                        : cloudinaryUrl(p.image_url, { width: 240, height: 240, crop: "fill", quality: "auto", format: "auto" })
                    }
                    alt={imageAlt.piece({ title: p.title, designerName: p.designerName, materials: p.materials, category: p.category })}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <p className="mt-1.5 font-body text-[11px] text-foreground line-clamp-1">{p.title}</p>
                {p.subtitle && (
                  <p className="font-body text-[10px] text-muted-foreground line-clamp-1">{p.subtitle}</p>
                )}
              </button>
            ))}
          </div>
        )}
      </HoverCardContent>
    </HoverCard>
  );
};

export default FavoritesHoverPreview;
