import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Force stale cached PWA clients to seamlessly reload once a newer Service Worker activates
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const hadExistingController = Boolean(navigator.serviceWorker.controller);
  let hasReloadedForSwUpdate = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadExistingController || hasReloadedForSwUpdate) return;
    hasReloadedForSwUpdate = true;
    window.location.reload();
  });

  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((reg) => {
        reg.update().catch(() => {});
      });
    })
    .catch(() => {});
}

createRoot(document.getElementById('root')!).render(<App />);
