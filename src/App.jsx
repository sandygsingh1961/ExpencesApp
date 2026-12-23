import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import OfflineBanner from './components/OfflineBanner.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import useOnline from './hooks/useOnline.js';
import Dashboard from './pages/Dashboard.jsx';
import ErrorPage, { ErrorIndex } from './pages/ErrorPage.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';

function Protected({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

function Guest({ children }) {
  const { user } = useAuth();
  return user ? <Navigate to="/dashboard" replace /> : children;
}

export default function App() {
  const online = useOnline();
  const { user } = useAuth();
  // Logged in: the app keeps working offline (changes are saved on the phone and uploaded later).
  // Not logged in: signing in needs the internet, so show the offline page.
  if (!online && !user) return <div className="app"><ErrorPage offline /></div>;

  return (
    <div className="app">
      <OfflineBanner />
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<Guest><Login /></Guest>} />
          <Route path="/register" element={<Guest><Register /></Guest>} />
          <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
          <Route path="/error" element={<ErrorIndex />} />
          <Route path="/error/:code" element={<ErrorPage />} />
          <Route path="*" element={<ErrorPage code={404} />} />
        </Routes>
      </ErrorBoundary>
    </div>
  );
}
