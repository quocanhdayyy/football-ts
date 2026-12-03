import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // Requests go straight to VITE_API_BASE; Express handles CORS.
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
})
