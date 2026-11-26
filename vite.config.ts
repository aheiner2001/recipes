import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// Base path configured for GitHub Pages repo: /recipes/
export default defineConfig({
  base: '/recipes/',
  plugins: [react()],
})
