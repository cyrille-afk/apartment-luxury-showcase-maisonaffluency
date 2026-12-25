import SEOHead from "./SEOHead";
import { Button } from "@/components/ui/button";

export default function CatalogueReadFailure({ onRetry }: { onRetry: () => void }) {
  return <>
    <SEOHead failed />
    <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-body text-sm text-muted-foreground">The collection could not be loaded. Please try again.</p>
      <Button variant="outline" onClick={onRetry}>Try again</Button>
    </div>
  </>;
}
