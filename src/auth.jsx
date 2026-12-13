import { createContext, useContext, useEffect, useState } from 'react';
import { authService } from './authService.js';

const SESSION_KEY = 'session';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// Keeps the logged-in user's profile (name, mobile) in localStorage. It holds no secret: with the API the real
// session is an HttpOnly cookie the browser manages, and the server decides whether it is still valid.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY));
    } catch {
      return null;
    }
  });

  const login = (profile) => {
    const { token, ...safe } = profile; // never persist a token
    localStorage.setItem(SESSION_KEY, JSON.stringify(safe));
    setUser(safe);
  };

  const logout = () => {
    authService.logout(); // asks the API to clear the cookie
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  // The API rejected our session (expired / revoked): go back to the login page.
  useEffect(() => {
    window.addEventListener('auth:unauthorized', logout);
    return () => window.removeEventListener('auth:unauthorized', logout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}
