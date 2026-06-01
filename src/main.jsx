import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './kapsul/design-tokens.css';
import './kapsul/kapsul-responsive.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
