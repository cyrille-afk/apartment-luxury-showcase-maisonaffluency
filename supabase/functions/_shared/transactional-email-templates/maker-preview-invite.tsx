/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Preview, Text, Hr, Section, Img, Link,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.tsx'

interface Props {
  makerName?: string
  link?: string
}

const Email = ({ makerName = 'your atelier', link = '#' }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Private preview of the {makerName} page at Maison Affluency</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={{ textAlign: 'center' as const, marginBottom: '32px' }}>
          <Img src="https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/assets/affluency-email-wordmark.jpg" alt="Maison Affluency — Unique by Design" width="420" style={{ margin: '0 auto', maxWidth: '100%', height: 'auto' }} />
        </Section>
        <Hr style={divider} />
        <Heading style={heading}>{makerName}</Heading>
        <Text style={selection}>Private page preview</Text>
        <Text style={paragraph}>
          Maison Affluency has invited you to review how {makerName} is presented to architects and interior designers in our Trade Program. You can open each piece and leave comments on anything we should change or improve.
        </Text>
        <Section style={{ textAlign: 'center' as const, margin: '32px 0' }}>
          <Button href={link} style={button}>Review the page</Button>
        </Section>
        <Text style={fallback}>
          Or open <Link href={link} style={plainLink}>{link.replace(/^https?:\/\//, '')}</Link>
        </Text>
        <Text style={expiration}>For your privacy, we will email you a 6-digit code to confirm it is you. A new code is requested each time you reopen the link, and your invitation stays valid for 30 days.</Text>
        <Hr style={divider} />
        <Text style={small}>Maison Affluency Singapore · <em>Unique by Design</em></Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => `Private preview: ${d.makerName || 'your page'} at Maison Affluency`,
  displayName: 'Maker preview invite',
  previewData: { makerName: 'Atelier Example', link: 'https://www.maisonaffluency.com/shared/maker/atelier-example' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif' }
const container = { padding: '40px 20px', width: '100%', maxWidth: '600px', boxSizing: 'border-box' as const, margin: '0 auto', backgroundColor: '#faf9f7' }
const divider = { border: 'none', borderTop: '1px solid #e8e4de', margin: '0 0 24px' }
const heading = { color: '#1a1a1a', fontSize: '24px', marginBottom: '24px', fontFamily: 'Georgia, "Times New Roman", serif' }
const selection = { color: '#77716a', fontSize: '12px', letterSpacing: '0.12em', textTransform: 'uppercase' as const, margin: '-14px 0 24px' }
const paragraph = { color: '#333333', lineHeight: '1.8', marginBottom: '20px', fontSize: '15px' }
const small = { color: '#888888', fontSize: '12px', lineHeight: '1.6' }
const expiration = { color: '#595959', fontSize: '12px', lineHeight: '1.6', textAlign: 'center' as const, margin: '0 0 24px' }
const fallback = { color: '#595959', fontSize: '12px', lineHeight: '1.6', margin: '0 0 8px', textAlign: 'center' as const }
const plainLink = { color: '#1a1a1a', textDecoration: 'underline' }
const button = { backgroundColor: '#1a1a1a', color: '#faf9f7', padding: '14px 28px', fontSize: '12px', letterSpacing: '0.18em', textTransform: 'uppercase' as const, textDecoration: 'none' }
