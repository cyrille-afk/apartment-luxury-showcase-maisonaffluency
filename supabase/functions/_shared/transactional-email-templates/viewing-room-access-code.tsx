/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import { Body, Head, Html, Preview } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.tsx'

interface Props {
  developerName?: string
  developerLogoUrl?: string | null
  code?: string
  link?: string
}

const safeHttps = (value?: string | null) => typeof value === 'string' && /^https:\/\//.test(value) ? value : null

const IVORY = '#FAF9F6', INK = '#1C1C1C', EMERALD = '#1F4E46', HAIRLINE = '1px solid #E5E0D8', MUTED = '#8A857D', BODY = '#55524C'
const SERIF = "'Playfair Display', Georgia, 'Times New Roman', serif"
const SANS = "Helvetica, Arial, sans-serif"
const WORDMARK = 'https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/assets/affluency-email-wordmark.png'

const Email = ({ developerName = 'Private Residences', developerLogoUrl = null, code = '000000', link = 'https://www.maisonaffluency.com' }: Props) => {
  const logo = safeHttps(developerLogoUrl)
  const href = safeHttps(link)
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>Your private viewing room access code for {developerName}</Preview>
      <Body style={{ backgroundColor: '#ffffff', margin: 0, padding: 0 }}>
        <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} border={0} style={{ backgroundColor: '#ffffff', width: '100%' }}>
          <tbody>
            <tr>
              <td align="center" style={{ padding: '32px 12px' }}>
                <table role="presentation" width="600" cellPadding={0} cellSpacing={0} border={0} style={{ width: '100%', maxWidth: '600px', backgroundColor: IVORY, border: HAIRLINE, borderCollapse: 'collapse' }}>
                  <tbody>
                    <tr>
                      <td align="center" style={{ padding: '36px 40px 8px' }}>
                        {logo
                          ? <img src={logo} alt={developerName} width="170" style={{ display: 'block', width: '170px', maxWidth: '170px', height: 'auto', border: 0, margin: '0 auto' }} />
                          : <p style={{ margin: 0, fontFamily: SERIF, fontSize: '20px', color: INK }}>{developerName}</p>}
                      </td>
                    </tr>
                    <tr><td align="center" style={{ padding: '8px 40px', fontFamily: SANS, fontSize: '11px', color: MUTED }}>×</td></tr>
                    <tr>
                      <td align="center" style={{ padding: '0 40px 28px' }}>
                        <img src={WORDMARK} alt="Maison Affluency" width="180" style={{ display: 'block', width: '180px', height: 'auto', border: 0, margin: '0 auto' }} />
                      </td>
                    </tr>
                    <tr><td style={{ padding: '0 40px' }}><table role="presentation" width="100%" cellPadding={0} cellSpacing={0} border={0}><tbody><tr><td style={{ borderTop: HAIRLINE, fontSize: 0, lineHeight: 0 }}>&nbsp;</td></tr></tbody></table></td></tr>
                    <tr><td align="center" style={{ padding: '24px 40px 0', fontFamily: SERIF, fontSize: '11px', letterSpacing: '3px', textTransform: 'uppercase', color: MUTED }}>Private Viewing Room</td></tr>
                    <tr><td align="center" style={{ padding: '10px 40px 0' }}><h1 style={{ margin: 0, fontFamily: SERIF, fontSize: '26px', lineHeight: '34px', fontWeight: 400, color: INK }}>{developerName}</h1></td></tr>
                    <tr><td align="center" style={{ padding: '16px 48px 0', fontFamily: SANS, fontSize: '14px', lineHeight: '22px', color: BODY }}>Enter this one-time access code to open your private viewing room:</td></tr>
                    <tr>
                      <td align="center" style={{ padding: '24px 40px 20px' }}>
                        <table role="presentation" cellPadding={0} cellSpacing={0} border={0} style={{ border: HAIRLINE, backgroundColor: '#ffffff' }}>
                          <tbody>
                            <tr>
                              <td align="center" style={{ padding: '16px 32px', fontFamily: SANS, fontSize: '30px', letterSpacing: '8px', color: INK, fontWeight: 600 }}>
                                {code}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>
                    <tr><td align="center" style={{ padding: '0 48px 28px', fontFamily: SANS, fontSize: '12px', lineHeight: '19px', color: MUTED }}>This code expires in 10 minutes and can be used once.</td></tr>
                    {href && (
                      <tr>
                        <td align="center" style={{ padding: '0 40px 36px' }}>
                          <table role="presentation" cellPadding={0} cellSpacing={0} border={0}>
                            <tbody>
                              <tr>
                                <td align="center" bgcolor={EMERALD} style={{ backgroundColor: EMERALD }}>
                                  <a href={href} target="_blank" style={{ display: 'inline-block', padding: '13px 28px', fontFamily: SANS, fontSize: '12px', letterSpacing: '1px', color: '#ffffff', textDecoration: 'none' }}>Return to viewing room</a>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td style={{ borderTop: HAIRLINE, padding: '20px 40px 24px', fontFamily: SANS, fontSize: '11px', lineHeight: '18px', color: MUTED, textAlign: 'center' }}>
                        <p style={{ margin: 0 }}>If you did not request this code, you can ignore this email. · Maison Affluency Singapore</p>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => `Your access code — ${d.developerName ?? 'Private Viewing Room'}`,
  displayName: 'Viewing room access code',
  previewData: {
    developerName: 'Cipriani Residences Miami',
    developerLogoUrl: 'https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/assets/viewing-room/f6068253-c046-44f6-a29d-2efe2fedfb31/logos/cipriani-residences-logo.png',
    code: '482913',
    link: 'https://www.maisonaffluency.com/viewing-room/cipriani-residences-miami?entry=code',
  },
} satisfies TemplateEntry