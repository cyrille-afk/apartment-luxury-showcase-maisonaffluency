import { supabase } from "@/integrations/supabase/client";
import {
  collectDesignerAndProductNames,
  chunkProtectedDesignerContent,
  DESIGNER_TRANSLATION_FIELDS,
  designerContentSourceHash,
  protectDesignerContent,
  restoreDesignerContent,
  type DesignerContentSource,
  type DesignerTranslationField,
} from "./designerContentTranslation";

export interface DesignerTranslationProgress {
  running: boolean;
  completed: number;
  total: number;
  failed: number;
  currentName?: string;
}

export interface DesignerTranslationBatchResult {
  translated: number;
  skipped: number;
  failed: string[];
}

let rateChain: Promise<void> = Promise.resolve();
let nextRequestAt = 0;
const waitForRateSlot = () => {
  const turn = rateChain.then(async () => {
    const wait = Math.max(0, nextRequestAt - Date.now());
    if (wait) await new Promise<void>((resolve) => setTimeout(resolve, wait));
    nextRequestAt = Date.now() + 1050;
  });
  rateChain = turn;
  return turn;
};

async function fetchProductNames(): Promise<string[]> {
  const names: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("designer_curator_picks")
      .select("title")
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    names.push(...(data || []).map((row) => row.title).filter((title): title is string => Boolean(title)));
    if (!data || data.length < 1000) return names;
  }
}

async function translateField(text: string, names: string[]): Promise<string> {
  if (!text.trim()) return "";
  const protectedContent = protectDesignerContent(text, names);
  const translations: string[] = [];
  for (const chunk of chunkProtectedDesignerContent(protectedContent.text)) {
    if (!chunk.trim()) { translations.push(chunk); continue; }
    await waitForRateSlot();
    const { data, error } = await supabase.functions.invoke("translate-text", {
      body: { text: chunk, lang: "zh" },
    });
    if (error) throw error;
    const translated = (data as { translated?: string } | null)?.translated;
    if (!translated?.trim()) throw new Error("Empty translation");
    translations.push(translated);
  }
  return restoreDesignerContent(translations.join(""), protectedContent);
}

/**
 * Admin-only, resumable batch. Each designer is committed only after every
 * field translates and all protected names/markup survive restoration.
 */
export async function translateDesignerProfilesToChinese(
  designers: DesignerContentSource[],
  onProgress: (progress: DesignerTranslationProgress) => void,
): Promise<DesignerTranslationBatchResult> {
  const [{ data: existingRows, error: existingError }, productNames] = await Promise.all([
    supabase.from("designer_content_translations").select("designer_id, source_hash").eq("locale", "zh-CN"),
    fetchProductNames(),
  ]);
  if (existingError) throw existingError;
  const existing = new Map((existingRows || []).map((row) => [row.designer_id, row.source_hash]));
  const pending = designers.filter((designer) => existing.get(designer.id) !== designerContentSourceHash(designer));
  const names = collectDesignerAndProductNames(designers, productNames);
  const failed: string[] = [];
  let translatedCount = 0;

  onProgress({ running: true, completed: 0, total: pending.length, failed: 0 });
  let nextIndex = 0;
  let completed = 0;
  const worker = async () => {
    while (nextIndex < pending.length) {
      const index = nextIndex;
      nextIndex += 1;
      const designer = pending[index];
      if (!designer) continue;
      onProgress({ running: true, completed, total: pending.length, failed: failed.length, currentName: designer.name });
      try {
        const translatedFields = {} as Record<DesignerTranslationField, string>;
        for (const field of DESIGNER_TRANSLATION_FIELDS) {
          translatedFields[field] = await translateField(designer[field] || "", names);
        }
        const { error } = await supabase.from("designer_content_translations").upsert({
          designer_id: designer.id,
          locale: "zh-CN",
          source_hash: designerContentSourceHash(designer),
          ...translatedFields,
          updated_at: new Date().toISOString(),
        });
        if (error) throw error;
        translatedCount += 1;
      } catch (error) {
        console.error(`[designer-translation] ${designer.slug}`, error);
        failed.push(designer.name);
      }
      completed += 1;
      onProgress({ running: true, completed, total: pending.length, failed: failed.length, currentName: designer.name });
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, pending.length) }, () => worker()));

  onProgress({ running: false, completed: pending.length, total: pending.length, failed: failed.length });
  return { translated: translatedCount, skipped: designers.length - pending.length, failed };
}
