import { createContext, useContext, useEffect, useState } from 'react';
import { authService } from './authService.js';

const SESSION_KEY = 'session';
const LOGIN_AT_KEY = 'sessionStartedAt';
export const SESSION_HOURS = 12; // automatic log-off. The API cookie must last at least this long (Jwt__SessionHours).
const SESSION_MS = SESSION_HOURS * 60 * 60 * 1000;

const expiresAt = () => Number(localStorage.getItem(LOGIN_AT_KEY) || 0) + SESSION_MS;
const sessionExpired = () => Date.now() >= expiresAt();

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// Keeps the logged-in user's profile (name, mobile) in localStorage. It holds no secret: with the API the real
// session is an HttpOnly cookie the browser manages, and the server decides whether it is still valid.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      if (sessionExpired()) { // opened again after 12 hours: start from the login page
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(LOGIN_AT_KEY);
        return null;
      }
      return JSON.parse(localStorage.getItem(SESSION_KEY));
    } catch {
      return null;
    }
  });

  const login = (profile) => {
    const { token, ...safe } = profile; // never persist a token
    localStorage.setItem(SESSION_KEY, JSON.stringify(safe));
    localStorage.setItem(LOGIN_AT_KEY, String(Date.now()));
    setUser(safe);
  };

  const logout = () => {
    authService.logout(); // asks the API to clear the cookie
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(LOGIN_AT_KEY);
    setUser(null);
  };

  // Log off automatically when the 12 hours are up, also if the phone slept past that moment.
  useEffect(() => {
    if (!user) return undefined;
    const check = () => { if (sessionExpired()) logout(); };
    const timer = setTimeout(check, Math.min(Math.max(expiresAt() - Date.now(), 0), 2 ** 31 - 1));
    document.addEventListener('visibilitychange', check);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', check); };
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // The API rejected our session (expired / revoked): go back to the login page.
  useEffect(() => {
    window.addEventListener('auth:unauthorized', logout);
    return () => window.removeEventListener('auth:unauthorized', logout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}
