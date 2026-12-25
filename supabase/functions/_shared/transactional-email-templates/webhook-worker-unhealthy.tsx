/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Preview, Section, Text, Hr,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.tsx'
import { probeStatusLabel } from '../workerProbe.ts'

interface Props {
  deliveryAlert?: boolean
  missingLiveEvents?: number
  signatureRejections?: number
  headline?: string
  reasons?: string[]
  checkFailed?: boolean
  bootOk?: boolean | null
  databaseOk?: boolean | null
  pending?: number | null
  oldestPendingMinutes?: number | null
  lastSuccessAt?: string | null
  consecutiveFailures?: number
  errorMessage?: string | null
  timestamp?: string
  adminUrl?: string
  slackStatus?: string
}

const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <Text style={row}><span style={key}>{label}</span> {value}</Text>
)

const WebhookWorkerUnhealthyEmail = ({
  deliveryAlert = false,
  missingLiveEvents = 0,
  signatureRejections = 0,
  headline = 'Webhook worker is unhealthy',
  reasons = [],
  checkFailed = false,
  bootOk = null,
  databaseOk = null,
  pending = null,
  oldestPendingMinutes = null,
  lastSuccessAt = null,
  consecutiveFailures = 0,
  errorMessage = null,
  timestamp = new Date().toISOString(),
  adminUrl = 'https://www.maisonaffluency.com/trade/admin/queue',
  slackStatus = 'not_configured',
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{headline}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>⚠️ {headline}</Heading>
        <Text style={text}>
          {checkFailed ? 'CHECK FAILED — the payment health check could not be completed. Startup, database and pending-event readings are unconfirmed. This does not establish that any paid orders are unprocessed.' : deliveryAlert ? 'Live Stripe notifications may not be reaching Maison Affluency, or signed requests are being rejected unusually often. Payment updates may be delayed; review the reasons below.' : 'The asynchronous payment queue worker failed its scheduled health check. Paid orders may be sitting unprocessed.'}
        </Text>

        <Section style={card}>
          {deliveryAlert ? <>
            <Row label="Missing live events" value={missingLiveEvents} />
            <Row label="Signature rejections (15 min)" value={signatureRejections} />
          </> : null}
          <Row label="Health check" value={checkFailed ? 'CHECK FAILED' : 'Completed'} />
          <Row label="Startup check" value={probeStatusLabel(checkFailed ? null : bootOk)} />
          <Row label="Database" value={probeStatusLabel(checkFailed ? null : databaseOk)} />
          <Row label="Pending events" value={checkFailed || databaseOk !== true ? 'Unconfirmed' : pending ?? 'Unconfirmed'} />
          <Row label="Oldest pending" value={checkFailed || databaseOk !== true || oldestPendingMinutes === null ? 'Unconfirmed' : `${oldestPendingMinutes} min`} />
          <Row label="Last successful run" value={lastSuccessAt ?? 'never recorded'} />
          <Row label="Consecutive failures" value={consecutiveFailures} />
          <Row label="Checked at" value={timestamp} />
          <Row label="Slack alert" value={slackStatus} />
        </Section>

        {reasons.length ? (
          <>
            <Text style={label}>Reasons</Text>
            <pre style={pre}>{reasons.join('\n')}</pre>
          </>
        ) : null}

        {errorMessage ? (
          <>
            <Text style={label}>Error</Text>
            <pre style={pre}>{errorMessage}</pre>
          </>
        ) : null}

        <Button style={button} href={adminUrl}>Open the queue control centre</Button>

        <Text style={muted}>{adminUrl}</Text>
        <Hr style={divider} />
        <Text style={muted}>Sent automatically by monitor-webhook-worker.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: WebhookWorkerUnhealthyEmail,
  subject: (data) => `⚠️ ${data.deliveryAlert ? 'LIVE STRIPE WEBHOOK ALERT' : 'QUEUE WORKER UNHEALTHY'} — ${data.headline ?? 'health check failed'}`,
  displayName: 'Webhook Worker Unhealthy (ops alert)',
  previewData: {
    headline: 'Worker startup check failed',
    reasons: ['Startup check failed: Stripe startup check failed: no usable secret key'],
    bootOk: false,
    databaseOk: true,
    pending: 4,
    oldestPendingMinutes: 42,
    lastSuccessAt: new Date(Date.now() - 3600_000).toISOString(),
    consecutiveFailures: 3,
    errorMessage: 'Stripe startup check failed: no usable secret key',
    timestamp: new Date().toISOString(),
    adminUrl: 'https://www.maisonaffluency.com/trade/admin/queue',
    slackStatus: 'not_configured',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }
const container = { padding: '32px 24px', maxWidth: '640px', margin: '0 auto' }
const h1 = { color: '#b45309', fontSize: '20px', marginBottom: '16px' }
const text = { color: '#1a1a1a', lineHeight: '1.6', fontSize: '14px', marginBottom: '16px' }
const card = { backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '6px', padding: '12px 14px', marginBottom: '16px' }
const row = { color: '#1a1a1a', fontSize: '13px', margin: '0 0 6px' }
const key = { color: '#92400e', display: 'inline-block' as const, minWidth: '150px' }
const label = { color: '#92400e', fontSize: '12px', margin: '0 0 6px', textTransform: 'uppercase' as const }
const pre = { fontSize: '11px', color: '#1a1a1a', whiteSpace: 'pre-wrap' as const, wordBreak: 'break-all' as const, backgroundColor: '#f3f4f6', padding: '10px', borderRadius: '4px', fontFamily: 'inherit' }
const button = { backgroundColor: '#b45309', color: '#ffffff', padding: '11px 20px', borderRadius: '4px', fontSize: '13px', textDecoration: 'none', display: 'inline-block' as const, marginTop: '8px' }
const divider = { border: 'none', borderTop: '1px solid #e5e7eb', margin: '20px 0' }
const muted = { color: '#666', fontSize: '12px' }
