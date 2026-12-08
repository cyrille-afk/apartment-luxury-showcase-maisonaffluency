# Translation-model spot-check — 8 December 2026

## Scope and result

All five one-off translation generators now use the user-selected Gemini 3.8 Flash. No bulk translation, source-record edit, or translation publication was performed. Existing Astra baselines were read from the saved French and Simplified Chinese interface dictionaries, not regenerated.

Reviewed 20 outputs: 10 French and 10 Simplified Chinese versions of the same representative interface strings. This covers Trade selection, currency/number examples, escaped HTML, proposal review/confirmation, invitation expiry, access-code instructions, placeholders, and password reset. It does not establish quality for long biographies, product descriptions, or every legal clause.

## Findings and corrections

- First pass: Gemini used art-exhibition terminology for curation and replaced `&amp;` with prose. Added furniture-selection terminology and deterministic HTML-entity protection; repeated the same 20-string comparison.
- Second pass: all 20 preserve meaning on this spot-review; Maison Affluency, €50,000, access-code digits/time, placeholders and original escaped HTML remain unchanged. Eleven outputs match the Astra baseline exactly (7 French, 4 Chinese); the rest differ in wording or punctuation, not functional meaning.
- Chinese proposal terminology is standardized as 方案 rather than mixed 提案/方案. Some prose remains stylistically different: 暖意极简 versus 温暖极简主义, and 件作品 versus 件单品. These are acceptable in this small review, not proof of full linguistic parity.
- All samples remain private drafts; published translations and English originals are untouched. Two model calls per pass, four total; no Astra regeneration.

## Transport and accounting

Streaming uses the generated Gemini Chat Completions contract with strict JSON schema, low reasoning, terminal usage capture, no automatic inference replay, and no application timeout. Existing caller-specific count/name/number/revision checks remain in place. HTML entity removal or duplication fails closed.

Usage logging records the actual Gemini model. New Gemini provider-list USD estimates use $0.75/M uncached input, $0.075/M cache reads, $3.75/M output through 2026-12-31; those rates double from 2027-01-01. Source: https://aistudio.google.com/docs/models/gemini-3.8-flash.md (read 2026-12-08). These are provider estimates, not actual Gateway credit deductions. Earlier sample usage rows are left unchanged.

## Verification

Translation transport, usage and existing source-protection tests pass; latest preview typecheck is clean. Four actual sample streams returned complete JSON, stop finishes and terminal usage; the four corresponding Lovable Cloud usage records have matching model and token counts. Gateway request summaries nevertheless label all four cancelled/HTTP 499, a discrepancy not explained by this check. Total recorded Gateway cost: 0.018861 credits. No timeout, explicit stop, or replay was used.

## Side-by-side samples

### fr

1. Source: Curation Breakdown
   - Astra: Détail de la sélection
   - Gemini: Détail de la sélection

2. Source: e.g. Warm minimalism, neutral tones, budget €50,000
   - Astra: p. ex. Minimalisme chaleureux, tons neutres, budget €50,000
   - Gemini: ex. Minimalisme chaleureux, tons neutres, budget €50,000

3. Source: Save &amp; share
   - Astra: Enregistrer &amp; partager
   - Gemini: Enregistrer &amp; partager

4. Source: Review & Lock Proposal
   - Astra: Vérifier et verrouiller la proposition
   - Gemini: Vérifier et verrouiller la proposition

5. Source: Selection locked · proposal requested and PDF downloaded.
   - Astra: Sélection verrouillée · proposition demandée et PDF téléchargé.
   - Gemini: Sélection verrouillée · proposition demandée et PDF téléchargé.

6. Source: A fresh 6-digit access code has been generated and sent to __MA_VALUE_0__ if this address is invited. Enter it below within 10 minutes.
   - Astra: Un nouveau code d’accès à 6 chiffres a été généré et envoyé à __MA_VALUE_0__ si cette adresse est invitée. Saisissez-le ci-dessous dans les 10 minutes.
   - Gemini: Un nouveau code d'accès à 6 chiffres a été généré et envoyé à __MA_VALUE_0__ si cette adresse fait l'objet d'une invitation. Saisissez-le ci-dessous dans un délai de 10 minutes.

7. Source: Curated __MA_VALUE_0__ Collection · __MA_VALUE_1__ Pieces
   - Astra: Collection __MA_VALUE_0__ sélectionnée · __MA_VALUE_1__ pièces
   - Gemini: Collection __MA_VALUE_0__ sélectionnée · __MA_VALUE_1__ pièces

8. Source: Please request a current invitation from your Maison Affluency contact.
   - Astra: Veuillez demander une invitation en cours de validité auprès de votre contact Maison Affluency.
   - Gemini: Veuillez demander une invitation en cours de validité auprès de votre contact Maison Affluency.

9. Source: This password reset link is no longer valid. Please request a new one.
   - Astra: Ce lien de réinitialisation du mot de passe n’est plus valide. Veuillez en demander un nouveau.
   - Gemini: Ce lien de réinitialisation de mot de passe n'est plus valide. Veuillez en demander un nouveau.

10. Source: Reset Password — Maison Affluency
   - Astra: Réinitialiser le mot de passe — Maison Affluency
   - Gemini: Réinitialiser le mot de passe — Maison Affluency

### zh-CN

1. Source: Curation Breakdown
   - Astra: 选品明细
   - Gemini: 选品明细

2. Source: e.g. Warm minimalism, neutral tones, budget €50,000
   - Astra: 例如：温暖极简主义、中性色调、预算 €50,000
   - Gemini: 例如：暖意极简、中性色调、预算 €50,000

3. Source: Save &amp; share
   - Astra: 保存 &amp; 分享
   - Gemini: 保存 &amp; 分享

4. Source: Review & Lock Proposal
   - Astra: 审核并锁定提案
   - Gemini: 审核并锁定方案

5. Source: Selection locked · proposal requested and PDF downloaded.
   - Astra: 选品已锁定 · 已申请方案并下载 PDF。
   - Gemini: 选品已锁定 · 方案已申请并已下载 PDF。

6. Source: A fresh 6-digit access code has been generated and sent to __MA_VALUE_0__ if this address is invited. Enter it below within 10 minutes.
   - Astra: 若此邮箱地址已获邀请，新的 6 位访问码已生成并发送至 __MA_VALUE_0__。请在 10 分钟内于下方输入。
   - Gemini: 如果该地址已获邀请，我们已生成全新的 6 位数访问码并发送至 __MA_VALUE_0__。请在 10 分钟内在下方输入。

7. Source: Curated __MA_VALUE_0__ Collection · __MA_VALUE_1__ Pieces
   - Astra: __MA_VALUE_0__ 精选系列 · __MA_VALUE_1__ 件单品
   - Gemini: 精选 __MA_VALUE_0__ 系列 · __MA_VALUE_1__ 件作品

8. Source: Please request a current invitation from your Maison Affluency contact.
   - Astra: 请向您的 Maison Affluency 联系人索取有效邀请。
   - Gemini: 请向您的 Maison Affluency 联系人索取有效邀请。

9. Source: This password reset link is no longer valid. Please request a new one.
   - Astra: 此密码重置链接已失效。请申请新的重置链接。
   - Gemini: 此密码重置链接已失效。请重新申请。

10. Source: Reset Password — Maison Affluency
   - Astra: 重置密码 — Maison Affluency
   - Gemini: 重置密码 — Maison Affluency
