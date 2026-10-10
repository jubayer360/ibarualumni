import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { startSupabaseRealtime } from './services/supabase-realtime';

startSupabaseRealtime();

createRoot(document.getElementById('root')!).render(<App />);
