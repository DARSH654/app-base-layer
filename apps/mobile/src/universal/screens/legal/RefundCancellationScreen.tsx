import React from 'react';
import { LegalPageLayout } from './LegalPageLayout';

export function UniversalRefundCancellationScreen({
  appName = 'This App',
}: {
  appName?: string;
}) {
  return (
    <LegalPageLayout
      title="Refund & Cancellation"
      sections={[
        {
          heading: '1. Billing Platform',
          body: `All in-app purchases and subscriptions within ${appName} are processed exclusively through the official Apple App Store or Google Play Store billing system.`,
        },
        {
          heading: '2. Cancellation',
          body: 'You can cancel your subscription at any time from your Apple ID or Google Play account settings. Your access continues until the end of the current billing period.',
        },
        {
          heading: '3. Refunds',
          body: 'Refund requests are handled directly by Apple or Google in accordance with their respective store refund policies.',
        },
      ]}
    />
  );
}
