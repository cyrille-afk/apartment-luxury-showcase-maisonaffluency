import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, useEffect } from "react";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useStudio } from "@/hooks/useStudio";
import { useToast } from "@/hooks/use-toast";
import { FolderOpen, Plus, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface AddToProjectPopoverProps {
  productId: string; // real UUID
  productName: string;
  /** Preferred title for a newly-created project (e.g. concierge project name). */
  defaultProjectName?: string;
  onAdded?: () => void | Promise<void>;
  align?: "start" | "center" | "end";
  children: React.ReactNode;
}

interface Board {
  id: string;
  title: string;
}

/**
 * Popover that lets the user add a product to one of their project folders (client_boards).
 * Wraps a trigger element (e.g. a button).
 */
export default function AddToProjectPopover({ productId, productName, defaultProjectName, onAdded, align = "start", children }: AddToProjectPopoverProps) {
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const { currentStudio } = useStudio();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [addedTo, setAddedTo] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open || !user) return;
    setLoading(true);
    let boardsQuery = supabase
      .from("client_boards")
      .select("id, title")
      .order("created_at", { ascending: false });
    boardsQuery = currentStudio
      ? boardsQuery.or(`studio_id.eq.${currentStudio.id},and(studio_id.is.null,user_id.eq.${user.id})`)
      : boardsQuery.eq("user_id", user.id);
    boardsQuery.then(async ({ data, error }) => {
        const nextBoards = error ? [] : ((data as Board[]) || []);
        setBoards(nextBoards);
        if (nextBoards.length > 0) {
          const { data: existingItems } = await supabase
            .from("client_board_items")
            .select("board_id")
            .in("board_id", nextBoards.map((board) => board.id))
            .eq("product_id", productId);
          setAddedTo(new Set((existingItems || []).map((item) => item.board_id)));
        } else {
          setAddedTo(new Set());
        }
        setLoading(false);
      });
  }, [open, user, currentStudio?.id, productId]);

  const addToBoard = async (boardId: string, boardTitle: string) => {
    if (!user || adding) return;
    setAdding(boardId);

    // Check if already in board
    const { data: existing } = await supabase
      .from("client_board_items")
      .select("id")
      .eq("board_id", boardId)
      .eq("product_id", productId)
      .limit(1)
      .maybeSingle();

    if (existing) {
      toast({ title: frenchCopy("Already in project"), description: `${productName} is already in "${boardTitle}"` });
      setAddedTo((prev) => new Set(prev).add(boardId));
      setAdding(null);
      return;
    }

    // Get max sort_order
    const { data: items } = await supabase
      .from("client_board_items")
      .select("sort_order")
      .eq("board_id", boardId)
      .order("sort_order", { ascending: false })
      .limit(1);

    const nextOrder = items && items.length > 0 ? (items[0] as any).sort_order + 1 : 0;

    const { error } = await supabase
      .from("client_board_items")
      .insert({
        board_id: boardId,
        product_id: productId,
        sort_order: nextOrder,
      });

    if (error) {
      toast({ title: frenchCopy("Error"), description: error.message, variant: "destructive" });
    } else {
      setAddedTo((prev) => new Set(prev).add(boardId));
      await onAdded?.();
      toast({ title: frenchCopy("Added to project"), description: `${productName} → "${boardTitle}"` });
    }
    setAdding(null);
  };

  const createAndAdd = async () => {
    if (!user || adding) return;
    setAdding("new");
    const newTitle = (defaultProjectName?.trim() || productName).slice(0, 60);
    const { data, error } = await supabase
      .from("client_boards")
      .insert({ user_id: user.id, studio_id: currentStudio?.id ?? null, title: newTitle, client_name: "" } as any)
      .select("id, title")
      .single();

    if (error || !data) {
      toast({ title: frenchCopy("Error"), description: error?.message || "Failed to create project", variant: "destructive" });
      setAdding(null);
      return;
    }

    const board = data as Board;
    setBoards((prev) => [board, ...prev]);
    setAdding(null);
    await addToBoard(board.id, board.title);
  };

  if (!user) return <>{children}</>;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent side="bottom" align={align} className="w-64 p-0 bg-background/95 backdrop-blur-xl border-border z-[120]">
        <div className="p-2.5 border-b border-border">
          <p className="font-body text-[10px] uppercase tracking-wider text-muted-foreground"><FrenchText text={"Save to project folder"} /></p>
        </div>
        <div className="max-h-48 overflow-y-auto py-1">
          {loading ? (
            <div className="flex items-center justify-center py-4">
              <DotCircleLoader size="sm" className="text-muted-foreground" />
            </div>
          ) : boards.length === 0 ? (
            <p className="font-body text-[10px] text-muted-foreground text-center py-3 px-2">
              <FrenchText text={"No project folders yet"} /></p>
          ) : (
            boards.map((board) => {
              const done = addedTo.has(board.id);
              return (
                <button
                  key={board.id}
                  onClick={() => addToBoard(board.id, board.title)}
                  disabled={!!adding || done}
                  className={cn(
                    "w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-muted/40 transition-colors disabled:opacity-60",
                    done && "bg-muted/20"
                  )}
                >
                  {done ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  ) : adding === board.id ? (
                    <DotCircleLoader size="sm" className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  ) : (
                    <FolderOpen className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  )}
                  <span className="font-body text-xs text-foreground truncate">{board.title}</span>
                </button>
              );
            })
          )}
        </div>
        <div className="border-t border-border p-1">
          <button
            onClick={createAndAdd}
            disabled={!!adding}
            className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-muted/40 transition-colors rounded-sm"
          >
            {adding === "new" ? (
              <DotCircleLoader size="sm" className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            ) : (
              <Plus className="w-3.5 h-3.5 text-[hsl(var(--gold))] shrink-0" />
            )}
            <span className="font-body text-xs text-foreground"><FrenchText text={"New project folder"} /></span>
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
