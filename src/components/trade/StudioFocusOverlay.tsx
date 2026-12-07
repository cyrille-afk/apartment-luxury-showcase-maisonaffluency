import { FrenchText } from "@/components/FrenchText";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: { name: string; image_url: string | null } | null;
  dimensions: string;
  finishControls?: ReactNode;
  children: ReactNode;
};

export function StudioFocusOverlay({ open, onOpenChange, item, dimensions, children, finishControls }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent hideClose aria-describedby={undefined}
        overlayClassName="bg-background/60 backdrop-blur-md motion-reduce:animate-none"
        className="flex h-[92dvh] w-[calc(100%-2rem)] max-w-[1500px] flex-col gap-0 overflow-hidden rounded-none p-0 sm:rounded-none motion-reduce:animate-none">
        <div data-studio-divider aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 z-10 hidden w-px bg-border lg:block" />
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-4 py-3 md:px-8">
          <DialogTitle className="font-body text-[11px] font-normal uppercase tracking-[0.15em] text-muted-foreground"><FrenchText text={"Visual studio"} /></DialogTitle>
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="h-auto min-h-10 rounded-none font-body text-[10px] uppercase tracking-[0.15em]">
            <X aria-hidden="true" /> <FrenchText text={" Close Visual Studio"} /></Button>
        </div>
        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-2 lg:overflow-hidden">
          <figure className="flex min-w-0 flex-col items-center border-b border-border p-6 md:p-10 lg:overflow-y-auto lg:border-b-0">
            {item?.image_url ? <img src={item.image_url} alt={item.name} className="h-[28dvh] w-full shrink-0 object-contain lg:h-[42dvh]" /> : <div className="h-[28dvh] shrink-0" />}
            <figcaption className="mt-6 w-full min-w-0 space-y-3 text-center">
              <p className="font-display text-2xl text-foreground md:text-3xl">{item?.name}</p>
              <p className="font-body text-[10px] uppercase leading-relaxed tracking-[0.15em] text-muted-foreground">{dimensions}</p>
              {finishControls}
            </figcaption>
          </figure>
          <div className="flex min-h-0 min-w-0 flex-col lg:overflow-hidden">{children}</div>
        </div>
      </DialogContent>
    </Dialog>
  );
}