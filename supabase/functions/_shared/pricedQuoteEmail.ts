/** Template-owned copy only; names, notes, currencies and priced rows remain untouched. */
export interface PricedQuoteEmailArgs {
  language?: "en" | "fr" | "zh-CN";
  quoteNumber: string;
  userName: string;
  currency: string;
  adminNotes: string;
  itemRows: string;
  subtotalStr: string;
}
const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] || char));
const FRENCH: Record<string, string> = {
  "Your quote has been priced": "Votre devis a été chiffré",
  "Our team has finished pricing your quote. Please log in to the trade portal to review the line items, request changes if needed, or accept and confirm to start the order.": "Notre équipe a terminé le chiffrage de votre devis. Connectez-vous au portail professionnel pour examiner les articles, demander des modifications si nécessaire, ou accepter et confirmer le devis afin de lancer la commande.",
  "Notes from Maison Affluency": "Notes de Maison Affluency",
  "Product": "Produit",
  "Brand": "Marque",
  "Qty": "Qté",
  "Unit": "Prix unitaire",
  "Total": "Total",
  "Subtotal": "Sous-total",
  "Quotes are valid for 30 days based on live manufacturer data. Final verification required before purchase.": "Les devis sont valables 30 jours et reposent sur les données actuelles des fabricants. Une vérification finale est nécessaire avant tout achat.",
  "Maison Affluency · Trade Portal": "Maison Affluency · Portail professionnel"
};
const CHINESE: Record<string, string> = {
  "Your quote has been priced": "您的报价已核定",
  "Our team has finished pricing your quote. Please log in to the trade portal to review the line items, request changes if needed, or accept and confirm to start the order.": "我们的团队已完成您的报价核价。请登录贸易平台查看各项明细，如有需要可申请修改，或接受报价并确认以启动订单。",
  "Notes from Maison Affluency": "Maison Affluency 备注",
  "Product": "产品",
  "Brand": "品牌",
  "Qty": "数量",
  "Unit": "单价",
  "Total": "总计",
  "Subtotal": "小计",
  "Quotes are valid for 30 days based on live manufacturer data. Final verification required before purchase.": "报价基于制造商实时数据，有效期为 30 天。购买前须进行最终核实。",
  "Maison Affluency · Trade Portal": "Maison Affluency · 贸易平台"
};
export function buildPricedQuoteEmail(args: PricedQuoteEmailArgs): { subject: string; html: string } {
  const { quoteNumber, userName, currency, adminNotes, itemRows, subtotalStr } = args;
  const french = args.language === "fr";
  const chinese = args.language === "zh-CN";
  const copy = (source: string) => french ? FRENCH[source] ?? source : chinese ? CHINESE[source] ?? source : source;
  const subject = french
    ? `💰 Devis ${quoteNumber} chiffré — prêt à être examiné`
    : chinese
      ? `💰 报价 ${quoteNumber} 已核定 — 请查收`
      : `💰 Quote ${quoteNumber} priced — ready for your review`;
  const greeting = french
    ? `Bonjour ${escapeHtml(userName)},`
    : chinese
      ? userName ? `${escapeHtml(userName)}，您好` : "您好"
      : `Hello ${escapeHtml(userName)},`;

  const html = `
    <div lang="${chinese ? "zh-CN" : french ? "fr" : "en"}" style="font-family:Georgia,'Times New Roman',serif;max-width:600px;margin:0 auto;color:#333;">
      <div style="border-bottom:1px solid #e0dcd5;padding-bottom:20px;margin-bottom:24px;">
        <h1 style="font-size:22px;font-weight:normal;color:#1a1a1a;margin:0 0 4px;">${copy("Your quote has been priced")}</h1>
        <p style="font-size:13px;color:#888;margin:0;">${escapeHtml(quoteNumber)} · ${escapeHtml(currency)}</p>
      </div>

      <p style="font-size:14px;color:#333;margin:0 0 18px;">${greeting}</p>
      <p style="font-size:14px;color:#333;margin:0 0 18px;">
        ${copy("Our team has finished pricing your quote. Please log in to the trade portal to review the line items, request changes if needed, or accept and confirm to start the order.")}
      </p>

      ${adminNotes ? `<div style="background:#fafaf7;border-left:3px solid #c9a84c;padding:12px 16px;margin:0 0 20px;">
        <p style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.05em;margin:0 0 6px;">${copy("Notes from Maison Affluency")}</p>
        <p style="font-size:13px;color:#333;margin:0;font-style:italic;">"${escapeHtml(adminNotes)}"</p>
      </div>` : ""}

      <table style="width:100%;border-collapse:collapse;margin-bottom:24px;border:1px solid #eee;">
        <thead>
          <tr style="background:#fafaf7;">
            <th style="padding:8px 12px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.05em;text-align:left;">${copy("Product")}</th>
            <th style="padding:8px 12px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.05em;text-align:left;">${copy("Brand")}</th>
            <th style="padding:8px 12px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.05em;text-align:center;">${copy("Qty")}</th>
            <th style="padding:8px 12px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.05em;text-align:right;">${copy("Unit")}</th>
            <th style="padding:8px 12px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.05em;text-align:right;">${copy("Total")}</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
        <tfoot>
          <tr><td colspan="4" style="padding:10px 12px;font-size:13px;color:#333;text-align:right;font-weight:600;">${copy("Subtotal")}</td>
              <td style="padding:10px 12px;font-size:13px;color:#333;text-align:right;font-weight:600;">${escapeHtml(subtotalStr)}</td></tr>
        </tfoot>
      </table>

      <p style="font-size:12px;color:#666;background:#fafaf7;border-left:3px solid #c9a84c;padding:10px 14px;margin:24px 0 0;font-style:italic;">
        ${copy("Quotes are valid for 30 days based on live manufacturer data. Final verification required before purchase.")}
      </p>

      <p style="font-size:11px;color:#aaa;text-align:center;margin-top:24px;border-top:1px solid #e0dcd5;padding-top:16px;">
        ${copy("Maison Affluency · Trade Portal")}
      </p>
    </div>`;

  return { subject, html };
}
