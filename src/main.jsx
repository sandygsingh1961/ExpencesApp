import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './auth.jsx';
import './styles.css';
import { startDailyTheme } from './theme.js';

startDailyTheme();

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
