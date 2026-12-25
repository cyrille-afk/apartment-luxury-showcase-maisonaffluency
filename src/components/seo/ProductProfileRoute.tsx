import { ProductPageContainer } from "@/app/legacyShell";
import CatalogueInitialContent from "./CatalogueInitialContent";
import type { CatalogueImagery } from "@/lib/publicCatalogueImagery";
export default function ProductProfileRoute({ imagery }: { imagery?: CatalogueImagery | null }) {
  return <CatalogueInitialContent imagery={imagery}><ProductPageContainer isInsideTradePortal={false} /></CatalogueInitialContent>;
}
