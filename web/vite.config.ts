import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The dev server forwards API calls, so the code calls `/api/...` as it does in production.
// Without a local backend: ECLAIRE_API_URL=https://eclaire.eu npm run dev
const api = process.env.ECLAIRE_API_URL ?? 'http://127.0.0.1:8000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: api,
        changeOrigin: true,
        // Keep backend redirects inside the proxy instead of sending the browser
        // to another origin (for example when the deployed domain changes).
        followRedirects: true,
      },
    },
  },
})
