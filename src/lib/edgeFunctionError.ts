export async function extractInvokeErrorMessage(error: unknown, fallback = "Generation failed"): Promise<string> {
  let message = error instanceof Error && error.message ? error.message : fallback;
  const response = (error as { context?: { clone?: () => { json: () => Promise<unknown> } } } | null)?.context;
  if (response?.clone) {
    try {
      const parsed = await response.clone().json() as { error?: unknown; message?: unknown };
      if (typeof parsed.error === "string" && parsed.error) message = parsed.error;
      else if (typeof parsed.message === "string" && parsed.message) message = parsed.message;
    } catch {
      // Keep the transport error when no JSON explanation is available.
    }
  }
  return message;
}
