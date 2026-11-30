import { generateResponse } from "npm:@lovable.dev/ai-gateway@0.1.15";
import { logAiUsage } from "./aiUsage.ts";
import {
  parseDetectedRoomHotspots,
  roomHotspotDetectionPrompt,
  roomHotspotDetectionSchema,
  type DetectedRoomHotspot,
  type RoomHotspotDetectionPiece,
} from "./roomHotspots.ts";

const HOTSPOT_MODEL = "openai/gpt-6-astra";

/** Fast structured vision pass: identify visible furniture centers without generating an image. */
export async function detectRoomHotspots(
  imageUrl: string,
  pieces: RoomHotspotDetectionPiece[],
): Promise<DetectedRoomHotspot[]> {
  if (!imageUrl || !Array.isArray(pieces) || pieces.length < 1 || pieces.length > 50) {
    throw new Error("Choose a furnished room image and between 1 and 50 active pieces.");
  }
  if (pieces.some(piece => !piece?.product_name?.trim())) throw new Error("Every hotspot needs an active piece name.");
  const response = await generateResponse({
    model: HOTSPOT_MODEL,
    reasoning: { effort: "low" },
    text: {
      format: {
        type: "json_schema",
        name: "room_furniture_hotspots",
        schema: roomHotspotDetectionSchema as unknown as Record<string, unknown>,
        strict: true,
      },
    },
    input: [{
      role: "user",
      content: [
        { type: "input_text", text: roomHotspotDetectionPrompt(pieces) },
        { type: "input_image", image_url: imageUrl, detail: "high" },
      ],
    }],
  }, { maxRetries: 1 });
  const usage = (response as { usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number } }).usage;
  logAiUsage({
    feature: "room-hotspot-detection",
    model: HOTSPOT_MODEL,
    usage: usage ? { prompt_tokens: usage.input_tokens, completion_tokens: usage.output_tokens, total_tokens: usage.total_tokens } : null,
  }).catch(() => {});
  const rawText = (response as { output_text?: string; output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }> }).output_text
    ?? (response as { output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }> }).output
      ?.flatMap(item => item.content ?? [])
      .find(part => part.type === "output_text" && typeof part.text === "string")?.text;
  if (!rawText) throw new Error("The furniture-center check returned no coordinates.");
  return parseDetectedRoomHotspots(rawText, pieces);
}
