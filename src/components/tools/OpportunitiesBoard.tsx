import React from 'react';
import { EmptyState } from './ui';

export const OpportunitiesBoard: React.FC<{ onOpenTrackers?: () => void }> = () => <EmptyState title="Coming soon" body="This tool is being built." />;
