import type { ReactNode } from 'react';
import { ArrowRight, Box, Check, ShieldCheck, Layers, Sparkles, ArrowLeftRight, Gauge } from 'lucide-react';
import hero from '@/assets/cipriani-residence-living-render.asset.json';
import plan from '@/assets/cipriani-residence-04.asset.json';
import logo from '@/assets/developer-pitch/cipriani-logo-raster.asset.json';
import manager from '@/assets/developer-pitch/manager-specs-usd150.asset.json';
import residences from '@/assets/developer-pitch/residences-readable.asset.json';
import mark from '@/assets/developer-pitch/affluency-mark.asset.json';
import sandyAsset from '@/assets/curators-picks/man-of-parts-sandy-cove-sofa.png.asset.json';
import ruaAsset from '@/assets/curators-picks/man-of-parts-rua-leblon.png.asset.json';
const yoma = 'https://res.cloudinary.com/dif1oamtj/image/upload/w_900,q_auto:good,f_auto/v1780485285/kerstens_yoma_2692-2692_zfyrbw.jpg';
import { SlideFrame } from './SlideFrame';
import { EditorialLookbookMockup } from './EditorialLookbookMockup';
import { PARTNERSHIP_INQUIRY_EMAIL } from '@/lib/partnershipInquiry';

const sandy = sandyAsset.url;
const rua = ruaAsset.url;

export const slideTitles = [
  'Turnkey Collectible Interiors', 'Two Worlds, One Turnkey Experience', 'The Developer’s Vested Interest', 'The 4-Stage Partnership Workflow',
  'The Curation Studio', 'The Private Invitation', 'Curated Personalization',
  'From Proposal to Placement', 'Your 14-Day Pilot',
];

function Brand({ light = false, withMark = false }: { light?: boolean; withMark?: boolean }) {
  return <div className={`pitch-brand ${light ? 'pitch-brand-light' : ''}`}><img src={logo.url} alt="Cipriani Residences Miami" crossOrigin="anonymous" /><span>×</span>{withMark && <img className="pitch-brand-mark" src={mark.url} alt="" crossOrigin="anonymous" />}<span className="pitch-wordmark">MAISON<br /><strong>AFFLUENCY</strong></span></div>;
}
function Footer({ index, note }: { index: number; note?: string }) {
  return <><div className="pitch-watermark" aria-hidden="true"><span>MAISON AFFLUENCY · CONFIDENTIAL</span></div><footer className="pitch-footer"><span>MAISON AFFLUENCY / DEVELOPER PARTNERSHIPS</span><span>{note || 'CIPRIANI RESIDENCES MIAMI — CASE STUDY'}</span><span>{String(index + 1).padStart(2, '0')} / 09</span></footer></>;
}
function Heading({ kicker, children, subtitle, act }: { kicker: string; children: ReactNode; subtitle?: string; act?: 'back' | 'front' }) {
  return <header className="pitch-heading">{act && <span className="pitch-act">{act === 'back' ? 'ACT I · CURATORIAL ARCHITECTURE — DEVELOPER STUDIO' : 'ACT II · THE PRIVATE CLIENT JOURNEY — BUYER EXPERIENCE'}</span>}<p className="pitch-kicker">{kicker}</p><h2>{children}</h2>{subtitle && <p className="pitch-subtitle">{subtitle}</p>}</header>;
}
function Image({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  return <img src={src} alt={alt} crossOrigin="anonymous" className={className} />;
}

export function PitchSlide({ index, onInquire }: { index: number; onInquire?: () => void }) {
  const title = slideTitles[index];
  if (!title) return null;
  return <SlideFrame index={index} title={title}>
    {index === 0 && <><Image src={hero.url} alt="Cipriani Residences Miami living room with curved glazing and bay views" className="pitch-cover-image" /><div className="pitch-cover-copy"><Brand withMark /><p className="pitch-kicker">DEVELOPER PARTNERSHIP PRESENTATION</p><h1>Turnkey Collectible<br />Interiors for Luxury<br /><em>Developments.</em></h1><p className="pitch-cover-subtitle">Case Study: Cipriani Residences Miami<br />× Maison Affluency</p><p className="pitch-cover-bottom">A private, curated journey from floor plan to furnished residence.</p></div><Footer index={index} note="CIPRIANI RESIDENCE RENDERING" /></>}

    {index === 1 && <><Heading kicker="01 / EXECUTIVE SUMMARY" subtitle="A collectible design gallery and a visionary developer, delivering move-in-ready residences.">Two worlds,<br /><em>one turnkey experience.</em></Heading><div className="pitch-summary"><div className="pitch-summary-card"><div className="pitch-summary-logo"><img src={logo.url} alt="Cipriani Residences Miami" crossOrigin="anonymous" /></div><h3>Unbuilt residences, made tangible and personal</h3><ul><li>Transform off-plan floor plans into bespoke, move-in-ready homes.</li><li>Offer buyers a private, co-branded journey from residence to collection.</li><li>Protect the architectural vision with curated, footprint-safe choices.</li></ul></div><div className="pitch-summary-join"><span>×</span></div><div className="pitch-summary-card"><div className="pitch-summary-logo"><img src={mark.url} alt="Maison Affluency" crossOrigin="anonymous" /><span className="pitch-wordmark">MAISON<br /><strong>AFFLUENCY</strong></span></div><h3>Collectible design gallery & curation engine</h3><ul><li>A curated world of collectible and editioned design from leading ateliers and makers.</li><li>A proprietary curation engine that places approved pieces at true scale, in the real residence.</li><li>White-glove proposals, procurement and installation, managed end to end.</li></ul></div></div><div className="pitch-summary-outcome"><span>OUTCOME</span><p>One turnkey interiors offer, presented under your brand and delivered by Maison Affluency.</p></div><Footer index={index} /></>}

    {index === 2 && <><Heading kicker="02 / THE DEVELOPER’S VESTED INTEREST" subtitle="An interiors partnership designed around the commercial life of your development.">Make the residence tangible.<br /><em>Protect its distinction.</em></Heading><div className="pitch-pillars">{[
      ['01','Faster off-plan absorption','From an empty curved-glass floor plan to an eye-level furnished space. Buyers can picture living there before the keys are handed over.','A more compelling sales conversation', <Layers />],
      ['02','Turnkey ancillary revenue','Offer a furnished-residence package as an additional purchase or a considered closing incentive. Maison Affluency manages the interiors work, not the broker.','Zero broker procurement workload', <Sparkles />],
      ['03','Architectural brand protection','Collectible pieces, approved finishes and footprint-safe alternatives preserve a coherent aesthetic while allowing personal choice.','Curation without compromise', <ShieldCheck />],
    ].map(([n,h,p,b,icon]) => <div className="pitch-pillar" key={String(n)}><div className="pitch-pillar-top"><span>{n}</span>{icon}</div><h3>{h}</h3><p>{p}</p><div className="pitch-pillar-note">{b}</div></div>)}</div><Footer index={index} /></>}

    {index === 3 && <><Heading kicker="03 / THE 4-STAGE PARTNERSHIP WORKFLOW" subtitle="One controlled system. A seamless buyer experience.">From your architecture<br /><em>to their personal collection.</em></Heading><div className="pitch-workflow">{[
      ['01','Developer onboarding','Floor plans & branding','Residence drawings, developer logo, hero imagery and agreed collection direction.'],
      ['02','Curatorial mapping','Developer Viewing Room Manager','Map residences to curated tiers. Verify furnishing readiness and approve curated alternatives.'],
      ['03','Co-branded invitation','Private magic link','A Cipriani × Maison Affluency invitation opens a private, branded residence journey.'],
      ['04','Editorial Lookbook & 3D Personalization','Private collection & proposal','Browse curated gallery cards, inspect pieces in 3D, swap footprint-safe alternatives, and track live budget allocation before downloading the proposal.'],
    ].map(([n,h,s,p],i) => <div className="pitch-workflow-step" key={n}><span className="pitch-step-number">{n}</span><h3>{h}</h3><span className="pitch-step-module">{s}</span><p>{p}</p>{i < 3 && <ArrowRight className="pitch-flow-arrow" />}</div>)}</div><div className="pitch-workflow-owner"><span>DEVELOPER</span><span>MAISON AFFLUENCY CURATION & OPERATIONS</span><span>PRIVATE BUYER</span></div><Footer index={index} /></>}

    {index === 4 && <><Heading act="back" kicker="04 / THE DEVELOPER STUDIO" subtitle="The Developer Viewing Room Manager connects brand, residence and collection.">The curation studio.</Heading><div className="pitch-manager-layout"><figure><Image src={manager.url} alt="Actual Cipriani Developer Viewing Room Manager: developer settings, apartment layouts and furniture packages" /><figcaption>Developer Viewing Room Manager • Cipriani Residences Miami</figcaption></figure><div className="pitch-organigram"><div><span>01 / DEVELOPER SETTINGS</span><h3>Cipriani Residences Miami</h3><p>Co-branding · hero imagery · private access</p></div><ArrowRight /><div><span>02 / APARTMENT LAYOUTS</span><p>2BR Residence<br />3BR Bayfront<br />Canaletto Penthouse</p></div><ArrowRight /><div><span>03 / TIERED PACKAGES</span><p>Essential <strong>US$150,000</strong><br />Signature <strong>US$350,000</strong><br />Bespoke <strong>US$700,000</strong></p></div></div></div><div className="pitch-proof-strip"><span><Box />Mapped in metres</span><span><Check />True-scale verification</span><span><ShieldCheck />±15% width & depth rules</span><span>Admin-approved swaps only</span></div><Footer index={index} /></>}

    {index === 5 && <><Heading act="front" kicker="05 / INVITATION & SELECTION" subtitle="A private introduction, followed by two simple decisions.">Your brand. Their residence.<br /><em>A considered starting point.</em></Heading><div className="pitch-invitation-layout"><section className="pitch-col"><span className="pitch-col-label">01 / PRIVATE INVITATION</span><figure className="pitch-invitation"><Brand /><Image src={hero.url} alt="Cipriani invitation hero image" /><p className="pitch-kicker">PRIVATE VIEWING ROOM</p><h3>Cipriani Residences Miami</h3><p>You are invited to explore the residence layouts and curated furniture collections prepared for you by Maison Affluency.</p><span className="pitch-email-cta">Enter the viewing room</span><small>Personal invitation · secure private access</small></figure></section><ArrowRight className="pitch-col-arrow" /><section className="pitch-col"><span className="pitch-col-label">02 / SELECT THE RESIDENCE</span><div className="pitch-col-shot"><Image src={residences.url} alt="Actual Cipriani private viewing room with 2-bedroom, Bayfront and Canaletto residence options" /></div></section><ArrowRight className="pitch-col-arrow" /><section className="pitch-col"><span className="pitch-col-label">03 / SELECT THE COLLECTION</span><div className="pitch-tier-stack"><div><span>Essential</span><strong>US$150,000</strong></div><div><span>Signature</span><strong>US$350,000</strong></div><div><span>Bespoke</span><strong>US$700,000</strong></div></div></section></div><Footer index={index} note="INVITATION PRESENTATION / ACTUAL RESIDENCE SELECTION" /></>}

    {index === 6 && <><Heading act="front" kicker="06 / CURATED PERSONALIZATION" subtitle="Buyers explore a gallery-grade collection lookbook, inspect pieces in 3D, and swap footprint-safe alternatives with real-time budget transparency.">Editorial clarity.<br /><em>Interactive 3D precision.</em></Heading><div className="pitch-personalization"><figure><EditorialLookbookMockup /><figcaption>Editorial interface composite · catalogue photography · Cipriani Residences Miami</figcaption></figure><div className="pitch-personalization-copy">{([
      [Box, 'On-Demand 3D & Material Inspection', 'Inspect each piece from every angle and explore its approved materials and finishes.'],
      [ArrowLeftRight, 'Footprint-Safe Piece Swapping', 'Curated alternatives follow ±15% dimension rules, preserving the residence’s proportions and design intent.'],
      [Gauge, 'Live Budget Allocation Tracking', 'Allocated versus target stays visible. Piece, size and finish selections update the collection total before proposal download.'],
    ] as const).map(([Icon, heading, copy]) => {
      return <div key={String(heading)}><span className="pitch-round-symbol"><Icon /></span><h3>{String(heading)}</h3><p>{String(copy)}</p></div>;
    })}</div></div><Footer index={index} /></>}

    {index === 7 && <><Heading act="front" kicker="07 / THE PROPOSAL & WHITE-GLOVE FULFILLMENT" subtitle="A clear specification becomes a fully managed interiors journey.">From a chosen collection<br /><em>to a finished residence.</em></Heading><div className="pitch-proposal-pages"><div className="pitch-mini-page pitch-mini-cover"><Image src={hero.url} alt="Cipriani proposal cover rendering" /><span>PRIVATE CLIENT PRESENTATION</span><h3>Cipriani<br />Residences Miami</h3><small>01 / HERO COVER</small></div><div className="pitch-mini-page"><span>SPATIAL CONTEXT</span><h3>The residence,<br />considered.</h3><div className="pitch-plan-preview"><Image src={plan.url} alt="Authentic Residence 04 floor plan used in the proposal" /><span /></div><small>02 / HIGHLIGHTED FLOOR PLAN</small></div><div className="pitch-mini-page"><span>MATERIALITY & COLLECTION</span><h3>A tactile<br />point of view.</h3><div className="pitch-mini-products"><Image src={sandy} alt="Sandy Cove Sofa" /><Image src={yoma} alt="Yoma CLW Console by Kerstens" /></div><p>Selected finishes<br />Supplier swatches & material names</p><small>03 / MATERIALITY BOARD</small></div><div className="pitch-mini-page"><span>ITEMIZED SCHEDULE</span><h3>Every detail,<br />specified.</h3><div className="pitch-mini-schedule"><Image src={sandy} alt="Sandy Cove Sofa schedule example" /><p>Sandy Cove Sofa<br /><span>Configuration · dimensions · quantity</span></p><Image src={rua} alt="Rua Leblon schedule example" /><p>Rua Leblon<br /><span>Finish · retail price · lead time</span></p></div><small>04 / ITEMIZED SCHEDULE</small></div></div><div className="pitch-fulfillment"><span>Lock & download proposal</span><ArrowRight /><span>Procurement coordination</span><ArrowRight /><span>Lead-time tracking</span><ArrowRight /><span>Delivery & installation</span></div><Footer index={index} /></>}

    {index === 8 && <><Heading kicker="08 / A 14-DAY PILOT FOR YOUR DEVELOPMENT" subtitle="Replicate the Cipriani private viewing-room journey for your flagship tower.">Your architecture.<br />Our collectible world.<br /><em>Ready for a private launch.</em></Heading><div className="pitch-pilot-layout"><div className="pitch-pilot-timeline">{[
      ['DAYS 01–03','Define the flagship','Confirm floor plans, brand assets, priority residence and target tiers.'],
      ['DAYS 04–07','Curate & map','Build the collection, verify metre-scale models and approve footprint-safe options.'],
      ['DAYS 08–11','Brand & validate','Prepare invitations, residence selection, personalization and proposal quality checks.'],
      ['DAYS 12–14','Private pilot launch','Brief the sales team and invite the agreed first buyer group.'],
    ].map(([d,h,p]) => <div key={d}><span>{d}</span><h3>{h}</h3><p>{p}</p></div>)}</div><aside><p className="pitch-kicker">TO BEGIN</p><h3>One flagship.<br />One shared brief.</h3><p>Provide approved plans, developer branding and your preferred pilot residence. Agree the collection direction and launch owners.</p><div className="pitch-pilot-contact"><span>MAISON AFFLUENCY</span><p>Developer Partnerships<br />Singapore · Global Projects</p><span>www.maisonaffluency.com</span><span>{PARTNERSHIP_INQUIRY_EMAIL}</span></div>{onInquire && <button type="button" className="pitch-cta" onClick={onInquire}>Start a partnership conversation</button>}</aside></div><p className="pitch-note">Proposed 14-day launch schedule, subject to timely approved assets, model availability and developer sign-off.</p><Footer index={index} /></>}
  </SlideFrame>;
}