import { describe, expect, it } from "vitest";
import { extractInvokeErrorMessage } from "./edgeFunctionError";

describe("edge function error details", () => {
  it("shows the architecture rejection returned by the generator", async () => {
    const error = Object.assign(new Error("Edge Function returned a non-2xx status code"), {
      context: { clone: () => ({ json: async () => ({ error: "The generated room did not match your crop after 3 attempts. Your current room is unchanged." }) }) },
    });
    await expect(extractInvokeErrorMessage(error)).resolves.toBe("The generated room did not match your crop after 3 attempts. Your current room is unchanged.");
  });

  it("keeps the transport message when no JSON detail exists", async () => {
    await expect(extractInvokeErrorMessage(new Error("Network unavailable"))).resolves.toBe("Network unavailable");
  });
});
