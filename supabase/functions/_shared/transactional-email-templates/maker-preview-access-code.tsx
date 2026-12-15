/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Html, Preview, Text, Hr, Section, Img } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.tsx'

interface Props { code?: string; makerName?: string }

const Email = ({ code = '000000', makerName = 'your atelier' }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your access code for the {makerName} private preview</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif' }}>
      <Container style={{ padding: '40px 28px', maxWidth: '520px' }}>
        <Section style={{ textAlign: 'center' as const, marginBottom: '24px' }}>
          <Img src="https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/assets/affluency-email-wordmark.jpg" alt="Maison Affluency" width="360" style={{ margin: '0 auto', maxWidth: '100%', height: 'auto' }} />
        </Section>
        <Hr style={{ borderColor: '#e8e4de' }} />
        <Heading style={{ fontSize: '22px', fontWeight: 400, color: '#1a1a1a', textAlign: 'center' as const }}>{makerName}</Heading>
        <Text style={{ fontSize: '14px', color: '#595959', textAlign: 'center' as const }}>Enter this code to open your private preview:</Text>
        <Text style={{ fontSize: '32px', letterSpacing: '10px', color: '#1a1a1a', textAlign: 'center' as const, margin: '24px 0' }}>{code}</Text>
        <Text style={{ fontSize: '12px', color: '#888888', textAlign: 'center' as const }}>The code expires in 10 minutes. If you did not request it, you can ignore this email.</Text>
        <Hr style={{ borderColor: '#e8e4de' }} />
        <Text style={{ fontSize: '12px', color: '#888888', textAlign: 'center' as const }}>Maison Affluency Singapore</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => `Your access code: ${d.makerName ?? 'private preview'} at Maison Affluency`,
  displayName: 'Maker preview access code',
  previewData: { code: '482913', makerName: 'Atelier Example' },
} satisfies TemplateEntry
