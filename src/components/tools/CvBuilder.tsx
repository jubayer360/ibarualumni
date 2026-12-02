import React from 'react';
import { EmptyState } from './ui';

export const CvBuilder: React.FC<{ onOpenAts?: () => void }> = () => <EmptyState title="Coming soon" body="This tool is being built." />;
