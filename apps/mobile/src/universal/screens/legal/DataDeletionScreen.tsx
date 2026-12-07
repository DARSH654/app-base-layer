import React from 'react';
import { LegalPageLayout } from './LegalPageLayout';

export function UniversalDataDeletionScreen({
  appName = 'This App',
}: {
  appName?: string;
}) {
  return (
    <LegalPageLayout
      title="Data Deletion Policy"
      sections={[
        {
          heading: '1. Local-First Data Architecture',
          body: `${appName} stores your profile name, avatar, and local preferences directly on your device.`,
        },
        {
          heading: '2. How to Delete Your Data',
          body: 'You can delete all local account data at any time using the Delete Account option in your Profile screen, or by uninstalling the application.',
        },
      ]}
    />
  );
}
