import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  server: {
    watch: {
      // Large geographical files are static assets.
      // Vite does not need to watch them for code changes.
      ignored: [
        '**/public/map-data/**',
      ],
    },
  },
})