import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// API_URL lets you point the frontend at another backend, e.g. a test one
const api = process.env.API_URL ?? 'http://localhost:8000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // the browser sees one origin (5173), so no CORS and the Google CSRF cookie just works
    proxy: {
      '/auth': api,
      '/users': api,
      '/conversation': api, // also matches /conversations
      '/friends': api,
      '/ws': { target: api, ws: true },
    },
  },
})
