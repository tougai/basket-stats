import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((registration) => {
        // Pré-mise en cache des scripts et styles chargés pour un fonctionnement 100% hors-ligne dès le 1er lancement PWA
        navigator.serviceWorker.ready.then(() => {
          if (typeof caches !== 'undefined') {
            caches.open('basket-stats-pro-v5').then((cache) => {
              const currentAssets = Array.from(
                document.querySelectorAll('script[src], link[rel="stylesheet"]')
              )
                .map((el) => el.src || el.href)
                .filter(Boolean);
              if (currentAssets.length > 0) {
                cache.addAll(currentAssets).catch(() => {});
              }
            });
          }
        });

        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              window.dispatchEvent(new CustomEvent('basket-stats-sw-update', { detail: registration }));
            }
          });
        });
      })
      .catch((err) => {
        console.warn('Service Worker non enregistré :', err);
      });
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
