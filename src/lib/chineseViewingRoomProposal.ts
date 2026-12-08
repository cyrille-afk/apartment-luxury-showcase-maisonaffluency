import { CHINESE_VIEWING_ROOM_TEXT } from "./chineseViewingRoomTranslations";

/** Only presentation labels and recorded numeric qualifiers; catalogue names remain opaque. */
export const chineseProposalCopy = (source: string) => CHINESE_VIEWING_ROOM_TEXT[source] ?? source;

export function chineseProposalLeadTime(value: string | null | undefined): string {
  const text = value?.trim();
  if (!text || /^to be confirmed$/i.test(text)) return "待确认";
  if (/^in stock$/i.test(text)) return "现货";
  return text.replace(/^(\d+(?:\s*[-–]\s*\d+)?)\s*(weeks?|days?|months?)$/i, (_match, count: string, unit: string) => `${count} ${/^week/i.test(unit) ? "周" : /^day/i.test(unit) ? "天" : "个月"}`);
}

export function chineseProposalSpecs(specs: string): string {
  return specs.replace(/\b(\d+)\s*Bed(?:room)?s?\b/gi, "$1 卧室")
    .replace(/\bSample layout\b/gi, "示例布局")
    .replace(/\bResidence\s+(\d+)\s+reference plan\b/gi, "住宅 $1 参考平面图");
}

export function chineseProposalFinishLabel(label: string): string {
  const inner = label.replace(/^Select (?:Your|The) /i, "");
  return chineseProposalCopy(inner);
}

export function chineseProposalFinishName(name: string): string {
  const fallback = name.match(/^Selected (.+) — name to be confirmed$/);
  return fallback ? `所选${fallback[1] === "material" ? "材质" : chineseProposalCopy(fallback[1])} — 名称待确认` : name;
}