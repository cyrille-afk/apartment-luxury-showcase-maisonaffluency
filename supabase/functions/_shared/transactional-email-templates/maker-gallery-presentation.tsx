/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Preview, Text, Hr, Section, Img,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.tsx'

interface Props {
  recipientName?: string
  makerName?: string
  makerLink?: string
  boardLink?: string
  pieceCount?: number
  exampleName?: string
  exampleLink?: string
  examplePieceCount?: number
}

const pieces = (count: number | undefined, fallback: string) =>
  typeof count === 'number' && Number.isInteger(count) && count > 0 ? `${count} ${count === 1 ? 'piece' : 'pieces'}` : fallback

const Part = ({ step, title, children, link, cta }: { step: string; title: string; children: React.ReactNode; link: string; cta: string }) => (
  <Section style={part}>
    <Text style={eyebrow}>{step}</Text>
    <Heading as="h2" style={partTitle}>{title}</Heading>
    <Text style={paragraph}>{children}</Text>
    <Section style={{ margin: '4px 0 0' }}>
      <Button href={link} style={button}>{cta}</Button>
    </Section>
    <Text style={address}>{link.replace(/^https?:\/\//, '')}</Text>
  </Section>
)

const Email = ({ recipientName, makerName = 'your atelier', makerLink = '#', boardLink = '#', pieceCount, exampleName = 'another atelier', exampleLink = '#', examplePieceCount }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{makerName} at Maison Affluency: your page, your interactive presentation and a 3D example</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={{ textAlign: 'center' as const, marginBottom: '32px' }}>
          <Img src="https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/assets/affluency-email-wordmark.jpg" alt="Maison Affluency — Unique by Design" width="420" style={{ margin: '0 auto', maxWidth: '100%', height: 'auto' }} />
        </Section>
        <Hr style={divider} />
        <Heading style={heading}>{makerName}</Heading>
        <Text style={selection}>Three private links for your team</Text>
        {recipientName && <Text style={paragraph}>Dear {recipientName},</Text>}
        <Text style={paragraph}>
          We would like to show you how {makerName} is presented to the architects and interior designers of our Trade Program, and how their clients choose your pieces. Each link below is private to you.
        </Text>

        <Part step="Part 1 · Trade Gallery" title="Your page, as our Trade members see it" link={makerLink} cta="Review your page">
          A private preview of the {makerName} page in our Trade Gallery, shown without prices. Open any piece and leave a comment on anything we should correct or improve; our team reads and answers each one.
        </Part>

        <Part step="Part 2 · Gallery presentation" title="Your pieces as an interactive presentation" link={boardLink} cta="Open the presentation">
          This is what a designer sends to a client: {pieces(pieceCount, 'your pieces')} on one board. Open a piece to see its details and choose among its finishes, then approve it or leave a note, exactly as a client would.
        </Part>

        <Part step="Part 3 · 3D example" title={`What 3D adds: the ${exampleName} presentation`} link={exampleLink} cta="See the 3D example">
          {pieces(examplePieceCount, 'The pieces')} by {exampleName}, each with a View in 3D button. The client turns the piece in every direction and changes its finishes on the model itself. With 3D files of your pieces, we can offer the same for {makerName}.
        </Part>

        <Text style={note}>
          For your privacy, each link asks for your email address and sends you a 6-digit code to confirm it is you. A new code is requested each time you reopen a link, and your invitation stays valid for 30 days; please do not forward these links.
        </Text>
        <Hr style={divider} />
        <Text style={small}>Maison Affluency Singapore · <em>Unique by Design</em></Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => `${d.makerName || 'Your atelier'} at Maison Affluency: your page, your presentation and a 3D example`,
  displayName: 'Maker gallery presentation (three links)',
  previewData: {
    makerName: 'Atelier Example', makerLink: 'https://www.maisonaffluency.com/shared/maker/atelier-example',
    boardLink: 'https://www.maisonaffluency.com/shared/board/atelier-example-gallery-presentation/all-pieces', pieceCount: 12,
    exampleName: 'Studio Sample', exampleLink: 'https://www.maisonaffluency.com/shared/board/studio-sample-gallery-presentation/3d-pieces', examplePieceCount: 5,
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif' }
const container = { padding: '40px 20px', width: '100%', maxWidth: '600px', boxSizing: 'border-box' as const, margin: '0 auto', backgroundColor: '#faf9f7' }
const divider = { border: 'none', borderTop: '1px solid #e8e4de', margin: '0 0 24px' }
const heading = { color: '#1a1a1a', fontSize: '24px', marginBottom: '24px', fontFamily: 'Georgia, "Times New Roman", serif' }
const selection = { color: '#77716a', fontSize: '12px', letterSpacing: '0.12em', textTransform: 'uppercase' as const, margin: '-14px 0 24px' }
const paragraph = { color: '#333333', lineHeight: '1.8', margin: '0 0 20px', fontSize: '15px' }
const part = { borderTop: '1px solid #e8e4de', padding: '24px 0 20px' }
const eyebrow = { color: '#77716a', fontSize: '11px', letterSpacing: '0.16em', textTransform: 'uppercase' as const, margin: '0 0 8px' }
const partTitle = { color: '#1a1a1a', fontSize: '19px', lineHeight: '1.35', fontWeight: 'normal' as const, margin: '0 0 12px', fontFamily: 'Georgia, "Times New Roman", serif' }
const address = { color: '#595959', fontSize: '12px', lineHeight: '1.6', margin: '12px 0 0', wordBreak: 'break-all' as const }
const note = { color: '#595959', fontSize: '12px', lineHeight: '1.7', borderTop: '1px solid #e8e4de', padding: '20px 0 0', margin: '0 0 24px' }
const small = { color: '#888888', fontSize: '12px', lineHeight: '1.6' }
const button = { backgroundColor: '#1a1a1a', color: '#faf9f7', padding: '13px 26px', fontSize: '12px', letterSpacing: '0.18em', textTransform: 'uppercase' as const, textDecoration: 'none' }
