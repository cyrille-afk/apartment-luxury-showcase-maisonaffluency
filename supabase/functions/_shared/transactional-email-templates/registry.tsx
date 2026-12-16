/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'

export interface TemplateEntry {
  component: React.ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  to?: string
  displayName?: string
  previewData?: Record<string, any>
  // Optional curated plain-text body. When present it replaces the
  // auto-generated text part derived from the HTML render.
  text?: string | ((data: Record<string, any>) => string)
}

import { template as tradeApproval } from './trade-approval.tsx'
import { template as tradeRejection } from './trade-rejection.tsx'
import { template as tradeWelcomeAuto } from './trade-welcome-auto.tsx'
import { template as tradeWelcomeFounder } from './trade-welcome-founder.tsx'
import { template as welcomeRegistration } from './welcome-registration.tsx'
import { template as featuredMagazineUpdate } from './featured-magazine-update.tsx'
import { template as scrapeFailureAlert } from './scrape-failure-alert.tsx'
import { template as inquiryConfirmation } from './inquiry-confirmation.tsx'
import { template as inquiryNotification } from './inquiry-notification.tsx'
import { template as inquiryReply } from './inquiry-reply.tsx'
import { template as commissionStatement } from './commission-statement.tsx'
import { template as manualShippingQuoteRequest } from './manual-shipping-quote-request.tsx'
import { template as tradeVerificationChecklist } from './trade-verification-checklist.tsx'
import { template as collectorApproval } from './collector-approval.tsx'
import { template as collectorRejection } from './collector-rejection.tsx'
import { template as cnDirectorBrief } from './cn-director-brief.tsx'
import { template as proformaInvoice } from './proforma-invoice.tsx'
import { template as orderPaymentConfirmed } from './order-payment-confirmed.tsx'
import { template as instantTransferTaxUpdated } from './instant-transfer-tax-updated.tsx'
import { template as orderReceived } from './order-received.tsx'
import { template as tradeProgramInvitation } from './trade-program-invitation.tsx'
import { template as boardCollaboratorInvite } from './board-collaborator-invite.tsx'
import { template as makerPreviewInvite } from './maker-preview-invite.tsx'
import { template as makerGalleryPresentation } from './maker-gallery-presentation.tsx'
import { template as makerPreviewAccessCode } from './maker-preview-access-code.tsx'
import { template as studioTeammateInvite } from './studio-teammate-invite.tsx'
import { template as boardAccessCode } from './board-access-code.tsx'
import { template as viewingRoomInvitation } from './viewing-room-invitation.tsx'
import { template as viewingRoomAccessCode } from './viewing-room-access-code.tsx'
import { template as viewingRoomAdvisorRequest } from './viewing-room-advisor-request.tsx'
import { template as privateClientCode } from './private-client-code.tsx'
import { template as purchaseOrderDispatch } from './purchase-order-dispatch.tsx'
import { template as designerPurchaseOrder } from './designer-purchase-order.tsx'
import { template as clientQuotePayment } from './client-quote-payment.tsx'
import { template as cartReminder } from './cart-reminder.tsx'
import { template as quotePaymentReminder } from './quote-payment-reminder.tsx'
import { template as quoteReceived } from './quote-received.tsx'
import { template as quoteConfirmationPaymentLink } from './quote-confirmation-payment-link.tsx'
import { template as quoteConfirmationInternalCopy } from './quote-confirmation-internal-copy.tsx'
import { template as funnelStallAlert } from './funnel-stall-alert.tsx'
import { template as poAcknowledgedInternal } from './po-acknowledged-internal.tsx'
import { template as poLogisticsAlert } from './po-logistics-alert.tsx'
import { template as funnelPaymentReceivedInternal } from './funnel-payment-received-internal.tsx'
import { template as depositClearedInternal } from './deposit-cleared-internal.tsx'
import { template as queueJobParked } from './queue-job-parked.tsx'
import { template as webhookWorkerUnhealthy } from './webhook-worker-unhealthy.tsx'
import { template as conciergeDeliveryAlert } from './concierge-delivery-alert.tsx'
import { template as studioActivationAlert } from './studio-activation-alert.tsx'
import { approvalCopyConcierge, approvalCopyCyrille, approvalCopyGregoire, rejectionCopyConcierge, rejectionCopyCyrille, rejectionCopyGregoire } from './application-decision-copy.tsx'


export const TEMPLATES: Record<string, TemplateEntry> = {
  'trade-approval': tradeApproval,
  'trade-rejection': tradeRejection,
  'trade-welcome-auto': tradeWelcomeAuto,
  'trade-welcome-founder': tradeWelcomeFounder,
  'welcome-registration': welcomeRegistration,
  'featured-magazine-update': featuredMagazineUpdate,
  'scrape-failure-alert': scrapeFailureAlert,
  'inquiry-confirmation': inquiryConfirmation,
  'inquiry-notification': inquiryNotification,
  'inquiry-reply': inquiryReply,
  'commission-statement': commissionStatement,
  'manual-shipping-quote-request': manualShippingQuoteRequest,
  'trade-verification-checklist': tradeVerificationChecklist,
  'collector-approval': collectorApproval,
  'collector-rejection': collectorRejection,
  'cn-director-brief': cnDirectorBrief,
  'proforma-invoice': proformaInvoice,
  'order-payment-confirmed': orderPaymentConfirmed,
  'instant-transfer-tax-updated': instantTransferTaxUpdated,
  'order-received': orderReceived,
  'trade-program-invitation': tradeProgramInvitation,
  'board-collaborator-invite': boardCollaboratorInvite,
  'maker-preview-invite': makerPreviewInvite,
  'maker-gallery-presentation': makerGalleryPresentation,
  'maker-preview-access-code': makerPreviewAccessCode,
  'studio-teammate-invite': studioTeammateInvite,
  'board-access-code': boardAccessCode,
  'viewing-room-invitation': viewingRoomInvitation,
  'viewing-room-access-code': viewingRoomAccessCode,
  'viewing-room-advisor-request': viewingRoomAdvisorRequest,
  'private-client-code': privateClientCode,
  'purchase-order-dispatch': purchaseOrderDispatch,
  'designer-purchase-order': designerPurchaseOrder,
  'client-quote-payment': clientQuotePayment,
  'cart-reminder': cartReminder,
  'quote-payment-reminder': quotePaymentReminder,
  'quote-received': quoteReceived,
  'quote-confirmation-payment-link': quoteConfirmationPaymentLink,
  'quote-confirmation-internal-copy': quoteConfirmationInternalCopy,
  'funnel-stall-alert': funnelStallAlert,
  'po-acknowledged-internal': poAcknowledgedInternal,
  'po-logistics-alert': poLogisticsAlert,
  'funnel-payment-received-internal': funnelPaymentReceivedInternal,
  'deposit-cleared-internal': depositClearedInternal,
  'queue-job-parked': queueJobParked,
  'webhook-worker-unhealthy': webhookWorkerUnhealthy,
  'concierge-delivery-alert': conciergeDeliveryAlert,
  'studio-activation-alert': studioActivationAlert,
  'trade-approval-copy-concierge': approvalCopyConcierge,
  'trade-approval-copy-cyrille': approvalCopyCyrille,
  'trade-approval-copy-gregoire': approvalCopyGregoire,
  'trade-rejection-copy-concierge': rejectionCopyConcierge,
  'trade-rejection-copy-cyrille': rejectionCopyCyrille,
  'trade-rejection-copy-gregoire': rejectionCopyGregoire,
}
