import { describe, expect, it } from "vitest";
import {
  filterUnrecordedStorageShells,
  MAX_RECENT_SHELLS,
  mergeRecentShells,
  normalizeShellUrl,
  sanitizeRecentShells,
} from "./recentEyeLevelShells";

describe("recentEyeLevelShells", () => {
  it("deduplicates URLs ignoring query tokens, preserves richer metadata, and sorts newest first", () => {
    const merged = mergeRecentShells(
      [
        { url: "https://cdn.example/axonometric/a.png?token=1", createdAt: "2026-11-29T23:49:08Z", direction: "reverse", label: "Living Room" },
        { url: "https://cdn.example/axonometric/b.png", createdAt: "2026-11-29T23:58:40Z" },
      ],
      [
        { url: "https://cdn.example/axonometric/a.png?token=2", createdAt: "2026-11-29T23:49:08Z" },
      ],
    );
    expect(merged).toHaveLength(2);
    expect(merged[0]?.url).toBe("https://cdn.example/axonometric/b.png");
    expect(merged[1]?.direction).toBe("reverse");
    expect(merged[1]?.label).toBe("Living Room");
  });

  it("filters out non-shell history URLs while keeping unrecorded session shells from storage", () => {
    const toUrl = (path: string) => `https://cdn.example/public/assets/${path}`;
    const shells = filterUnrecordedStorageShells(
      [
        { name: "1795996719126-nevq3v.png", created_at: "2026-11-29T23:58:40Z" },
        { name: "1795873460378-0ivfb4.png", created_at: "2026-11-28T13:44:23Z" },
        { name: "notes.txt", created_at: "2026-11-29T23:59:00Z" },
      ],
      ["https://cdn.example/public/assets/axonometric/1795873460378-0ivfb4.png"],
      toUrl,
    );
    expect(shells).toHaveLength(1);
    expect(shells[0]?.url).toBe("https://cdn.example/public/assets/axonometric/1795996719126-nevq3v.png");
  });

  it("drops transient data/blob URLs and enforces the 12-shell cap", () => {
    const many = Array.from({ length: 16 }, (_, idx) => ({
      url: `https://cdn.example/axonometric/${idx}.png`,
      createdAt: new Date(Date.UTC(2026, 10, 29, 23, idx)).toISOString(),
    }));
    const sanitized = sanitizeRecentShells([
      { url: "data:image/png;base64,abc", createdAt: "2026-11-30T00:05:00Z" },
      ...many,
    ]);
    expect(sanitized).toHaveLength(MAX_RECENT_SHELLS);
    expect(sanitized[0]?.url).toBe("https://cdn.example/axonometric/15.png");
    expect(normalizeShellUrl("https://cdn.example/a.png?token=xyz#top")).toBe("https://cdn.example/a.png");
  });
});