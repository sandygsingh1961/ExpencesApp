import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// The browser only talks to Vite (same origin); Vite forwards /api to the .NET API (VITE_API_URL).
// Same origin lets the API's login cookie be HttpOnly + SameSite=Strict, so there is no CORS and no token in JavaScript.
export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, process.cwd(), '').VITE_API_URL;
  return {
    plugins: [react()],
    test: { environment: 'jsdom', globals: true, setupFiles: ['./src/__tests__/setup.js'], include: ['src/__tests__/**/*.test.{js,jsx}'] },
    server: target ? { proxy: { '/api': { target, changeOrigin: true, secure: false } } } : {},
  };
});
