import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';
import Moved from './components/Moved';
import { MOVED_TO } from './lib/origin';
import { installImageFallback } from './lib/imageFallback';

installImageFallback();

// Sur mobile, le clavier réduit la zone visible sans redimensionner la page : on l'expose au CSS.
const viewport = window.visualViewport;
if (viewport) {
  const sync = () => {
    document.documentElement.style.setProperty('--vvh', `${viewport.height}px`);
    document.documentElement.style.setProperty('--vvt', `${viewport.offsetTop}px`);
  };
  viewport.addEventListener('resize', sync);
  viewport.addEventListener('scroll', sync);
  sync();
}

// Après un déploiement, le nouveau service worker prend la main alors que la page affichée vient
// encore de l'ancienne version : on recharge pour ne pas rester un lancement en retard.
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
}

// Ancienne adresse : un onglet du navigateur part directement à la nouvelle ; une app installée sur
// l'écran d'accueil explique comment la réinstaller (la redirection l'ouvrirait hors de l'app).
const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

if (MOVED_TO && !installed) {
  window.location.replace(MOVED_TO);
} else {
  createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      {MOVED_TO ? <Moved to={MOVED_TO} /> : <App />}
    </React.StrictMode>
  );
}
