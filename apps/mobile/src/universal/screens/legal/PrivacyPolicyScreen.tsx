import React from 'react';
import { LegalPageLayout } from './LegalPageLayout';

export function UniversalPrivacyPolicyScreen({
  appName = 'This App',
}: {
  appName?: string;
}) {
  return (
    <LegalPageLayout
      title="Privacy Policy"
      sections={[
        {
          heading: '1. Overview & Privacy-First Philosophy',
          body: `${appName} is built on privacy-first engineering. Your personal preferences and profile data belong solely to you.`,
        },
        {
          heading: '2. Local Storage & Permissions',
          body: 'Profile details such as your display name, avatar, and notification preferences are stored locally on your device. Camera, photo library, and notification permissions are requested only when needed.',
        },
        {
          heading: '3. Data Sharing',
          body: `${appName} does not sell or rent your personal data to third parties.`,
        },
      ]}
    />
  );
}
