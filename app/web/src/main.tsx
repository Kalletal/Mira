import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initTheme } from './theme';
import './styles.css';

// Story-theme-sombre REQ-05 : thème mémorisé appliqué avant le premier rendu (accueil ET board).
initTheme();

const container = document.getElementById('root');
if (!container) throw new Error('#root introuvable');
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);