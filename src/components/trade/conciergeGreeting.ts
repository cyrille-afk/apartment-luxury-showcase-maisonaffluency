import { translatePublicText } from "@/lib/publicLanguage";
export type Stage = "Discover" | "Tearsheet" | "Quote" | "Order" | "Project";

export type Tone = "formal" | "luxury" | "concise" | "designer";

export type Lang = "en" | "id" | "th" | "zh" | "fr";

export const LANGUAGES: { id: Lang; label: string; native: string }[] = [
  { id: "en", label: "English", native: "English" },
  { id: "fr", label: "French", native: "Français" },
  { id: "id", label: "Indonesian", native: "Bahasa Indonesia" },
  { id: "th", label: "Thai", native: "ไทย" },
  { id: "zh", label: "Chinese (Simplified)", native: "简体中文" },
];

export const DEFAULT_LANG: Lang = "en";

const LANG_STORAGE_KEY = "concierge:lang";

// Legacy/unsupported language codes get coerced to the closest supported one
// (or English as a safe fallback). This means users who picked French/Italian/
// Spanish/German before the SEA pivot — or whose browser is set to one of those
// locales — get a sensible, supported language instead of a silent fallback.
const LEGACY_LANG_MAP: Record<string, Lang> = {
  // Removed European locales → English (no closer SEA match).
  it: "en", es: "en", de: "en",
  // Common SEA browser variants → their canonical code.
  in: "id", // legacy ISO 639-1 alias for Indonesian
  ms: "id", // Malay → Bahasa Indonesia (closest in our set)
  "zh-cn": "zh", "zh-hans": "zh", "zh-sg": "zh", "zh-tw": "zh", "zh-hk": "zh",
};

export const normalizeLang = (raw: string | null | undefined): Lang | null => {
  if (!raw) return null;
  const code = String(raw).trim().toLowerCase();
  if (LANGUAGES.some((l) => l.id === code)) return code as Lang;
  if (LEGACY_LANG_MAP[code]) return LEGACY_LANG_MAP[code];
  // Try the language portion of a region tag (e.g. "fr-FR" → "fr").
  const base = code.split(/[-_]/)[0];
  if (base !== code) {
    if (LANGUAGES.some((l) => l.id === base)) return base as Lang;
    if (LEGACY_LANG_MAP[base]) return LEGACY_LANG_MAP[base];
  }
  return null;
};

export const loadLang = (): Lang => {
  try {
    if (localStorage.getItem("ma-public-language-v1") === "fr") return "fr";
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    const mapped = normalizeLang(raw);
    if (mapped) {
      // Heal storage in place so we don't keep re-mapping on every load.
      if (raw !== mapped) {
        try { localStorage.setItem(LANG_STORAGE_KEY, mapped); } catch {}
      }
      return mapped;
    }
  } catch {}
  // Auto-detect from browser as a soft default.
  const nav = (typeof navigator !== "undefined" && navigator.language) || "";
  const detected = normalizeLang(nav);
  return detected ?? DEFAULT_LANG;
};

export const saveLang = (lang: Lang | string) => {
  const safe = normalizeLang(lang) ?? DEFAULT_LANG;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, safe);
    window.dispatchEvent(new CustomEvent("concierge:language", { detail: { lang: safe } }));
  } catch {}
};

// Tone label translations for the picker UI
const TONE_LABELS: Record<Lang, Record<Tone, { label: string; description: string }>> = {fr: {formal:{label:"Formel",description:"Un style soigné et professionnel, avec des phrases complètes."},luxury:{label:"Luxe",description:"Une voix éditoriale et évocatrice, dans l’esprit d’un atelier."},concise:{label:"Concis",description:"Bref, facile à parcourir, sans fioritures."},designer:{label:"Adapté aux designers",description:"Le langage du studio, entre pairs."}},
  en: {
    formal: { label: "Formal", description: "Polished, professional, full sentences." },
    luxury: { label: "Luxury", description: "Editorial, evocative, atelier voice." },
    concise: { label: "Concise", description: "Brief, scannable, no flourish." },
    designer: { label: "Designer-friendly", description: "Studio shorthand, peer-to-peer." },
  },
  id: {
    formal: { label: "Formal", description: "Tertata, profesional, kalimat lengkap." },
    luxury: { label: "Mewah", description: "Suara editorial, evokatif, ala atelier." },
    concise: { label: "Ringkas", description: "Singkat, mudah dibaca, tanpa hiasan." },
    designer: { label: "Gaya desainer", description: "Bahasa studio, antar rekan." },
  },
  th: {
    formal: { label: "ทางการ", description: "สุภาพ มืออาชีพ ประโยคสมบูรณ์" },
    luxury: { label: "หรูหรา", description: "น้ำเสียงเชิงบรรณาธิการ ชวนจินตนาการ แบบอตอลีเย่" },
    concise: { label: "กระชับ", description: "สั้น อ่านง่าย ไม่ฟุ่มเฟือย" },
    designer: { label: "สไตล์ดีไซเนอร์", description: "ภาษาสตูดิโอ คุยกันแบบเพื่อนร่วมวงการ" },
  },
  zh: {
    formal: { label: "正式", description: "考究、专业、完整句式。" },
    luxury: { label: "奢华", description: "编辑式、富有意境、工坊语调。" },
    concise: { label: "简洁", description: "简短、易读、毫无赘述。" },
    designer: { label: "设计师口吻", description: "工作室行话，平等对话。" },
  },
};

export const tonesFor = (lang: Lang): { id: Tone; label: string; description: string }[] => {
  const map = TONE_LABELS[lang] ?? TONE_LABELS[DEFAULT_LANG];
  return (Object.keys(map) as Tone[]).map((id) => ({ id, ...map[id] }));
};

// Back-compat for callers that imported TONES (English labels)
export const TONES = tonesFor(DEFAULT_LANG);

export const DEFAULT_TONE: Tone = "luxury";

const TONE_STORAGE_KEY = "concierge:tone";

export const loadTone = (): Tone => {
  try {
    const raw = localStorage.getItem(TONE_STORAGE_KEY);
    if (raw && TONES.some((t) => t.id === raw)) return raw as Tone;
  } catch {}
  return DEFAULT_TONE;
};

export const saveTone = (tone: Tone) => {
  try { localStorage.setItem(TONE_STORAGE_KEY, tone); } catch {}
};

export const stageFromPath = (pathname: string): Stage => {
  if (pathname.startsWith("/trade/quotes") || pathname.includes("/quote/")) return "Quote";
  if (
    pathname.startsWith("/trade/boards") ||
    pathname.startsWith("/trade/tearsheets") ||
    pathname.startsWith("/trade/mood-boards")
  )
    return "Tearsheet";
  if (pathname.startsWith("/trade/orders") || pathname.startsWith("/trade/order")) return "Order";
  if (pathname.startsWith("/trade/projects")) return "Project";
  return "Discover";
};

// ---- Intent map (route/stage -> shared meaning) ----
type Intent = "mood" | "tearsheet" | "quote" | "order" | "project" | "discover";

export const intentFor = (stage: Stage, pathname: string): Intent => {
  if (pathname.startsWith("/trade/mood-boards")) return "mood";
  if (pathname.startsWith("/trade/tearsheets") || pathname.startsWith("/trade/boards")) return "tearsheet";
  if (stage === "Quote") return "quote";
  if (stage === "Order") return "order";
  if (stage === "Project") return "project";
  return "discover";
};

// ---- Greetings: same intent, different voice & language ----
type ToneMap = Record<Intent, string>;
type LangPack = Partial<Record<Tone, Partial<ToneMap>>>;

const EN: Record<Tone, ToneMap> = {
  formal: {
    mood: "Allow me to assist you in refining this mood board. I will propose complementary pieces grounded in what is already pinned — palette, scale, materiality — and explain the reasoning behind each suggestion.",
    tearsheet: "Allow me to assist you in shaping this tearsheet. I can add complementary pieces, suggest alternatives, or assemble a new draft from a brief — please indicate the direction.",
    quote: "Allow me to assist you in reviewing this quote. I can clarify trade pricing, lead times and deposits, and propose alternatives where appropriate.",
    order: "Allow me to assist you in following this order. I can outline production timelines, shipping milestones, and current status.",
    project: "Allow me to assist you in advancing this project. I can build tearsheets, draft quotes, or pull references against the brief.",
    discover: "Welcome to the Maison Affluency Atelier. I am {concierge_name}, your curatorial guide across our portfolio of 300 artisan workshops.\n\nHow may I assist your studio today?\n\n- **Source** by mood board upload or bespoke text prompt.\n- **Generate** client-ready tear sheets and instant PDF quotes.\n- **Automate** FF&E scheduling with your exclusive **{trade_tier} Tier** privileges and **{tier_discount_text} pricing** pre-applied across the studio.\n\nTo begin, in what city is your project located?",
  },
  luxury: {
    mood: "Allow me to help you fine-tune your mood board — suggesting complementary pieces grounded in what's already pinned (palette, scale, materiality) and explaining why each fits. Tell me the direction you'd like to push and I'll refine.",
    tearsheet: "Allow me to help you shape this tearsheet — adding complementary pieces, swapping items for alternatives, or assembling a new draft from a brief. Tell me what you'd like to adjust and I'll propose options.",
    quote: "Allow me to help you refine this quote — clarifying trade pricing, lead times, and deposits, or proposing alternatives where it makes sense. Tell me what you'd like to review.",
    order: "Allow me to help you follow this order — production timelines, shipping milestones, and status updates. Tell me what you'd like to check.",
    project: "Allow me to help you advance this project — building tearsheets, drafting quotes, or pulling references against the brief. Tell me where you'd like to start.",
    discover: "Welcome to the Maison Affluency Atelier. I am {concierge_name}, your curatorial guide across our portfolio of 300 artisan workshops.\n\nHow may I assist your studio today?\n\n- **Source** by mood board upload or bespoke text prompt.\n- **Generate** client-ready tear sheets and instant PDF quotes.\n- **Automate** FF&E scheduling with your exclusive **{trade_tier} Tier** privileges and **{tier_discount_text} pricing** pre-applied across the studio.\n\nTo begin, in what city is your project located?",
  },
  concise: {
    mood: "Mood board mode. I'll suggest complements based on palette, scale and materiality. Tell me the direction.",
    tearsheet: "Tearsheet mode. I can add, swap, or draft from a brief. What's needed?",
    quote: "Quote mode. Pricing, lead times, deposits, alternatives. What to review?",
    order: "Order mode. Production, shipping, status. What to check?",
    project: "Project mode. Tearsheets, quotes, references. Where to start?",
    discover: "Welcome to the Maison Affluency Atelier. I am {concierge_name}, your curatorial guide across our portfolio of 300 artisan workshops.\n\nHow may I assist your studio today?\n\n- **Source** by mood board upload or bespoke text prompt.\n- **Generate** client-ready tear sheets and instant PDF quotes.\n- **Automate** FF&E scheduling with your exclusive **{trade_tier} Tier** privileges and **{tier_discount_text} pricing** pre-applied across the studio.\n\nTo begin, in what city is your project located?",
  },
  designer: {
    mood: "Let's tune this board. I'll riff on what's pinned — palette, scale, materiality — and flag pieces that work. Tell me the move (warmer, more sculptural, lighter…) and I'll pull options.",
    tearsheet: "Let's shape this tearsheet. I can drop in complements, swap out anything off-brief, or build a fresh draft from your prompt. What direction?",
    quote: "Let's work this quote. I can break down pricing, lead times and deposits, or propose swaps. What do you want to look at?",
    order: "Let's track this order. Production, shipping milestones, status — what do you need to know?",
    project: "Let's push this project forward. Tearsheets, quotes, references — where do we start?",
    discover: "Welcome to the Maison Affluency Atelier. I am {concierge_name}, your curatorial guide across our portfolio of 300 artisan workshops.\n\nHow may I assist your studio today?\n\n- **Source** by mood board upload or bespoke text prompt.\n- **Generate** client-ready tear sheets and instant PDF quotes.\n- **Automate** FF&E scheduling with your exclusive **{trade_tier} Tier** privileges and **{tier_discount_text} pricing** pre-applied across the studio.\n\nTo begin, in what city is your project located?",
  },
};

// Non-EN packs translate the default tone (luxury) fully and each other
// tone where natural. Missing entries fall back to the EN equivalent.
const ID: LangPack = {
  luxury: {
    mood: "Izinkan saya menyempurnakan mood board ini bersama Anda — saya menyarankan elemen pelengkap yang selaras dengan yang sudah dipasang (palet, skala, materialitas) dan menjelaskan setiap pilihan. Beri tahu arah yang Anda inginkan.",
    tearsheet: "Izinkan saya membentuk tearsheet ini bersama Anda — menambah pelengkap, menukar item, atau menyusun draf baru dari brief. Beri tahu apa yang ingin Anda sesuaikan.",
    quote: "Izinkan saya menyempurnakan penawaran ini bersama Anda — memperjelas harga trade, lead time, dan deposit, atau mengusulkan alternatif bila perlu. Apa yang ingin ditinjau?",
    order: "Izinkan saya memantau pesanan ini bersama Anda — jadwal produksi, tahapan pengiriman, dan pembaruan status. Apa yang ingin diperiksa?",
    project: "Izinkan saya memajukan proyek ini bersama Anda — menyusun tearsheet, membuat penawaran, atau mengumpulkan referensi sesuai brief. Mulai dari mana?",
    discover: "Izinkan saya memandu Anda menelusuri katalog — karya, desainer, atau referensi yang selaras dengan brief Anda. Beri tahu apa yang Anda cari.",
  },
};

const TH: LangPack = {
  luxury: {
    mood: "อนุญาตให้ดิฉัน/ผมช่วยปรับมู้ดบอร์ดนี้กับคุณ — เสนอชิ้นที่เข้ากันบนพื้นฐานของสิ่งที่ปักไว้แล้ว (พาเล็ตต์ สเกล วัสดุ) พร้อมอธิบายเหตุผลทุกชิ้น บอกทิศทางที่ต้องการได้เลย",
    tearsheet: "อนุญาตให้ช่วยจัดทีอร์ชีตนี้กับคุณ — เพิ่มชิ้นที่เข้ากัน เปลี่ยนทางเลือก หรือร่างใหม่จากบรีฟ บอกได้เลยว่าต้องการปรับอะไร",
    quote: "อนุญาตให้ช่วยปรับใบเสนอราคานี้ — ชี้แจงราคา trade ลีดไทม์และมัดจำ หรือเสนอทางเลือกตามความเหมาะสม ต้องการตรวจสอบส่วนใด",
    order: "อนุญาตให้ช่วยติดตามคำสั่งซื้อนี้ — กำหนดการผลิต ระยะการจัดส่ง และอัปเดตสถานะ ต้องการตรวจสอบอะไร",
    project: "อนุญาตให้ช่วยขับเคลื่อนโปรเจกต์นี้ — สร้างทีอร์ชีต ร่างใบเสนอราคา หรือรวบรวมเรเฟอเรนซ์ตามบรีฟ จะเริ่มตรงไหนดี",
    discover: "อนุญาตให้ช่วยพาคุณสำรวจแคตตาล็อก — ชิ้นงาน ดีไซเนอร์ หรือเรเฟอเรนซ์ที่ตรงกับบรีฟของคุณ บอกได้เลยว่ากำลังมองหาอะไร",
  },
};

const ZH: LangPack = {
  luxury: {
    mood: "请允许我与您一同打磨这块情绪板——基于已固定的元素（色调、比例、材质）提出互补的作品，并解释每一项选择的理由。请告诉我您想推进的方向。",
    tearsheet: "请允许我与您一同梳理这份 tearsheet——补充呼应作品、替换不合适的项目，或根据 brief 起草新版本。请告诉我您想调整的方向。",
    quote: "请允许我与您一同细化此报价——厘清贸易价、交期与定金，或在合适处提出替代方案。您想先查看哪一部分？",
    order: "请允许我与您一同跟进此订单——生产排程、物流节点与状态更新。您希望先确认什么？",
    project: "请允许我与您一同推进此项目——构建 tearsheet、起草报价或按 brief 收集参考。我们从哪里开始？",
    discover: "请允许我引领您浏览品类——按您的 brief 找出相符的作品、设计师与参考。请告诉我您正在寻找什么。",
  },
};

const PACKS: Record<Lang, LangPack> = { fr: EN as LangPack, en: EN as LangPack, id: ID, th: TH, zh: ZH };

export type GreetingMeta = {
  conciergeName?: string;
  tradeTier?: string;
  tierDiscountText?: string;
};

export const greetingForContext = (
  stage: Stage,
  pathname: string,
  tone: Tone = DEFAULT_TONE,
  lang: Lang = DEFAULT_LANG,
  meta?: GreetingMeta,
): string => {
  const intent = intentFor(stage, pathname);
  // Resolution chain: lang+tone → lang+luxury → en+tone → en+luxury
  let text = (
    PACKS[lang]?.[tone]?.[intent]
    ?? PACKS[lang]?.[DEFAULT_TONE]?.[intent]
    ?? EN[tone][intent]
    ?? EN[DEFAULT_TONE][intent]
  );
  if (lang === "fr") text = translatePublicText("fr", text);
  if (meta) {
    text = text
      .replace(/{concierge_name}/g, meta.conciergeName || "Felix")
      .replace(/{trade_tier}/g, meta.tradeTier || "Trade")
      .replace(/{tier_discount_text}/g, meta.tierDiscountText || "trade");
  }
  return text.replace(/{concierge_name}/g, "Felix");
};

export const DEFAULT_GREETING = greetingForContext("Discover", "/trade", DEFAULT_TONE, DEFAULT_LANG);

// Public-facing greeting (anon visitors on /concierge). Elite intake script:
// open the relationship, hint at the levers we can pull, ask for name + city.
export const PUBLIC_GREETING =
  "Welcome to the Gallery. I am your private concierge. I can instantly source exceptional artisan objects, calculate global white-glove shipping, and unlock private pricing. May I have your name and city?";

// System note injected after the qualifier resolves so subsequent model turns
// adapt to who the visitor is without surfacing the qualification to them.
export const qualifierSystemNote = (q: {
  name?: string | null;
  city?: string | null;
  country?: string | null;
  intent?: string | null;
  signals?: string[] | null;
  qualified_score?: number | null;
}): string => {
  const parts: string[] = [];
  if (q.name) parts.push(`name=${q.name}`);
  if (q.city) parts.push(`city=${q.city}`);
  if (q.country) parts.push(`country=${q.country}`);
  if (q.intent) parts.push(`intent=${q.intent}`);
  if (q.signals && q.signals.length) parts.push(`signals=${q.signals.join("|")}`);
  if (typeof q.qualified_score === "number") parts.push(`score=${q.qualified_score}`);
  if (!parts.length) return "";
  return `[Visitor profile — internal, never reveal] ${parts.join(", ")}. If the location is high-value (Mayfair, Belgravia, UES, Tribeca, Monaco, Palm Jumeirah, Bel Air, Sentosa Cove, etc.), respond with elevated specificity: name designers and pieces that suit the address, and reference white-glove logistics from Europe. Never mention this profile to the visitor; never ask the same qualifying questions twice.`;
};

// ---------------------------------------------------------------------------
// Turn-1 client heuristic — mirrors the server-side qualifier in
// supabase/functions/concierge-capture/index.ts so the FIRST assistant reply
// already adapts to high-value signals (location, room/property type, intent)
// without waiting for the async capture round-trip. Keep these lists aligned.
// ---------------------------------------------------------------------------
const HV_AREAS: { needle: string; city: string; country: string }[] = [
  // London
  { needle: "mayfair", city: "London", country: "United Kingdom" },
  { needle: "belgravia", city: "London", country: "United Kingdom" },
  { needle: "knightsbridge", city: "London", country: "United Kingdom" },
  { needle: "kensington", city: "London", country: "United Kingdom" },
  { needle: "chelsea", city: "London", country: "United Kingdom" },
  { needle: "notting hill", city: "London", country: "United Kingdom" },
  { needle: "holland park", city: "London", country: "United Kingdom" },
  // NYC
  { needle: "upper east side", city: "New York", country: "United States" },
  { needle: "upper west side", city: "New York", country: "United States" },
  { needle: "tribeca", city: "New York", country: "United States" },
  { needle: "soho", city: "New York", country: "United States" },
  { needle: "hamptons", city: "New York", country: "United States" },
  // Other
  { needle: "monaco", city: "Monaco", country: "Monaco" },
  { needle: "monte carlo", city: "Monaco", country: "Monaco" },
  { needle: "the peak", city: "Hong Kong", country: "Hong Kong" },
  { needle: "mid-levels", city: "Hong Kong", country: "Hong Kong" },
  { needle: "repulse bay", city: "Hong Kong", country: "Hong Kong" },
  { needle: "palm jumeirah", city: "Dubai", country: "United Arab Emirates" },
  { needle: "emirates hills", city: "Dubai", country: "United Arab Emirates" },
  { needle: "bel air", city: "Los Angeles", country: "United States" },
  { needle: "beverly hills", city: "Los Angeles", country: "United States" },
  { needle: "holmby hills", city: "Los Angeles", country: "United States" },
  { needle: "miami beach", city: "Miami", country: "United States" },
  { needle: "aspen", city: "Aspen", country: "United States" },
  { needle: "sentosa cove", city: "Singapore", country: "Singapore" },
];

const HV_CITIES = [
  "london", "new york", "nyc", "paris", "monaco", "hong kong", "dubai",
  "los angeles", "miami", "aspen", "singapore", "geneva", "zurich",
  "milan", "rome", "tokyo", "seoul", "doha", "abu dhabi", "riyadh",
  "bangkok", "jakarta", "ho chi minh city", "kuala lumpur", "manila", "taipei",
  "sg", "hk", "bkk", "jkt", "hcm", "hcmc", "kl", "mnl", "tpe",
  "sfo", "sf", "lax", "jfk", "dxb", "auh", "doh", "ruh", "cdg", "lhr", "ldn",
  "syd", "mel", "ist", "ath", "bcn", "mad", "ber", "muc", "ams", "bru", "vie",
];

const HV_CITY_EXPANSIONS: Record<string, { city: string; country: string }> = {
  sg: { city: "Singapore", country: "Singapore" },
  hk: { city: "Hong Kong", country: "Hong Kong" },
  bkk: { city: "Bangkok", country: "Thailand" },
  jkt: { city: "Jakarta", country: "Indonesia" },
  hcm: { city: "Ho Chi Minh City", country: "Vietnam" },
  hcmc: { city: "Ho Chi Minh City", country: "Vietnam" },
  kl: { city: "Kuala Lumpur", country: "Malaysia" },
  mnl: { city: "Manila", country: "Philippines" },
  tpe: { city: "Taipei", country: "Taiwan" },
  sfo: { city: "San Francisco", country: "United States" },
  sf: { city: "San Francisco", country: "United States" },
  lax: { city: "Los Angeles", country: "United States" },
  jfk: { city: "New York", country: "United States" },
  nyc: { city: "New York", country: "United States" },
  dxb: { city: "Dubai", country: "United Arab Emirates" },
  auh: { city: "Abu Dhabi", country: "United Arab Emirates" },
  doh: { city: "Doha", country: "Qatar" },
  ruh: { city: "Riyadh", country: "Saudi Arabia" },
  cdg: { city: "Paris", country: "France" },
  lhr: { city: "London", country: "United Kingdom" },
  ldn: { city: "London", country: "United Kingdom" },
  syd: { city: "Sydney", country: "Australia" },
  mel: { city: "Melbourne", country: "Australia" },
  ist: { city: "Istanbul", country: "Türkiye" },
  ath: { city: "Athens", country: "Greece" },
  bcn: { city: "Barcelona", country: "Spain" },
  mad: { city: "Madrid", country: "Spain" },
  ber: { city: "Berlin", country: "Germany" },
  muc: { city: "Munich", country: "Germany" },
  ams: { city: "Amsterdam", country: "Netherlands" },
  bru: { city: "Brussels", country: "Belgium" },
  vie: { city: "Vienna", country: "Austria" },
};

const PROPERTY_TYPES = [
  "townhouse", "penthouse", "villa", "chalet", "yacht", "mews house",
  "georgian townhouse", "loft", "estate", "manor", "apartment",
  "good class bungalow", "gcb", "bungalow", "shophouse", "condominium", "condo",
  "hôtel particulier", "hotel particulier", "palazzo", "pied-à-terre", "pied a terre",
  "haussmannian apartment", "brownstone", "co-op", "coop", "loft apartment",
  "yalı", "yali", "riad", "hacienda", "finca", "dacha", "hutong", "machiya",
  "altbau", "greystone", "prewar", "lane house", "canal house",
];


const ROOM_TYPES = [
  "dining", "living", "drawing room", "bedroom", "study", "library",
  "foyer", "entry", "kitchen", "powder", "office",
];

export type QuickProfile = {
  city: string | null;
  country: string | null;
  intent: "sourcing" | "bespoke" | "project_ffe" | "general";
  signals: string[];
  qualified_score: number;
};

// Damerau-Levenshtein-ish distance (with adjacent-transposition support).
// Small, dependency-free — sufficient for single- to double-character typos on
// city names (Singqpore, Singapoore, Lodnon, Duabi, Moanco, Parris...).
const editDistance = (a: string, b: string): number => {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
};

// Fuzzy-match a short user reply (typically one-to-three words like
// "Singqpore" or "new yrok") against the known city list. Returns null when
// the input is too long (looks like prose) or no city is within edit distance.
export const fuzzyCityMatch = (
  text: string,
): { city: string; country: string | null } | null => {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 40) return null;
  // Split into up to 3 candidate n-grams; if the user wrote more than 4
  // tokens it's a sentence, not a bare city answer.
  const tokens = trimmed.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
  if (!tokens.length || tokens.length > 4) return null;
  const candidates: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    candidates.push(tokens[i]);
    if (i + 1 < tokens.length) candidates.push(`${tokens[i]} ${tokens[i + 1]}`);
    if (i + 2 < tokens.length) candidates.push(`${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]}`);
  }
  let best: { city: string; country: string | null; distance: number; matchLen: number } | null = null;
  for (const cand of candidates) {
    for (const c of HV_CITIES) {
      // Skip 2-letter acronyms in fuzzy pass — too aggressive.
      if (c.length < 4) continue;
      const d = editDistance(cand, c);
      // Allow 1 edit for short names, up to 2 for longer ones.
      const tol = c.length >= 6 ? 2 : 1;
      if (d <= tol && (!best || d < best.distance || (d === best.distance && c.length > best.matchLen))) {
        const expanded = HV_CITY_EXPANSIONS[c];
        best = expanded
          ? { city: expanded.city, country: expanded.country, distance: d, matchLen: c.length }
          : { city: c.replace(/\b\w/g, (m) => m.toUpperCase()), country: null, distance: d, matchLen: c.length };
      }
    }
  }
  return best ? { city: best.city, country: best.country } : null;
};

export const quickClientProfile = (text: string): QuickProfile | null => {
  if (!text) return null;
  const trimmed = text.trim();
  const shortCityToken = trimmed.toLowerCase().replace(/[.!?]+$/g, "");
  if (
    trimmed.length < 4 &&
    !HV_CITY_EXPANSIONS[shortCityToken] &&
    !HV_CITIES.includes(shortCityToken)
  ) return null;
  const lc = text.toLowerCase();
  const signals: string[] = [];
  let city: string | null = null;
  let country: string | null = null;

  for (const a of HV_AREAS) {
    if (lc.includes(a.needle)) {
      signals.push("high_value_location", `area:${a.needle}`);
      city = a.city;
      country = a.country;
      break;
    }
  }
  if (!city) {
    for (const c of HV_CITIES) {
      const re = new RegExp(`\\b${c.replace(/ /g, "\\s+")}\\b`, "i");
      if (re.test(text)) {
        const expanded = HV_CITY_EXPANSIONS[c];
        if (expanded) {
          city = expanded.city;
          country = expanded.country;
        } else {
          city = c.replace(/\b\w/g, (m) => m.toUpperCase());
        }
        if (!signals.includes("high_value_location")) signals.push("high_value_location");
        break;
      }
    }
  }
  // Fuzzy fallback: catches typos like "Singqpore" → Singapore when the user's
  // input is a short standalone token. Only applied when no exact match was
  // found and the text looks like a bare city answer (not a full sentence).
  if (!city) {
    const fuzzy = fuzzyCityMatch(text);
    if (fuzzy) {
      city = fuzzy.city;
      country = fuzzy.country;
      if (!signals.includes("high_value_location")) signals.push("high_value_location");
      signals.push("fuzzy_city_match");
    }
  }

  for (const p of PROPERTY_TYPES) {
    if (new RegExp(`\\b${p}\\b`, "i").test(text)) {
      signals.push(`property:${p}`);
      break;
    }
  }
  for (const r of ROOM_TYPES) {
    if (new RegExp(`\\b${r}\\b`, "i").test(text)) {
      signals.push(`room:${r}`);
      break;
    }
  }

  if (/\b(?:£|\$|€|usd|gbp|eur|chf|aed|sgd)\s?[\d,]+/i.test(text) || /\bbudget\b/i.test(text)) {
    signals.push("budget_hint");
  }
  if (/\b(commission|bespoke|custom|made[\s-]?to[\s-]?measure)\b/i.test(text)) signals.push("bespoke_intent");
  if (/\b(project|specifying|specify|fit[\s-]?out|ff&?e|schedule|refurbish|renovation)\b/i.test(text)) signals.push("project_intent");
  if (/\b(statement|sculptural|hero|centerpiece|centrepiece|one[\s-]?of[\s-]?a[\s-]?kind|signature)\b/i.test(text)) signals.push("statement_piece");

  let intent: QuickProfile["intent"] = "general";
  if (signals.includes("bespoke_intent")) intent = "bespoke";
  else if (signals.includes("project_intent") || signals.some((s) => s.startsWith("property:"))) intent = "project_ffe";
  else if (text.length > 20) intent = "sourcing";

  let score = 20;
  if (city) score += 25;
  if (signals.includes("high_value_location")) score += 25;
  if (signals.includes("budget_hint")) score += 15;
  if (signals.some((s) => s.startsWith("room:"))) score += 10;
  if (signals.some((s) => s.startsWith("property:"))) score += 10;
  if (signals.includes("bespoke_intent")) score += 10;
  if (signals.includes("project_intent")) score += 10;
  if (signals.includes("statement_piece")) score += 5;
  score = Math.min(100, score);

  if (!city && signals.length === 0) return null;

  return { city, country, intent, signals: Array.from(new Set(signals)), qualified_score: score };
};

const LANG_NAMES: Record<Lang, string> = {fr: "French",
  en: "English",
  id: "Bahasa Indonesia",
  th: "Thai",
  zh: "Simplified Chinese",
};

// Style + language guidance appended to model context so streamed answers
// match the user's selected tone AND language (not just the opener).
// Custom concierge name — trade users can personalise how they address the
// assistant (e.g. "Margaux", "Atelier"). Persisted per-device in localStorage.
export const DEFAULT_NAME = "Felix";
const NAME_KEY = "concierge:name";
const MAX_NAME_LEN = 32;

export const sanitizeName = (raw: string): string => {
  // Strip control chars + collapse whitespace, cap length.
  const cleaned = (raw || "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, MAX_NAME_LEN);
};

export const loadName = (): string => {
  try {
    const raw = localStorage.getItem(NAME_KEY);
    const v = raw ? sanitizeName(raw) : "";
    return v || DEFAULT_NAME;
  } catch {
    return DEFAULT_NAME;
  }
};

export const saveName = (name: string): string => {
  const v = sanitizeName(name) || DEFAULT_NAME;
  try { localStorage.setItem(NAME_KEY, v); } catch {}
  return v;
};

export const nameSystemNote = (name: string): string => {
  const safe = sanitizeName(name) || DEFAULT_NAME;
  if (safe === DEFAULT_NAME) return "";
  return `[Assistant identity] The user has named you "${safe}". When you introduce yourself, sign off, or the user addresses you, use this name. Do not mention that the name was user-chosen.`;
};

export const toneSystemNote = (tone: Tone, lang: Lang = DEFAULT_LANG): string => {
  const langLine = `[Language] Reply in ${LANG_NAMES[lang]} regardless of the language the user writes in, unless the user explicitly asks for another language.`;
  let style: string;
  switch (tone) {
    case "formal":
      style = "[Style] Respond in a formal, polished register. Full sentences, precise vocabulary, no slang or emoji.";
      break;
    case "concise":
      style = "[Style] Respond concisely. Prefer short sentences and tight bullets. No filler, no flourish, no emoji.";
      break;
    case "designer":
      style = "[Style] Respond in a peer-to-peer designer voice — warm, fluent in studio shorthand (palette, scale, materiality, brief). Direct but never curt.";
      break;
    case "luxury":
    default:
      style = "[Style] Respond in an editorial, atelier voice — evocative yet specific. Avoid clichés and avoid emoji.";
  }
  const uploads = "[Uploads] The user can attach images or PDFs (room plans, elevations, mood references) via the paperclip beside the input. When dimensions, layout, scale, sightlines, adjacencies, atmosphere or fabric/material references would meaningfully refine your curation, invite them in prose — e.g. \"If you have a room plan or a reference photo, drop it here and I'll work from it.\" Keep the invitation brief and natural; never pester, and don't repeat it once a file has been shared.";
  return `${langLine}\n${style}\n${uploads}`;
};
