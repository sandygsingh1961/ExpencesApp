import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './auth.jsx';
import './styles.css';
import { startDailyTheme } from './theme.js';
import { start as startOffline } from './offline/sync.js';

startDailyTheme();
startOffline(); // keeps changes made offline and uploads them when the internet is back

// The service worker keeps the app itself on the phone, so it opens with no connection (needs https or localhost).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <App />
      <div className="desktop-note">
        This app is designed for mobile devices only.
        <br />
        Please open it on your phone.
      </div>
    </AuthProvider>
  </BrowserRouter>
);
