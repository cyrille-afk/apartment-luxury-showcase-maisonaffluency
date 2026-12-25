import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("@/app/legacyShell", () => ({ PageLoadingSkeleton: () => <div>Pending</div>, PublicDesignerProfile: () => <div>Profile</div> }));
vi.mock("./DesignerTradeInvitation", () => ({ default: ({ designerName }: { designerName: string }) => <section>{designerName}</section> }));
import DesignerProfileRoute, { publicInvitationName } from "./DesignerProfileRoute";

describe("public designer initial invitation", () => {
  it.each(["Collectible Furniture & Lighting", "设计师与精选系列", "Desainer & Koleksi Pilihan"])("preserves the full designer name for %s", suffix => {
    expect(publicInvitationName({ seoTitle: `Jean-Michel Frank — Ecart — ${suffix} | Maison Affluency` })).toBe("Jean-Michel Frank — Ecart");
  });
  it("omits the invitation when the public lookup is missing, restricted or failed", () => {
    expect(publicInvitationName(null)).toBeNull();
    expect(publicInvitationName(undefined)).toBeNull();
    expect(renderToStaticMarkup(<DesignerProfileRoute seo={null} />)).not.toContain("<section");
  });
  it("includes the invitation in server HTML for a confirmed public designer", () => {
    expect(renderToStaticMarkup(<DesignerProfileRoute seo={{ seoTitle: "Felix Agostini — Collectible Furniture & Lighting | Maison Affluency" }} />)).toContain("<section>Felix Agostini</section>");
  });
});
