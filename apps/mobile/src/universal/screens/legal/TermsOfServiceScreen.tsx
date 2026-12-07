import React from 'react';
import { LegalPageLayout } from './LegalPageLayout';

export function UniversalTermsOfServiceScreen({
  appName = 'This App',
}: {
  appName?: string;
}) {
  return (
    <LegalPageLayout
      title="Terms of Service"
      sections={[
        {
          heading: '1. Acceptance of Terms',
          body: `By downloading, installing, or using ${appName}, you agree to be bound by these Terms of Service.`,
        },
        {
          heading: '2. Subscriptions & In-App Purchases',
          body: 'Subscriptions and in-app purchases are billed through your App Store or Google Play account and renew automatically unless cancelled before the renewal date.',
        },
        {
          heading: '3. Acceptable Use',
          body: `You agree to use ${appName} in compliance with all applicable laws and not to misuse or reverse-engineer the service.`,
        },
      ]}
    />
  );
}
