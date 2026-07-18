import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import './index.css';
import './kapsul/design-tokens.css';
import './kapsul/kapsul-responsive.css';
import 'katex/dist/katex.min.css';
import { initI18n } from './kapsul/i18n/index.js';
import App from './App.jsx';

const hashLang = (() => {
  const h = (location.hash || '').replace(/^#/, '');
  const parts = h.split('/');
  return parts[3] === 'en' ? 'en' : 'fr';
})();

initI18n(hashLang);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <Analytics />
  </StrictMode>,
);
