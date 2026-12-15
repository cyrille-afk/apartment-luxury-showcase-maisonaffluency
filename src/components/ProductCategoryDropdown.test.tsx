import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductCategoryDropdown from "./ProductCategoryDropdown";

vi.mock("@/hooks/useRoomMenuCounts", () => ({
  useCategoryMenuCounts: () => ({ data: { "Seating:Sofas": 4, "Seating:Armchairs": 0 } }),
}));
vi.mock("@/contexts/PublicLanguageContext", () => ({
  usePublicLanguage: () => ({ t: (text: string) => text }),
}));
vi.mock("./seatingMenuImages", () => ({
  seatingCardImage: (image: string) => image,
  seatingCardSrcSet: () => undefined,
}));

afterEach(cleanup);

describe("individual category menu counts", () => {
  it("shows Seating counts and hides confirmed empty links and image cards", () => {
    const links = [
      { label: "Sofas", category: "Seating", subcategory: "Sofas" },
      { label: "Armchairs", category: "Seating", subcategory: "Armchairs" },
    ];
    render(
      <ProductCategoryDropdown
        menu={{ key: "seating", title: "Seating", links }}
        visit={1}
        rotationState={new Map()}
        cards={links.map((link) => ({ ...link, images: [`${link.label}.jpg`] }))}
        onCategoryLink={() => {}}
      />,
    );

    expect(screen.getByRole("button", { name: "Sofas 4" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Armchairs/ })).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Sofas" })).toBeInTheDocument();
  });
});
