import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// The browser only talks to Vite (same origin); Vite forwards /api to the .NET API (VITE_API_URL).
// Same origin lets the API's login cookie be HttpOnly + SameSite=Strict, so there is no CORS and no token in JavaScript.
export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, process.cwd(), '').VITE_API_URL;
  return {
    // HTTPS=1 serves the app over (self-signed) HTTPS: browsers only share files (Excel, pictures) from a secure page.
    plugins: [react(), ...(process.env.HTTPS ? [basicSsl()] : [])],
    test: { environment: 'jsdom', globals: true, setupFiles: ['./src/__tests__/setup.js'], include: ['src/__tests__/**/*.test.{js,jsx}'] },
    server: target ? { proxy: { '/api': { target, changeOrigin: true, secure: false } } } : {},
  };
});
