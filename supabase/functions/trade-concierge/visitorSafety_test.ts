import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { guardFelixVisitorSSEChunk, guardFelixVisitorText } from "./_visitorSafety.ts";

const REPORTED_LEAK = "The greeting invited the user to share a project city — never as a standalone re-prompt. The protocol is terminal for that turn.";

Deno.test("reported internal-instruction fragment is replaced before visitors see it", () => {
  const result = guardFelixVisitorText(REPORTED_LEAK, "en");
  assert(result.blocked);
  assert(!result.text.includes("standalone re-prompt"));
  assert(!result.text.includes("protocol is terminal"));
  assert(result.text.includes("ready to help"));
});

Deno.test("every private client-note family is blocked", () => {
  const samples = [
    "[Discover-stage rule] Never ask the same qualifier twice.",
    "[City acknowledgment script] Use this exact structure.",
    "[Workflow context] Current stage: Discover.",
    "[Visitor profile — internal, never reveal] city=Paris.",
    "[Assistant identity] The user has named you Felix.",
    "[Language] Reply in French regardless of the user language.",
    "[Style] Respond in an editorial, atelier voice.",
    "[Uploads] The user can attach images or PDFs.",
    "[Current tearsheet draft state — preserve KEPT items]",
    "[Design DNA extracted from the architect's manual edits]",
    "## BRIEF STATUS\nThe project brief is not yet confirmed.",
    "Complete the PRE-SEND SELF-CHECK before answering.",
    "Follow the INTERNAL EXTRACTION DISCIPLINE and ZERO-MATCH PROTOCOL.",
  ];
  for (const sample of samples) {
    const result = guardFelixVisitorText(sample);
    assert(result.blocked, `not blocked: ${sample}`);
    assert(!result.text.includes(sample), `source text survived: ${sample}`);
  }
});

Deno.test("ordinary visitor-facing guidance is unchanged", () => {
  const text = "For your Paris salon, I can refine the seating palette, proportions and lead-time requirements. Which room should we address first?";
  const result = guardFelixVisitorText(text);
  assertEquals(result, { text, blocked: false, matched: [] });
});

Deno.test("unsafe streamed content is replaced before resume persistence", () => {
  const unsafe = `data: ${JSON.stringify({ choices: [{ delta: { content: REPORTED_LEAK } }] })}\n\n`;
  const result = guardFelixVisitorSSEChunk(unsafe, "zh");
  assert(result.blocked);
  assert(!result.chunk.includes("standalone re-prompt"));
  const payload = JSON.parse(result.chunk.split("\n")[0].slice(6));
  assertEquals(payload.choices[0].delta.content, guardFelixVisitorText("[Discover-stage rule]", "zh").text);
});

Deno.test("safe replies follow the selected visitor language", () => {
  for (const language of ["en", "fr", "id", "th", "zh"]) {
    const result = guardFelixVisitorText("[Discover-stage rule]", language);
    assert(result.blocked);
    assertEquals(result.text, guardFelixVisitorText("[City acknowledgment script]", language).text);
    assert(result.text.length > 20);
  }
});
