import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PublicLanguageSwitcher from "./PublicLanguageSwitcher";

const mocks = vi.hoisted(() => ({
  language: "en" as "en" | "zh-CN" | "fr" | "id",
  setLanguage: vi.fn(),
  navigate: vi.fn(),
  pathname: "/",
}));

vi.mock("@/contexts/PublicLanguageContext", () => ({
  usePublicLanguage: () => ({ language: mocks.language, setLanguage: mocks.setLanguage }),
}));

vi.mock("@/lib/router-compat", () => ({
  useLocation: () => ({ pathname: mocks.pathname }),
  useNavigate: () => mocks.navigate,
}));

describe("PublicLanguageSwitcher", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.language = "en";
    mocks.pathname = "/";
  });

  it("offers Simplified Chinese with its flag and CN label in the EN dropdown", async () => {
    render(<PublicLanguageSwitcher />);

    expect(screen.queryByRole("menuitem", { name: "切换为简体中文" })).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("button", { name: "Choose language. Current language English" }), { key: "ArrowDown" });

    const chinese = await screen.findByRole("menuitem", { name: "切换为简体中文" });
    expect(chinese).toHaveTextContent("🇨🇳");
    expect(chinese).toHaveTextContent("CN");
    expect(chinese).toHaveTextContent("简体中文");
  });

  it("keeps English as the default and routes a Chinese homepage selection to /zh", async () => {
    const onSelect = vi.fn();
    render(<PublicLanguageSwitcher onSelect={onSelect} />);

    expect(screen.getByRole("button", { name: "Choose language. Current language English" })).toHaveTextContent("EN");
    fireEvent.keyDown(screen.getByRole("button", { name: "Choose language. Current language English" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "切换为简体中文" }));

    expect(mocks.setLanguage).toHaveBeenCalledWith("zh-CN");
    expect(mocks.navigate).toHaveBeenCalledWith("/zh", { state: { preserveScroll: true }, publicLanguage: "zh-CN" });
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it("displays the Chinese flag, CN, and 简体中文 on the trigger when Chinese is active", () => {
    mocks.language = "zh-CN";
    mocks.pathname = "/zh";
    render(<PublicLanguageSwitcher />);

    const trigger = screen.getByRole("button", { name: "Choose language. Current language Simplified Chinese" });
    expect(trigger).toHaveTextContent("🇨🇳");
    expect(trigger).toHaveTextContent("CN");
    expect(trigger).toHaveTextContent("简体中文");
    expect(trigger).not.toHaveTextContent("SG");
  });

  it("switches a Chinese catalogue URL to French without changing its slug or query", async () => {
    mocks.language = "zh-CN";
    mocks.pathname = "/zh/products-category/seating";
    render(<PublicLanguageSwitcher />);
    fireEvent.keyDown(screen.getByRole("button", { name: "Choose language. Current language Simplified Chinese" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Passer en français" }));
    expect(mocks.setLanguage).toHaveBeenCalledWith("fr");
    expect(mocks.navigate).toHaveBeenCalledWith("/products-category/seating", { state: { preserveScroll: true }, publicLanguage: "fr" });
  });

  it("offers Indonesian and switches a Chinese URL to its Indonesian address", async () => {
    mocks.language = "zh-CN";
    mocks.pathname = "/zh/products-category/seating";
    render(<PublicLanguageSwitcher />);
    fireEvent.keyDown(screen.getByRole("button", { name: "Choose language. Current language Simplified Chinese" }), { key: "ArrowDown" });
    const indonesian = await screen.findByRole("menuitem", { name: "Ganti ke Bahasa Indonesia" });
    expect(indonesian).toHaveTextContent("🇮🇩");
    expect(indonesian).toHaveTextContent("ID");
    expect(indonesian).toHaveTextContent("Bahasa Indonesia");
    fireEvent.click(indonesian);
    expect(mocks.setLanguage).toHaveBeenCalledWith("id");
    expect(mocks.navigate).toHaveBeenCalledWith("/id/products-category/seating", { state: { preserveScroll: true }, publicLanguage: "id" });
  });

  it("displays the Indonesian flag, ID and compact Bahasa label when active", () => {
    mocks.language = "id";
    render(<PublicLanguageSwitcher />);
    const trigger = screen.getByRole("button", { name: "Choose language. Current language Indonesian" });
    expect(trigger).toHaveTextContent("🇮🇩");
    expect(trigger).toHaveTextContent("ID");
    expect(trigger).toHaveTextContent("Bahasa");
    expect(trigger).not.toHaveTextContent("SG");
  });
});
