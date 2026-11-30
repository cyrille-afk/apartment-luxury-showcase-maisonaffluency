/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.tsx'

interface Props {
  advisorName?: string
  buyerName?: string
  buyerEmail?: string
  developerName?: string
  projectName?: string
  residence?: string
  collection?: string
  productName?: string
  designerName?: string
  selectedFinish?: string
  requestDetails?: string
}

const Row = ({ label, value }: { label: string; value?: string }) => value ? <tr>
  <td style={labelCell}>{label}</td>
  <td style={valueCell}>{value}</td>
</tr> : null

const Email = ({ advisorName = 'Advisor', buyerName, buyerEmail, developerName, projectName, residence, collection, productName, designerName, selectedFinish, requestDetails }: Props) => <Html lang="en" dir="ltr">
  <Head />
  <Preview>Buyer request for {productName || 'a selected piece'} in {residence || 'a private residence'}</Preview>
  <Body style={body}>
    <Container style={container}>
      <Text style={eyebrow}>PRIVATE VIEWING ROOM · BUYER REQUEST</Text>
      <Heading style={heading}>A buyer needs your guidance.</Heading>
      <Text style={paragraph}>Hello {advisorName}, a buyer has requested an alternative or price quote for their selected piece.</Text>
      <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' as const, margin: '24px 0' }}><tbody>
        <Row label="Selected piece" value={productName} />
        <Row label="Designer / Maker" value={designerName} />
        <Row label="Selected finish" value={selectedFinish} />
        <Row label="Private viewing room" value={developerName} />
        <Row label="Project" value={projectName} />
        <Row label="Residence" value={residence} />
        <Row label="Collection" value={collection} />
        <Row label="Buyer" value={buyerName} />
        <Row label="Buyer email" value={buyerEmail} />
      </tbody></table>
      <Text style={requestLabel}>REQUEST DETAILS</Text>
      <Section style={requestBox}><Text style={requestText}>{requestDetails || 'Please contact the buyer to discuss this piece.'}</Text></Section>
      <Text style={footer}>Maison Affluency · Private Viewing Room</Text>
    </Container>
  </Body>
</Html>

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => `Buyer request · ${data.productName || 'Selected piece'} · ${data.residence || data.developerName || 'Private Viewing Room'}`,
  displayName: 'Private viewing room advisor request',
  previewData: {
    advisorName: 'Cyrille Delval', buyerName: 'Alexandra Chen', buyerEmail: 'alexandra@example.com',
    developerName: 'Cipriani Residences Miami', projectName: 'Cipriani Miami', residence: 'Canaletto Penthouse', collection: 'Bespoke',
    productName: 'Amboseli Armchair', designerName: 'Yoma', selectedFinish: 'Tundra leather', requestDetails: 'Please quote this armchair in leather and suggest an alternative with a shorter lead time.',
  },
} satisfies TemplateEntry

const body = { backgroundColor: '#ffffff', fontFamily: 'Helvetica, Arial, sans-serif', margin: '0' }
const container = { maxWidth: '620px', margin: '0 auto', padding: '40px 28px', backgroundColor: '#faf9f7' }
const eyebrow = { color: '#8a857d', fontSize: '10px', letterSpacing: '2px', margin: '0 0 20px' }
const heading = { color: '#1c1c1c', fontFamily: "Georgia, 'Times New Roman', serif", fontSize: '28px', fontWeight: 400, margin: '0 0 16px' }
const paragraph = { color: '#55524c', fontSize: '14px', lineHeight: '1.7' }
const labelCell = { borderBottom: '1px solid #e5e0d8', color: '#8a857d', fontSize: '12px', padding: '11px 16px 11px 0', width: '150px', verticalAlign: 'top' }
const valueCell = { borderBottom: '1px solid #e5e0d8', color: '#1c1c1c', fontSize: '13px', lineHeight: '1.5', padding: '11px 0' }
const requestLabel = { color: '#8a857d', fontSize: '10px', letterSpacing: '2px', margin: '28px 0 10px' }
const requestBox = { backgroundColor: '#ffffff', borderLeft: '2px solid #1f4e46', padding: '16px 18px' }
const requestText = { color: '#1c1c1c', fontSize: '14px', lineHeight: '1.7', margin: '0', whiteSpace: 'pre-wrap' as const }
const footer = { color: '#8a857d', fontSize: '11px', margin: '30px 0 0', textAlign: 'center' as const }
