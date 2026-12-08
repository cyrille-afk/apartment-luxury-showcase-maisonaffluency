import heroAsset from "@/assets/cipriani-residence-living-render.asset.json";
import developerLogo from "@/assets/developer-pitch/cipriani-logo-raster.asset.json";
import affluencyMark from "@/assets/developer-pitch/affluency-mark.asset.json";
import chineseProposalFont from "@/assets/viewing-proposal-sc.woff2.asset.json";
import proposalStyles from "./viewingRoomProposal.css?inline";
import { formatPdfMoney, formatPdfDate } from "./pdfFormatting";
import { viewingRoomLeadTime } from "./viewingRoom";
import { productAttribution } from "./productAttribution";
import { downloadDocumentPdf } from "./appPdfDownload";
import { normalizeProposalDetails, proposalConfiguredTotal, proposalHasUnpricedItems, proposalSelectedFinishes, proposalSchedulePages, safeProposalUrl, type ViewingRoomProposalSnapshot, type ViewingRoomProposalContext } from "./viewingRoomProposalData";
import { FRENCH_VIEWING_ROOM_TEXT, translateViewingRoomFinishLabel, translateViewingRoomFinishName, translateViewingRoomLeadTime, translateViewingRoomSpecs } from "./frenchViewingRoomTranslations";
import { interpolateFrenchTemplate } from "./frenchTemplate";
import { translatePublicDimensionText } from "./publicLanguage";
import { chineseProposalCopy, chineseProposalLeadTime, chineseProposalSpecs, chineseProposalFinishLabel, chineseProposalFinishName } from "./chineseViewingRoomProposal";

const escape = (text: string) => text.replace(/[&<>"']/g, value => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[value] ?? value);

export async function viewingRoomProposalHtml(snapshot: ViewingRoomProposalSnapshot, residence: string, developer: string, context: ViewingRoomProposalContext = {}) {
  const lang = context.language === "zh-CN" ? "zh-CN" : context.language === "fr" ? "fr" : "en";
  const copy = (source: string) => (lang === "zh-CN" ? chineseProposalCopy(source) : lang === "fr" ? FRENCH_VIEWING_ROOM_TEXT[source] ?? source : source);
  const leadTimeText = (value: string | null | undefined) => lang === "zh-CN" ? chineseProposalLeadTime(value) : translateViewingRoomLeadTime(lang, value);
  const tpl = (source: string, values: unknown[]) => interpolateFrenchTemplate(copy(source), values);
  const total = formatPdfMoney(proposalConfiguredTotal(snapshot), snapshot.currency);
  const unpricedNote = proposalHasUnpricedItems(snapshot) ? `<p class="proposal-specs">${escape(copy("Excludes pieces marked “Price to be confirmed” — your advisor will confirm them separately."))}</p>` : "";
  const pages = proposalSchedulePages(snapshot.items);
  const date = formatPdfDate(new Date(), lang === "zh-CN" ? "zh-CN" : lang === "fr" ? "fr-FR" : undefined);
  const cache = new Map<string, Promise<string>>();
  const media = (url: string | null | undefined) => {
    if (!url) return Promise.resolve("");
    let value = cache.get(url);
    if (!value) { value = loadImage(url); cache.set(url, value); }
    return value;
  };
  const cipriani = /cipriani/i.test(developer);
  const safeAxoUrl = safeProposalUrl(context.axonometricRenderUrl);
  const safeWalkthroughUrl = safeProposalUrl(context.walkthroughUrl);
  const [hero, logo, mark, plan, axoRender, editorialFont, bodyFont] = await Promise.all([
    media(context.hero || (cipriani ? heroAsset.url : null)), media(context.logo || (cipriani ? developerLogo.url : null)), media(affluencyMark.url), media(context.floorplan),
    safeAxoUrl ? media(safeAxoUrl).catch(() => "") : Promise.resolve(""),
    fontData("/fonts/pdf/CormorantGaramond-Regular.ttf"), fontData("/fonts/pdf/Inter-Light.ttf"),
  ]);
  let styles = proposalStyles.replace("/fonts/pdf/CormorantGaramond-Regular.ttf", editorialFont).replace("/fonts/pdf/Inter-Light.ttf", bodyFont);
  if (lang === "zh-CN") {
    const chineseFont = await fontData(chineseProposalFont.url, "font/woff2");
    styles += `@font-face{font-family:ProposalChinese;src:url('${chineseFont}') format('woff2');font-weight:400;font-display:block}
    .private-proposal{font-family:ProposalBody,ProposalChinese,sans-serif}
    .private-proposal h1,.private-proposal h2,.private-proposal h3,.proposal-value,.proposal-cover-total,.proposal-line-price{font-family:ProposalEditorial,ProposalChinese,serif}
    .proposal-page h2{font-size:36px;line-height:1.3}.proposal-overview h3{font-size:28px;line-height:1.3}`;
  }
  const footer = (page: number) => `<footer class="proposal-footer"><span>${escape(copy("MAISON AFFLUENCY · PRIVATE CLIENT PROPOSAL"))}</span><span>${String(page).padStart(2, "0")} / ${String(pages.length + 2).padStart(2, "0")}</span></footer>`;
  const img = (url: string, className: string, alt: string) => url ? `<img class="${className}" src="${escape(url)}" alt="${escape(alt)}">` : "";
  const schedule = await Promise.all(pages.map(async (items, page) => {
    const cards = await Promise.all(items.map(async (item, index) => {
      const attribution = productAttribution({ title: item.product_name, brandName: item.brand_name });
      const selected = proposalSelectedFinishes(item);
      const [photo, swatches] = await Promise.all([media(item.image_url), Promise.all(selected.map(async finish => {
        const crop = await media(finish.image_url);
        const finishLabel = lang === "zh-CN" ? chineseProposalFinishLabel(finish.label) : translateViewingRoomFinishLabel(lang, finish.label);
        const finishName = lang === "zh-CN" ? chineseProposalFinishName(finish.name) : translateViewingRoomFinishName(lang, finish.name);
        return `<div class="proposal-finish"><span class="proposal-swatch">${img(crop, "", finishName)}</span><div class="proposal-finish-text"><span class="proposal-finish-label">${escape(finishLabel)}</span>${escape(finishName)}</div></div>`;
      }))]);
      const rawDimensions = item.dimensions || (item.width_mm && item.depth_mm && item.height_mm ? `W ${item.width_mm} × D ${item.depth_mm} × H ${item.height_mm} mm` : "");
      const dimensions = rawDimensions ? translatePublicDimensionText(lang, rawDimensions) : copy("Dimensions to be confirmed");
      const quantity = item.quantity ?? 1;
      const linePrice = item.retail_price == null || !Number.isFinite(item.retail_price) ? escape(copy("Price to be confirmed")) : `${item.retail_price_from ? escape(copy("From ")) : ""}${formatPdfMoney(Math.round(Number(item.retail_price) * quantity * 100), snapshot.currency)}`;
      const unitLine = `${tpl("Quantity · __MA_VALUE_0__", [quantity])}${item.retail_price != null && quantity > 1 ? tpl(" · __MA_VALUE_0__ each", [formatPdfMoney(Math.round(Number(item.retail_price) * 100), snapshot.currency)]) : ""}`;
      const itemLeadTime = leadTimeText(item.lead_time);
      return `<article class="proposal-item"><div class="proposal-photo-column">${img(photo, "proposal-product-photo", item.product_name)}<p class="proposal-item-number">${String(page * 2 + index + 1).padStart(2, "0")} / ${escape(lang === "zh-CN" ? "系列" : "COLLECTION")}</p></div><div><h3>${escape(attribution.title)}</h3><p class="proposal-maker">${escape(attribution.designer || copy("Designer to be confirmed"))}</p><p class="proposal-specs">${escape(dimensions)}<br>${escape(copy("Estimated lead time · "))}${escape(itemLeadTime)}</p><div class="proposal-finishes">${swatches.length ? swatches.join("") : `<p class="proposal-specs">${escape(copy("Selected finish details to be confirmed."))}</p>`}</div><p class="proposal-specs">${escape(unitLine)}</p><p class="proposal-line-price">${linePrice}</p></div></article>`;
    }));
    return `<section class="proposal-page"><p class="proposal-kicker">${escape(copy("03 / THE CONFIGURED COLLECTION"))}</p><h2>${escape(copy("Every detail, specified."))}</h2><p class="proposal-schedule-intro">${escape(residence)} · ${escape(tpl("__MA_VALUE_0__ Collection", [snapshot.package]))}<br>${escape(copy("Selected materials, dimensions and retail pricing."))}</p>${cards.join("")}${footer(page + 3)}</section>`;
  }));
  const leadTime = viewingRoomLeadTime(null, snapshot.items);
  const formattedLeadTime = leadTimeText(leadTime === "To be confirmed" && context.leadTimeWeeks ? `${context.leadTimeWeeks} weeks` : leadTime);
  const { clientName, projectNotes } = normalizeProposalDetails(context);
  const coverClient = clientName ? `<p class="proposal-cover-client">${escape(tpl("Prepared for __MA_VALUE_0__", [clientName]))}</p>` : "";
  const overviewClient = clientName ? `<p class="proposal-overview-client"><span class="proposal-kicker">${escape(copy("PREPARED FOR"))}</span> ${escape(clientName)}</p>` : "";
  const notesBlock = projectNotes ? `<div class="proposal-notes"><p class="proposal-kicker">${escape(copy("PROJECT NOTES"))}</p><p>${escape(projectNotes).replace(/\n/g, "<br>")}</p></div>` : "";
  const spatialVisual = axoRender
    ? `<div class="proposal-spatial-pair"><figure><div class="proposal-spatial-frame">${plan ? img(plan, "proposal-plan-img", tpl("__MA_VALUE_0__ floor plan", [residence])) : `<p class="proposal-kicker">${escape(copy("Floor plan pending"))}</p>`}</div><figcaption class="proposal-plan-label">${escape(copy("Residence Floor Plan"))}</figcaption></figure><figure><div class="proposal-spatial-frame proposal-axo-frame">${img(axoRender, "proposal-axo-img", tpl("__MA_VALUE_0__ collection perspective render", [residence]))}</div><figcaption class="proposal-plan-label">${escape(copy("Collection Perspective Render"))}</figcaption></figure></div>`
    : `<div class="proposal-plan">${plan ? img(plan, "", tpl("__MA_VALUE_0__ floor plan", [residence])) : `<p class="proposal-kicker">${escape(copy("Residence floor plan to be confirmed"))}</p>`}</div>`;
  const walkthroughBlock = safeWalkthroughUrl
    ? `<div class="proposal-walkthrough"><p class="proposal-kicker">${escape(copy("INTERACTIVE 3D WALKTHROUGH"))}</p><p><a href="${escape(safeWalkthroughUrl)}">${escape(safeWalkthroughUrl)}</a></p></div>`
    : "";
  const compactSpatial = Boolean(projectNotes || safeWalkthroughUrl || axoRender);
  const formattedSpecs = context.specs ? lang === "zh-CN" ? chineseProposalSpecs(context.specs) : translateViewingRoomSpecs(lang, context.specs) : "";
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${escape(developer)} · ${escape(copy("Private Client Proposal"))}</title><style>${styles}</style></head><body><main class="private-proposal">
  <section class="proposal-page proposal-cover">${img(hero, "proposal-hero", developer)}<div class="proposal-scrim"></div><div class="proposal-brands">${logo ? img(logo, "proposal-developer-logo", developer) : `<span>${escape(developer)}</span>`}<span>×</span><div class="proposal-affluency">${img(mark, "", "Maison Affluency")}<span class="proposal-wordmark">MAISON<br><strong>AFFLUENCY</strong></span></div></div><div class="proposal-cover-copy"><p class="proposal-kicker">${escape(copy("PRIVATE CLIENT PRESENTATION"))}</p><h1>${escape(developer)}<br>— ${escape(residence)}</h1><p class="proposal-cover-collection">${escape(tpl("__MA_VALUE_0__ Collection", [snapshot.package]))}</p>${coverClient}<div class="proposal-cover-details"><div><p class="proposal-kicker">${escape(copy("CONFIGURED COLLECTION TOTAL"))}</p><p class="proposal-cover-total">${total}</p>${unpricedNote}</div><p class="proposal-date">${date}</p></div></div></section>
  <section class="proposal-page${compactSpatial ? " proposal-has-notes" : ""}"><p class="proposal-kicker">${escape(copy("02 / SPATIAL CONTEXT"))}</p><h2>${escape(copy("The residence, considered."))}</h2>${spatialVisual}<p class="proposal-plan-label">${escape(residence)}${formattedSpecs ? ` · ${escape(formattedSpecs)}` : ""}</p><div class="proposal-overview"><h3>${escape(copy("Executive overview"))}</h3>${overviewClient}<div class="proposal-summary"><div><p class="proposal-kicker">${escape(copy("CONFIGURED COLLECTION TOTAL"))}</p><p class="proposal-value">${total}</p>${unpricedNote}</div><div><p class="proposal-kicker">${escape(copy("ESTIMATED LEAD TIME"))}</p><p class="proposal-value">${escape(formattedLeadTime)}</p></div></div>${walkthroughBlock}${notesBlock}<div class="proposal-delivery"><p class="proposal-kicker">${escape(copy("WHITE-GLOVE DELIVERY & INSTALLATION"))}</p><p>${escape(copy("Maison Affluency coordinates procurement, supplier lead times and consolidated delivery, followed by placement and installation in your residence. Final delivery arrangements, installation scope and any associated charges are confirmed with your dedicated advisor."))}</p></div></div>${footer(2)}</section>${schedule.join("")}</main></body></html>`;
}

export async function downloadViewingRoomProposal(snapshot: ViewingRoomProposalSnapshot, residence: string, developer: string, context: ViewingRoomProposalContext = {}) {
  await downloadDocumentPdf({ html: await viewingRoomProposalHtml(snapshot, residence, developer, context), filename: "Private-Viewing-Room-Proposal.pdf", pageSelector: ".proposal-page", throwOnError: true });
}
async function loadImage(url: string): Promise<string> {
  const image = new Image(); image.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => { const timer = setTimeout(() => reject(new Error("Image timed out")), 15000); image.onload = () => { clearTimeout(timer); resolve(); }; image.onerror = () => { clearTimeout(timer); reject(new Error("Image unavailable")); }; image.src = url; });
  const canvas = document.createElement("canvas"); const ratio = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight)); canvas.width = Math.round(image.naturalWidth * ratio); canvas.height = Math.round(image.naturalHeight * ratio);
  const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Image unavailable");
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height); return canvas.toDataURL("image/png");
}
async function fontData(url: string, type = "font/ttf"): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Proposal font unavailable");
  const blob = new Blob([await response.arrayBuffer()], { type });
  return await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Proposal font unavailable")); reader.onerror = () => reject(new Error("Proposal font unavailable")); reader.readAsDataURL(blob); });
}