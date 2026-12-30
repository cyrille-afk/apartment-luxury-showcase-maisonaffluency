import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const access = { verified: false, loading: false };
vi.mock("@/hooks/useVerifiedAccess", () => ({ useVerifiedAccess: () => access }));
vi.mock("@/lib/router-compat", () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

import { GatedContent } from "@/components/GatedContent";

describe("GatedContent", () => {
  it("never puts restricted content on the page for unverified visitors", () => {
    access.verified = false;
    access.loading = false;
    render(<GatedContent><p>Est. value €120,000</p></GatedContent>);
    expect(screen.queryByText("Est. value €120,000")).toBeNull();
    expect(screen.getByText("Trade Access")).toBeTruthy();
  });

  it("holds restricted content back while access is still resolving", () => {
    access.verified = false;
    access.loading = true;
    render(<GatedContent><p>Est. value €120,000</p></GatedContent>);
    expect(screen.queryByText("Est. value €120,000")).toBeNull();
  });

  it("shows the content to verified members", () => {
    access.verified = true;
    access.loading = false;
    render(<GatedContent><p>Est. value €120,000</p></GatedContent>);
    expect(screen.getByText("Est. value €120,000")).toBeTruthy();
  });
});
