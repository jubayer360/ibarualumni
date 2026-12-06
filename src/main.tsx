import {createRoot} from 'react-dom/client';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';
import App from './App.tsx';
import './index.css';
import { startSupabaseRealtime } from './services/supabase-realtime';
import { registerServiceWorker } from './lib/app-shell';

startSupabaseRealtime();
// Makes the site installable as the phone app and lets it open offline (production only).
if (import.meta.env.PROD) registerServiceWorker();

/** Keep what members type into directory search out of analytics. */
function withoutSearchTerm(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  url.searchParams.delete('q');
  return { ...event, url: url.toString() };
}

createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <Analytics beforeSend={withoutSearchTerm} />
  </>,
);
